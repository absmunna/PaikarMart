import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CitizenPostCategory,
  PostType,
  ReactionType,
  SocialPost,
  Story,
  StoryReactionsCount,
  StoryReactionType,
  TaggedProduct,
  User,
} from '@/types';
import { INITIAL_POSTS, INITIAL_STORIES } from '@/data/mockData';
import { auth } from '@/lib/firebase';
import { loadStoredData, saveStoredData } from '@/lib/supabase';
import {
  createSocialPostApi,
  fetchSocialFeedResult,
  reactToSocialPostApi,
  type FeedSource,
} from '../services/socialFeedApiClient';

export interface StoryReactionEntry {
  counts: StoryReactionsCount;
  userReaction?: StoryReactionType;
}

const STORY_TO_POST_REACTION: Record<StoryReactionType, ReactionType> = {
  heart: 'love',
  clap: 'clap',
  laugh: 'haha',
};

function postReactionToStory(rx?: ReactionType): StoryReactionType | undefined {
  if (rx === 'love' || rx === 'like' || rx === 'care') return 'heart';
  if (rx === 'clap') return 'clap';
  if (rx === 'haha') return 'laugh';
  return undefined;
}

function getInitialStoryReactionMap(): Record<string, StoryReactionEntry> {
  const defaults: Record<string, StoryReactionEntry> = {};
  for (const s of INITIAL_STORIES) {
    if (s.id === 'story_user') continue;
    defaults[s.id] = {
      counts: {
        heart: s.reactionsCount?.heart ?? 0,
        clap: s.reactionsCount?.clap ?? 0,
        laugh: s.reactionsCount?.laugh ?? 0,
      },
      userReaction: s.userReaction,
    };
  }
  const stored = loadStoredData<Record<string, StoryReactionEntry>>('STORY_REACTIONS', {});
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return defaults;
  }
  const merged: Record<string, StoryReactionEntry> = { ...defaults };
  for (const [id, entry] of Object.entries(stored)) {
    if (!entry || typeof entry !== 'object' || !entry.counts) continue;
    merged[id] = {
      counts: {
        heart: Math.max(0, Number(entry.counts.heart ?? 0)),
        clap: Math.max(0, Number(entry.counts.clap ?? 0)),
        laugh: Math.max(0, Number(entry.counts.laugh ?? 0)),
      },
      userReaction:
        entry.userReaction === 'heart' ||
        entry.userReaction === 'clap' ||
        entry.userReaction === 'laugh'
          ? entry.userReaction
          : undefined,
    };
  }
  return merged;
}

export interface UseSocialFeedStoreOptions {
  currentUser: User;
  onPostCreated?: (post: SocialPost) => void;
}

function computeOptimisticExpiresAt(postType: PostType, createdAtIso: string): string | undefined {
  const baseMs = Date.parse(createdAtIso);
  if (postType === 'story') return new Date(baseMs + 24 * 60 * 60 * 1000).toISOString();
  if (postType === 'demand') return new Date(baseMs + 48 * 60 * 60 * 1000).toISOString();
  if (postType === 'offer_promo' || postType === 'sale') {
    return new Date(baseMs + 72 * 60 * 60 * 1000).toISOString();
  }
  return undefined;
}

export function useSocialFeedStore({ currentUser, onPostCreated }: UseSocialFeedStoreOptions) {
  const [posts, setPosts] = useState<SocialPost[]>(() => {
    const raw = loadStoredData<SocialPost[]>('POSTS', INITIAL_POSTS);
    const seen = new Set<string>();
    return Array.isArray(raw)
      ? raw.filter((p) => {
          if (!p?.id || seen.has(p.id)) return false;
          seen.add(p.id);
          return true;
        })
      : INITIAL_POSTS;
  });
  const [savedPostIds, setSavedPostIds] = useState<string[]>(() => {
    const storedIds = loadStoredData<unknown>('SAVED_SOCIAL_POSTS', []);
    return Array.isArray(storedIds)
      ? [...new Set(storedIds.filter((postId): postId is string => typeof postId === 'string'))]
      : [];
  });
  const [storyReactions, setStoryReactions] = useState<Record<string, StoryReactionEntry>>(() =>
    getInitialStoryReactionMap()
  );
  const [isFeedLoading, setIsFeedLoading] = useState(true);

  useEffect(() => {
    saveStoredData('POSTS', posts);
  }, [posts]);

  useEffect(() => {
    saveStoredData('SAVED_SOCIAL_POSTS', savedPostIds);
  }, [savedPostIds]);

  useEffect(() => {
    saveStoredData('STORY_REACTIONS', storyReactions);
  }, [storyReactions]);

  const mergeServerPosts = useCallback((serverPosts: SocialPost[], source: FeedSource = 'api') => {
    if (!serverPosts.length) return;
    setPosts((prev) => {
      const serverIds = new Set(serverPosts.map((p) => p.id));
      const prevMap = new Map(prev.map((p) => [p.id, p]));

      const hydratedServerPosts = serverPosts.map((serverPost) => {
        const existing = prevMap.get(serverPost.id);
        return existing
          ? {
              ...serverPost,
              title: serverPost.title || existing.title,
              summary: serverPost.summary || existing.summary,
              userReaction: existing.userReaction ?? serverPost.userReaction,
              comments:
                existing.comments.length > serverPost.comments.length
                  ? existing.comments
                  : serverPost.comments,
              reviews:
                (existing.reviews?.length ?? 0) >= (serverPost.reviews?.length ?? 0)
                  ? existing.reviews
                  : serverPost.reviews,
              qna:
                (existing.qna?.length ?? 0) >= (serverPost.qna?.length ?? 0)
                  ? existing.qna
                  : serverPost.qna,
              bids:
                (existing.bids?.length ?? 0) >= (serverPost.bids?.length ?? 0)
                  ? existing.bids
                  : serverPost.bids,
            }
          : serverPost;
      });

      if (source === 'api' || source === 'supabase') {
        // Keep only unsynced user-created local posts alongside live DB posts (avoid mixing static mock posts)
        const unsyncedLocalPosts = prev.filter(
          (p) => p.id.startsWith('post_') && p.id !== 'post_srv_1' && !serverIds.has(p.id)
        );
        const combined = [...unsyncedLocalPosts, ...hydratedServerPosts];
        const seen = new Set<string>();
        return combined.filter((p) => {
          if (!p?.id || seen.has(p.id)) return false;
          seen.add(p.id);
          return true;
        });
      }

      const seenIds = new Set<string>();
      const merged: SocialPost[] = [];
      for (const post of [...hydratedServerPosts, ...prev]) {
        if (!seenIds.has(post.id)) {
          seenIds.add(post.id);
          merged.push(post);
        }
      }
      return merged;
    });
  }, []);

  const refreshServerPosts = useCallback(async (signal?: AbortSignal) => {
    setIsFeedLoading(true);
    try {
      const feedResult = await fetchSocialFeedResult(signal);
      if (signal?.aborted || feedResult.posts.length === 0) return;
      mergeServerPosts(feedResult.posts, feedResult.source);
    } finally {
      if (!signal?.aborted) {
        setIsFeedLoading(false);
      }
    }
  }, [mergeServerPosts]);

  const handleCreatePost = useCallback(
    (
      content: string,
      taggedProduct?: TaggedProduct,
      mediaUrl?: string,
      postType: PostType = 'regular',
      citizenCategory: CitizenPostCategory = 'general',
      aiSafetyVerified: boolean = true,
      aiRiskAssessment: 'safe' | 'low_risk' | 'high_risk_flagged' = 'safe',
      scheduledAt?: string,
      title?: string,
      summary?: string
    ) => {
      const nowIso = new Date().toISOString();
      const isScheduled = Boolean(scheduledAt && new Date(scheduledAt).getTime() > Date.now());
      const optimisticId = `post_${Date.now()}`;
      const expiresAt = computeOptimisticExpiresAt(postType, nowIso);
      const cleanTitle = title?.trim() || undefined;
      const cleanSummary = summary?.trim() || undefined;
      const cleanContent = content.trim() || cleanSummary || cleanTitle || '';
      const newPost: SocialPost = {
        id: optimisticId,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorHandle: currentUser.handle,
        authorAvatar: currentUser.avatar,
        authorVerified:
          currentUser.isVendor || currentUser.personalVerification?.status === 'verified',
        timestamp: isScheduled ? `Scheduled (${new Date(scheduledAt!).toLocaleString()})` : 'Just now',
        createdAt: nowIso,
        ...(isScheduled ? { scheduledAt, lifecycleStatus: 'scheduled' as const } : {}),
        ...(expiresAt ? { expiresAt } : {}),
        ...(cleanTitle ? { title: cleanTitle } : {}),
        ...(cleanSummary ? { summary: cleanSummary } : {}),
        content: cleanContent,
        mediaUrl,
        postType,
        citizenCategory,
        aiSafetyVerified,
        aiRiskAssessment,
        taggedProduct,
        reactionsCount: { like: 0, love: 0, care: 0 },
        sharesCount: 0,
        comments: [],
      };

      setPosts((prev) => [newPost, ...prev]);
      onPostCreated?.(newPost);

      if (auth.currentUser && !isScheduled) {
        void createSocialPostApi({
          ...(cleanTitle ? { title: cleanTitle } : {}),
          ...(cleanSummary ? { summary: cleanSummary } : {}),
          content: cleanContent,
          authorName: currentUser.name,
          authorHandle: currentUser.handle,
          authorAvatar: currentUser.avatar,
          mediaUrl,
          postType,
          citizenCategory,
          aiSafetyVerified,
          aiRiskAssessment,
          taggedProduct,
          taggedProductId: taggedProduct?.id,
        }).then((savedPost) => {
          if (!savedPost) return;
          setPosts((prev) =>
            prev.map((item) =>
              item.id === optimisticId
                ? {
                    ...savedPost,
                    ...(cleanTitle && !savedPost.title ? { title: cleanTitle } : {}),
                    ...(cleanSummary && !savedPost.summary ? { summary: cleanSummary } : {}),
                  }
                : item
            )
          );
        });
      }
    },
    [currentUser, onPostCreated]
  );

  const handleReactToPost = useCallback((postId: string, reaction: ReactionType) => {
    let likesDelta = 0;

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;

        const currentRx = p.userReaction;
        const isSame = currentRx === reaction;
        const nextRx = isSame ? undefined : reaction;

        if (!currentRx && nextRx) {
          likesDelta = 1;
        } else if (currentRx && !nextRx) {
          likesDelta = -1;
        }

        const counts = {
          like: Number(p.reactionsCount?.like ?? 0),
          love: Number(p.reactionsCount?.love ?? 0),
          care: Number(p.reactionsCount?.care ?? 0),
          haha: Number(p.reactionsCount?.haha ?? 0),
          clap: Number(p.reactionsCount?.clap ?? 0),
          wow: Number(p.reactionsCount?.wow ?? 0),
          sad: Number(p.reactionsCount?.sad ?? 0),
        };
        if (currentRx) {
          counts[currentRx] = Math.max(0, counts[currentRx] - 1);
        }
        if (nextRx) {
          counts[nextRx] = counts[nextRx] + 1;
        }

        return {
          ...p,
          userReaction: nextRx,
          reactionsCount: counts,
        };
      })
    );

    if (likesDelta !== 0 && auth.currentUser) {
      void reactToSocialPostApi(postId, likesDelta);
    }
  }, []);

  const stories = useMemo<Story[]>(() => {
    const nowMs = Date.now();
    const activeStoryPosts = posts.filter((p) => {
      if (p.postType !== 'story') return false;
      if (
        p.lifecycleStatus &&
        ['draft', 'scheduled', 'expired', 'archived', 'deleted', 'cancelled'].includes(
          p.lifecycleStatus
        )
      ) {
        return false;
      }
      if (p.expiresAt && !Number.isNaN(Date.parse(p.expiresAt)) && Date.parse(p.expiresAt) <= nowMs) {
        return false;
      }
      return true;
    });

    const userCreatedStories: Story[] = activeStoryPosts.map((p) => {
      const heartCount =
        Number(p.reactionsCount?.love ?? 0) +
        Number(p.reactionsCount?.like ?? 0) +
        Number(p.reactionsCount?.care ?? 0);
      const clapCount = Number(p.reactionsCount?.clap ?? 0);
      const laughCount = Number(p.reactionsCount?.haha ?? 0);
      return {
        id: `story_post_${p.id}`,
        postId: p.id,
        authorId: p.authorId,
        authorName: p.authorName,
        authorAvatar: p.authorAvatar,
        mediaUrl: p.mediaUrl || p.taggedProduct?.image,
        caption: p.title || p.summary || p.content,
        viewed: false,
        reactionsCount: {
          heart: heartCount,
          clap: clapCount,
          laugh: laughCount,
        },
        userReaction: postReactionToStory(p.userReaction),
      };
    });

    const seededStories: Story[] = INITIAL_STORIES.map((base) => {
      if (base.id === 'story_user') return base;
      const reactionState = storyReactions[base.id];
      return {
        ...base,
        reactionsCount: reactionState?.counts ??
          base.reactionsCount ?? { heart: 0, clap: 0, laugh: 0 },
        userReaction: reactionState?.userReaction ?? base.userReaction,
      };
    });

    const userCard = seededStories.find((s) => s.id === 'story_user');
    const restSeeded = seededStories.filter((s) => s.id !== 'story_user');
    return [...(userCard ? [userCard] : []), ...userCreatedStories, ...restSeeded];
  }, [posts, storyReactions]);

  const handleReactToStory = useCallback(
    (storyId: string, reaction: StoryReactionType) => {
      if (!storyId) return;
      const linkedPostId = storyId.startsWith('story_post_')
        ? storyId.slice('story_post_'.length)
        : undefined;
      const matchingPost =
        (linkedPostId && posts.find((p) => p.id === linkedPostId)) ||
        posts.find((p) => p.id === storyId);

      if (matchingPost) {
        handleReactToPost(matchingPost.id, STORY_TO_POST_REACTION[reaction]);
        return;
      }

      setStoryReactions((prev) => {
        const baseStory = INITIAL_STORIES.find((s) => s.id === storyId);
        const currentEntry: StoryReactionEntry = prev[storyId] || {
          counts: {
            heart: baseStory?.reactionsCount?.heart ?? 0,
            clap: baseStory?.reactionsCount?.clap ?? 0,
            laugh: baseStory?.reactionsCount?.laugh ?? 0,
          },
          userReaction: baseStory?.userReaction,
        };

        const currentRx = currentEntry.userReaction;
        const nextRx = currentRx === reaction ? undefined : reaction;
        const nextCounts = { ...currentEntry.counts };

        if (currentRx) {
          nextCounts[currentRx] = Math.max(0, nextCounts[currentRx] - 1);
        }
        if (nextRx) {
          nextCounts[nextRx] = nextCounts[nextRx] + 1;
        }

        return {
          ...prev,
          [storyId]: {
            counts: nextCounts,
            userReaction: nextRx,
          },
        };
      });
    },
    [posts, handleReactToPost]
  );

  const handleAddComment = useCallback(
    (postId: string, commentText: string) => {
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;

          const newComment = {
            id: `c_${Date.now()}`,
            authorName: currentUser.name,
            authorAvatar: currentUser.avatar,
            content: commentText,
            timestamp: 'Just now',
            likes: 0,
          };

          return {
            ...p,
            comments: [...p.comments, newComment],
          };
        })
      );
    },
    [currentUser]
  );

  const handleAddPostReview = useCallback(
    (postId: string, rating: number, comment: string) => {
      const cleanComment = comment.trim();
      if (!cleanComment) return;
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          const nextReview = {
            id: `rev_${Date.now()}`,
            authorId: currentUser.id,
            authorName: currentUser.name,
            authorAvatar: currentUser.avatar,
            rating: Math.min(5, Math.max(1, Math.round(rating))),
            comment: cleanComment,
            verifiedPurchase: Boolean(p.verifiedPurchase),
            createdAt: new Date().toISOString(),
          };
          return {
            ...p,
            reviews: [nextReview, ...(p.reviews || [])],
          };
        })
      );
    },
    [currentUser]
  );

  const handleAddPostQuestion = useCallback(
    (postId: string, question: string) => {
      const cleanQ = question.trim();
      if (!cleanQ) return;
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          const nextQ = {
            id: `qna_${Date.now()}`,
            authorId: currentUser.id,
            authorName: currentUser.name,
            question: cleanQ,
            createdAt: new Date().toISOString(),
          };
          return {
            ...p,
            qna: [nextQ, ...(p.qna || [])],
          };
        })
      );
    },
    [currentUser]
  );

  const handleAnswerPostQuestion = useCallback(
    (postId: string, questionId: string, answer: string) => {
      const cleanA = answer.trim();
      if (!cleanA) return;
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            qna: (p.qna || []).map((q) =>
              q.id === questionId ? { ...q, answer: cleanA, answeredBy: currentUser.name } : q
            ),
          };
        })
      );
    },
    [currentUser]
  );

  const handleAddPostBid = useCallback(
    (postId: string, payload: { amountBdt?: number; deliveryEta?: string; comment: string }) => {
      const cleanComment = payload.comment.trim();
      if (!cleanComment) return;
      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          const nextBid = {
            id: `bid_${Date.now()}`,
            bidderId: currentUser.id,
            bidderName: currentUser.name,
            bidderAvatar: currentUser.avatar,
            amountBdt: payload.amountBdt,
            deliveryEta: payload.deliveryEta?.trim() || undefined,
            comment: cleanComment,
            status: 'submitted' as const,
            createdAt: new Date().toISOString(),
          };
          return {
            ...p,
            bids: [nextBid, ...(p.bids || [])],
          };
        })
      );
    },
    [currentUser]
  );

  const handleToggleSavedPost = useCallback((postId: string) => {
    if (!postId) return;
    setSavedPostIds((prev) =>
      prev.includes(postId)
        ? prev.filter((savedId) => savedId !== postId)
        : [postId, ...prev]
    );
  }, []);

  const handleUniversalContentCreated = useCallback(
    (createdRaw: unknown) => {
      if (!createdRaw || typeof createdRaw !== 'object') return;
      const anyCreated = createdRaw as { lifecycleStatus?: string; status?: string };
      const status = anyCreated.lifecycleStatus || anyCreated.status;
      if (status === 'draft' || status === 'scheduled') {
        return;
      }
      const normalized = {
        ...createdRaw,
        timestamp: 'Just now',
      };
      // Dynamically normalize via socialFeedApiClient helper shape
      const item = normalized as SocialPost;
      if (!item.id) return;
      setPosts((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
      onPostCreated?.(item);
    },
    [onPostCreated]
  );

  const handleContentLifecycleChanged = useCallback(
    (contentId: string, newStatus: string) => {
      if (!contentId) return;
      setPosts((prev) =>
        prev
          .map((item) =>
            item.id === contentId || item.contentId === contentId
              ? { ...item, lifecycleStatus: newStatus as SocialPost['lifecycleStatus'] }
              : item
          )
          .filter((item) => item.lifecycleStatus !== 'deleted')
      );
    },
    []
  );

  const handleContentUpdated = useCallback((updatedRaw: unknown) => {
    if (!updatedRaw || typeof updatedRaw !== 'object') return;
    const item = updatedRaw as SocialPost;
    const matchId = item.contentId || item.id;
    if (!matchId) return;
    setPosts((prev) =>
      prev.map((p) => (p.id === matchId || p.contentId === matchId ? { ...p, ...item } : p))
    );
  }, []);

  return {
    posts,
    stories,
    savedPostIds,
    isFeedLoading,
    setPosts,
    mergeServerPosts,
    refreshServerPosts,
    handleCreatePost,
    handleUniversalContentCreated,
    handleContentLifecycleChanged,
    handleContentUpdated,
    handleReactToPost,
    handleReactToStory,
    handleAddComment,
    handleAddPostReview,
    handleAddPostQuestion,
    handleAnswerPostQuestion,
    handleAddPostBid,
    handleToggleSavedPost,
  };
}
