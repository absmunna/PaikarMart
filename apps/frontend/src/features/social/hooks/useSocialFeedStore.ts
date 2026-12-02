import { useCallback, useEffect, useState } from 'react';
import type {
  CitizenPostCategory,
  PostType,
  ReactionType,
  SocialPost,
  TaggedProduct,
  User,
} from '@/types';
import { INITIAL_POSTS } from '@/data/mockData';
import { auth } from '@/lib/firebase';
import { loadStoredData, saveStoredData } from '@/lib/supabase';
import {
  createSocialPostApi,
  fetchSocialFeedResult,
  reactToSocialPostApi,
  type FeedSource,
} from '../services/socialFeedApiClient';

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
  const [isFeedLoading, setIsFeedLoading] = useState(true);

  useEffect(() => {
    saveStoredData('POSTS', posts);
  }, [posts]);

  useEffect(() => {
    saveStoredData('SAVED_SOCIAL_POSTS', savedPostIds);
  }, [savedPostIds]);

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
              userReaction: existing.userReaction ?? serverPost.userReaction,
              comments:
                existing.comments.length > serverPost.comments.length
                  ? existing.comments
                  : serverPost.comments,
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
      scheduledAt?: string
    ) => {
      const nowIso = new Date().toISOString();
      const isScheduled = Boolean(scheduledAt && new Date(scheduledAt).getTime() > Date.now());
      const optimisticId = `post_${Date.now()}`;
      const expiresAt = computeOptimisticExpiresAt(postType, nowIso);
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
        content,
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
          content,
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
            prev.map((item) => (item.id === optimisticId ? savedPost : item))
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

        const counts = { ...p.reactionsCount };
        if (currentRx && counts[currentRx as keyof typeof counts] !== undefined) {
          counts[currentRx as keyof typeof counts] = Math.max(
            0,
            counts[currentRx as keyof typeof counts] - 1
          );
        }
        if (nextRx && counts[nextRx as keyof typeof counts] !== undefined) {
          counts[nextRx as keyof typeof counts] = counts[nextRx as keyof typeof counts] + 1;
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
    handleAddComment,
    handleToggleSavedPost,
  };
}
