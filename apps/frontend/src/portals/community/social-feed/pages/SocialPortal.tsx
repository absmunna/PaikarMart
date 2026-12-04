import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquare, X, Image, ShoppingBag } from 'lucide-react';
import { StoriesTray } from '@/portals/community/social-feed/components/StoriesTray';
import { UnifiedPostComposerModal } from '@/portals/community/social-feed/components/UnifiedPostComposerModal';
import { FeedPostCard } from '@/features/social';
import { PersonalVerificationModal } from '@/portals/utilities/user-profile/components/PersonalVerificationModal';
import { useAuth } from '@/features/auth';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  AdMobBanner,
  SocialFeedListSkeleton,
  SocialPostSkeleton,
} from '@/design-system/components';
import { EmptyState } from '@/components/shared/EmptyState';
import { INITIAL_STORIES } from '@/data/mockData';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';
import {
  User,
  SocialPost,
  CommerceItem,
  ReactionType,
  PostType,
  TaggedProduct,
  CitizenPostCategory,
  Story,
  StoryReactionType,
} from '@/types';

interface SocialPortalProps {
  currentUser: User;
  posts: SocialPost[];
  stories?: Story[];
  savedPostIds: string[];
  commerceItems: CommerceItem[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onCreatePost: (
    content: string,
    taggedProduct?: TaggedProduct,
    mediaUrl?: string,
    postType?: PostType,
    citizenCategory?: CitizenPostCategory,
    aiSafetyVerified?: boolean,
    aiRiskAssessment?: 'safe' | 'low_risk' | 'high_risk_flagged',
    scheduledAt?: string,
    title?: string,
    summary?: string
  ) => void;
  onReactToPost: (postId: string, reaction: ReactionType) => void;
  onReactToStory?: (storyId: string, reaction: StoryReactionType) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onToggleSavedPost: (postId: string) => void;
  onAddToCart: (item: CommerceItem) => void;
  onUniversalContentCreated?: (created: unknown) => void;
  onContentLifecycleChanged?: (contentId: string, newStatus: string) => void;
  onContentUpdated?: (updatedItem: unknown) => void;
}

const STORY_REACTION_OPTIONS: {
  id: StoryReactionType;
  emoji: string;
  labelEn: string;
  labelBn: string;
}[] = [
  { id: 'heart', emoji: '❤️', labelEn: 'Heart', labelBn: 'ভালোবাসা' },
  { id: 'clap', emoji: '👏', labelEn: 'Clap', labelBn: 'হাততালি' },
  { id: 'laugh', emoji: '😂', labelEn: 'Laugh', labelBn: 'হাসি' },
];

export const SocialPortal: React.FC<SocialPortalProps> = ({
  currentUser,
  posts,
  stories: propStories,
  savedPostIds,
  commerceItems,
  isLoading = false,
  error = null,
  onRetry,
  onCreatePost,
  onReactToPost,
  onReactToStory,
  onAddComment,
  onToggleSavedPost,
  onAddToCart,
  onUniversalContentCreated,
  onContentLifecycleChanged,
  onContentUpdated,
}) => {
  const { setCurrentUser } = useAuth();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [visibleCount, setVisibleCount] = useState(5);
  const [feedFilter, setFeedFilter] = useState<'all' | 'products' | 'wholesale' | 'media' | 'services' | 'demands' | 'verified'>('all');
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [seenStoryIds, setSeenStoryIds] = useState<string[]>([]);
  const [reactionBurst, setReactionBurst] = useState<{ emoji: string; key: number } | null>(null);
  const [localStoryReactions, setLocalStoryReactions] = useState<
    Record<string, { counts: { heart: number; clap: number; laugh: number }; userReaction?: StoryReactionType }>
  >({});
  const [isUnifiedComposerOpen, setIsUnifiedComposerOpen] = useState(false);
  const [composerInitialType, setComposerInitialType] = useState<PostType>('regular');
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const feedTopRef = useRef<HTMLDivElement>(null);

  const resolvedStories = useMemo<Story[]>(() => {
    if (propStories && propStories.length > 0) return propStories;
    return INITIAL_STORIES.map((base) => {
      const local = localStoryReactions[base.id];
      if (!local) return base;
      return {
        ...base,
        reactionsCount: local.counts,
        userReaction: local.userReaction,
      };
    });
  }, [propStories, localStoryReactions]);

  const viewableStories = useMemo(
    () => resolvedStories.filter((s) => s.id !== 'story_user'),
    [resolvedStories]
  );

  const activeStory = useMemo(
    () => (activeStoryId ? viewableStories.find((s) => s.id === activeStoryId) || null : null),
    [viewableStories, activeStoryId]
  );

  useEffect(() => {
    setVisibleCount(5);
  }, [posts.length, feedFilter]);

  useEffect(() => {
    if (!activeStoryId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveStoryId(null);
        return;
      }
      if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && viewableStories.length > 1) {
        const idx = viewableStories.findIndex((s) => s.id === activeStoryId);
        if (idx < 0) return;
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        const nextIdx = (idx + direction + viewableStories.length) % viewableStories.length;
        const nextStory = viewableStories[nextIdx];
        setActiveStoryId(nextStory.id);
        setSeenStoryIds((prev) => (prev.includes(nextStory.id) ? prev : [...prev, nextStory.id]));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeStoryId, viewableStories]);

  const handleOpenStory = (story: Story) => {
    setActiveStoryId(story.id);
    setSeenStoryIds((prev) => (prev.includes(story.id) ? prev : [...prev, story.id]));
  };

  const handleStepStory = (direction: -1 | 1) => {
    if (!activeStory || viewableStories.length === 0) return;
    const idx = viewableStories.findIndex((s) => s.id === activeStory.id);
    if (idx < 0) return;
    const nextIdx = (idx + direction + viewableStories.length) % viewableStories.length;
    handleOpenStory(viewableStories[nextIdx]);
  };

  const handleTriggerStoryReaction = (story: Story, reaction: StoryReactionType) => {
    const opt = STORY_REACTION_OPTIONS.find((item) => item.id === reaction);
    const isTogglingOff = story.userReaction === reaction;
    if (opt && !isTogglingOff) {
      setReactionBurst({ emoji: opt.emoji, key: Date.now() });
    }
    if (onReactToStory) {
      onReactToStory(story.id, reaction);
      return;
    }
    setLocalStoryReactions((prev) => {
      const current = prev[story.id] || {
        counts: {
          heart: story.reactionsCount?.heart ?? 0,
          clap: story.reactionsCount?.clap ?? 0,
          laugh: story.reactionsCount?.laugh ?? 0,
        },
        userReaction: story.userReaction,
      };
      const nextRx = current.userReaction === reaction ? undefined : reaction;
      const nextCounts = { ...current.counts };
      if (current.userReaction) {
        nextCounts[current.userReaction] = Math.max(0, nextCounts[current.userReaction] - 1);
      }
      if (nextRx) {
        nextCounts[nextRx] = nextCounts[nextRx] + 1;
      }
      return {
        ...prev,
        [story.id]: { counts: nextCounts, userReaction: nextRx },
      };
    });
  };

  const handleOpenComposer = (type: PostType = 'story') => {
    setComposerInitialType(type);
    setIsUnifiedComposerOpen(true);
  };

  const handlePublishPost: SocialPortalProps['onCreatePost'] = (...args) => {
    onCreatePost(...args);
    setVisibleCount((count) => Math.max(count, 5));
    requestAnimationFrame(() => {
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      feedTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const filteredPosts = useMemo(() => {
    const nowMs = Date.now();
    const seen = new Set<string>();
    const uniquePosts = posts.filter((p) => {
      if (!p?.id || seen.has(p.id)) return false;
      if (
        p.lifecycleStatus &&
        ['draft', 'scheduled', 'expired', 'archived', 'deleted', 'cancelled'].includes(p.lifecycleStatus)
      ) {
        return false;
      }
      if (p.expiresAt && !Number.isNaN(Date.parse(p.expiresAt)) && Date.parse(p.expiresAt) <= nowMs) {
        return false;
      }
      seen.add(p.id);
      return true;
    });

    switch (feedFilter) {
      case 'products':
        return uniquePosts.filter(
          (p) => Boolean(p.taggedProduct && p.taggedProduct.type !== 'service') || p.contentType === 'product_listing'
        );
      case 'wholesale':
        return uniquePosts.filter(
          (p) =>
            p.taggedProduct?.type === 'wholesale' ||
            p.postType === 'demand' ||
            p.contentType === 'wholesale_offer' ||
            p.contentType === 'wholesale_requirement' ||
            /wholesale|পাইকারি|লট|b2b/i.test(`${p.content} ${p.taggedProduct?.title || ''}`)
        );
      case 'media':
        return uniquePosts.filter((p) =>
          Boolean(
            p.mediaUrl?.trim() ||
              p.externalVideoId ||
              p.externalUrl ||
              p.contentType === 'youtube_review' ||
              p.contentType === 'youtube_video'
          )
        );
      case 'services':
        return uniquePosts.filter(
          (p) => p.taggedProduct?.type === 'service' || p.contentCategory === 'services'
        );
      case 'demands':
        return uniquePosts.filter(
          (p) => p.postType === 'demand' || p.postType === 'sale' || p.contentCategory === 'demand'
        );
      case 'verified':
        return uniquePosts.filter((p) => Boolean(p.authorVerified || p.verifiedPurchase));
      default:
        return uniquePosts;
    }
  }, [posts, feedFilter]);

  const visiblePosts = filteredPosts.slice(0, visibleCount);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (isLoading || !sentinel || visibleCount >= filteredPosts.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisibleCount((count) => Math.min(count + 5, filteredPosts.length));
      },
      { rootMargin: '280px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isLoading, filteredPosts.length, visibleCount]);

  return (
    <div ref={feedTopRef} className="space-y-4 sm:space-y-5 pb-2 animate-fade-in">
      {/* Horizontal Stories Carousel with Primary Unified Composer Trigger Card */}
      <StoriesTray
        stories={resolvedStories}
        currentUser={currentUser}
        seenStoryIds={seenStoryIds}
        onSelectStory={handleOpenStory}
        onCreateStory={() => handleOpenComposer('story')}
        onOpenComposer={handleOpenComposer}
      />

      {/* Sleek Quick-Access Composer Bar */}
      <div className="flex items-center gap-2.5 p-3 sm:p-3.5 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:border-[var(--pm-accent-border)] transition-colors">
        <img
          src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
          alt={currentUser.name}
          referrerPolicy="no-referrer"
          className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-[var(--pm-border)]"
        />
        <button
          type="button"
          onClick={() => handleOpenComposer('regular')}
          className="flex-1 text-left px-4 py-2.5 rounded-full bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] text-xs sm:text-sm font-medium border border-[var(--pm-border)] transition-colors cursor-pointer truncate"
        >
          {isBn
            ? `${currentUser.name.split(' ')[0]}, আপনার মনের কথা বা অফার শেয়ার করুন...`
            : `What's on your mind, ${currentUser.name.split(' ')[0]}? Share an update...`}
        </button>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenComposer('regular')}
            title={isBn ? 'ছবি' : 'Photo'}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
          >
            <Image className="w-4 h-4 text-emerald-500" />
            <span className="hidden sm:inline">{isBn ? 'ছবি' : 'Photo'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenComposer('demand')}
            title={isBn ? 'চাহিদা / ডিমান্ড' : 'Demand'}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-amber-500" />
            <span className="hidden sm:inline">{isBn ? 'ডিমান্ড' : 'Demand'}</span>
          </button>
        </div>
      </div>

      {/* Feed Category Filter Pills */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 px-0.5"
        role="group"
        aria-label={isBn ? 'ফিড ক্যাটাগরি' : 'Feed categories'}
      >
        {[
          { id: 'all', labelBn: 'সব পোস্ট', labelEn: 'All Posts' },
          { id: 'products', labelBn: 'পণ্যসহ পোস্ট', labelEn: 'Products' },
          { id: 'wholesale', labelBn: 'হোলসেল / B2B', labelEn: 'Wholesale' },
          { id: 'media', labelBn: 'ছবি ও ভিডিও', labelEn: 'Photos & Video' },
          { id: 'services', labelBn: 'সার্ভিস', labelEn: 'Services' },
          { id: 'demands', labelBn: 'চাহিদা / RFQ', labelEn: 'Demands' },
          { id: 'verified', labelBn: 'ভেরিফাইড', labelEn: 'Verified' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setFeedFilter(tab.id as typeof feedFilter);
              setVisibleCount(5);
            }}
            aria-pressed={feedFilter === tab.id}
            className={`min-h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all pm-touch cursor-pointer ${
              feedFilter === tab.id
                ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-sm'
                : 'bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:border-[var(--pm-border-strong)]'
            }`}
          >
            {isBn ? tab.labelBn : tab.labelEn}
          </button>
        ))}
      </div>

      {/* Feed Posts List */}
      {isLoading ? (
        <SocialFeedListSkeleton count={3} />
      ) : error ? (
        <EmptyState
          icon={MessageSquare}
          title={isBn ? 'ফিড লোড করা যায়নি' : 'Could not load feed'}
          description={error}
          action={
            onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--pm-accent)] px-5 text-xs font-bold text-[var(--pm-accent-fg)] shadow-sm hover:brightness-105 cursor-pointer"
              >
                {isBn ? 'আবার চেষ্টা করুন' : 'Try again'}
              </button>
            ) : undefined
          }
        />
      ) : visiblePosts.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={isBn ? 'এই বিভাগে কোনো পোস্ট পাওয়া যায়নি' : 'No posts match this filter'}
          description={
            isBn
              ? 'সব সাম্প্রতিক পোস্ট দেখতে ফিল্টার পরিবর্তন করুন।'
              : 'Switch back to All Posts to browse the full community stream.'
          }
          action={
            feedFilter !== 'all' ? (
              <button
                type="button"
                onClick={() => setFeedFilter('all')}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--pm-accent)] px-5 text-xs font-bold text-[var(--pm-accent-fg)] shadow-sm hover:brightness-105 cursor-pointer"
              >
                {isBn ? 'সব পোস্ট দেখুন' : 'Show all posts'}
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {visiblePosts.map((post, index) => (
            <React.Fragment key={post.id}>
              <FeedPostCard
                post={post}
                currentUser={currentUser}
                isSaved={savedPostIds.includes(post.id)}
                onReact={onReactToPost}
                onAddComment={onAddComment}
                onToggleSave={onToggleSavedPost}
                onAddToCart={onAddToCart}
                commerceItems={commerceItems}
                onLifecycleChanged={onContentLifecycleChanged}
                onContentUpdated={onContentUpdated}
              />
              {((index === 2) || (visiblePosts.length < 3 && index === visiblePosts.length - 1)) && (
                <AdMobBanner />
              )}
            </React.Fragment>
          ))}

          {visibleCount < filteredPosts.length && (
            <div ref={loadMoreRef} aria-label="Loading older posts" aria-live="polite">
              <SocialPostSkeleton showMedia={false} />
            </div>
          )}
        </div>
      )}

      {/* Story Viewer Modal */}
      {activeStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeStory.authorName}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 backdrop-blur-md p-3 sm:p-6 animate-fade-in"
          onClick={() => setActiveStoryId(null)}
        >
          <div
            className="relative w-full max-w-md aspect-[9/16] max-h-[88vh] rounded-[28px] overflow-hidden bg-slate-900 border border-white/15 shadow-2xl flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            {activeStory.mediaUrl?.trim() ? (
              <img
                src={activeStory.mediaUrl.trim()}
                alt={activeStory.authorName}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--pm-accent)] to-emerald-900" />
            )}

            {/* Top Progress Indicators + Header Bar */}
            <div className="relative z-10 px-4 pt-3 pb-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent space-y-3">
              {viewableStories.length > 0 && (
                <div
                  className="flex items-center gap-1.5"
                  role="tablist"
                  aria-label={isBn ? 'স্টোরি অগ্রগতি' : 'Story progress'}
                >
                  {(() => {
                    const activeIdx = viewableStories.findIndex((s) => s.id === activeStory.id);
                    return viewableStories.map((storyItem, idx) => {
                      const isCurrent = idx === activeIdx;
                      const isPast = idx < activeIdx;
                      return (
                        <button
                          key={storyItem.id}
                          type="button"
                          role="tab"
                          aria-selected={isCurrent}
                          aria-label={`${storyItem.authorName} (${idx + 1}/${viewableStories.length})`}
                          onClick={() => handleOpenStory(storyItem)}
                          className="group/seg flex-1 py-1.5 cursor-pointer"
                        >
                          <span
                            className={`block h-1 w-full rounded-full transition-all duration-200 ${
                              isCurrent
                                ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]'
                                : isPast
                                  ? 'bg-white/75 group-hover/seg:bg-white'
                                  : 'bg-white/30 group-hover/seg:bg-white/55'
                            }`}
                          />
                        </button>
                      );
                    });
                  })()}
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={safeMediaSrc(activeStory.authorAvatar, DEFAULT_AVATAR_URL)}
                    alt={activeStory.authorName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-white/80 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{activeStory.authorName}</p>
                    {activeStory.isLive && (
                      <span className="inline-block rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        {isBn ? 'লাইভ' : 'Live'}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveStoryId(null)}
                  aria-label={isBn ? 'স্টোরি বন্ধ করুন' : 'Close story'}
                  className="w-11 h-11 rounded-full bg-black/50 text-white hover:bg-black/75 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Middle Stepper Controls */}
            {viewableStories.length > 1 && (
              <div className="relative z-10 px-3 flex items-center justify-between my-auto pointer-events-none">
                <button
                  type="button"
                  onClick={() => handleStepStory(-1)}
                  aria-label={isBn ? 'আগের স্টোরি' : 'Previous story'}
                  className="pointer-events-auto w-11 h-11 rounded-full bg-black/45 text-white hover:bg-black/70 flex items-center justify-center backdrop-blur-sm transition-transform active:scale-95 cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepStory(1)}
                  aria-label={isBn ? 'পরের স্টোরি' : 'Next story'}
                  className="pointer-events-auto w-11 h-11 rounded-full bg-black/45 text-white hover:bg-black/70 flex items-center justify-center backdrop-blur-sm transition-transform active:scale-95 cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}

            {/* Floating Reaction Burst Feedback */}
            {reactionBurst && (
              <div
                key={reactionBurst.key}
                aria-hidden="true"
                className="pointer-events-none relative z-20 flex justify-center motion-reduce:hidden"
              >
                <span className="text-4xl animate-scale-in drop-shadow-lg">{reactionBurst.emoji}</span>
              </div>
            )}

            {/* Bottom Caption & Story Reactions Bar (Thumb Zone) */}
            <div className="relative z-10 p-4 pt-8 bg-gradient-to-t from-black/90 via-black/65 to-transparent space-y-3">
              {activeStory.caption && (
                <p className="text-xs sm:text-sm font-medium text-white/95 leading-snug line-clamp-2">
                  {activeStory.caption}
                </p>
              )}

              {(() => {
                const counts = activeStory.reactionsCount || { heart: 0, clap: 0, laugh: 0 };
                const total = counts.heart + counts.clap + counts.laugh;
                return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-white/80">
                      <span>
                        {total > 0
                          ? isBn
                            ? `মোট ${total.toLocaleString()}টি প্রতিক্রিয়া`
                            : `${total.toLocaleString()} total ${total === 1 ? 'reaction' : 'reactions'}`
                          : isBn
                            ? 'প্রথম প্রতিক্রিয়া জানান'
                            : 'Be the first to react'}
                      </span>
                      {activeStory.userReaction && (
                        <span className="text-white/95">
                          {isBn ? 'আপনার প্রতিক্রিয়া যুক্ত হয়েছে' : 'Reacted'}
                        </span>
                      )}
                    </div>

                    <div
                      role="group"
                      aria-label={isBn ? 'স্টোরি প্রতিক্রিয়া' : 'Story reactions'}
                      className="grid grid-cols-3 gap-2"
                    >
                      {STORY_REACTION_OPTIONS.map((option) => {
                        const isSelected = activeStory.userReaction === option.id;
                        const count = counts[option.id] ?? 0;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleTriggerStoryReaction(activeStory, option.id)}
                            className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-95 cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--pm-accent)] border-white/70 text-[var(--pm-accent-fg)] shadow-lg'
                                : 'bg-white/15 border-white/25 text-white hover:bg-white/25 backdrop-blur-md'
                            }`}
                          >
                            <span aria-hidden="true" className="text-base leading-none">
                              {option.emoji}
                            </span>
                            <span className="truncate">{isBn ? option.labelBn : option.labelEn}</span>
                            <span className="font-mono text-[11px] tabular-nums opacity-90">
                              {count.toLocaleString()}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <PersonalVerificationModal
        isOpen={isVerificationModalOpen}
        onClose={() => setIsVerificationModalOpen(false)}
        currentUser={currentUser}
        onVerificationSubmitted={(docType, docNumber) => {
          setCurrentUser((prev) => ({
            ...prev,
            personalVerification: {
              status: 'verified',
              documentType: docType,
              documentNumber: docNumber,
              verifiedAt: new Date().toISOString().split('T')[0],
              verificationBadge: 'Verified Citizen (স্মার্ট নাগরিক)',
            },
            canPostHomemade: true,
            canParticipateBids: true,
            canPostRental: true,
            canPostUsedGoods: true,
          }));
        }}
      />

      {/* Unified Full-Page / Sheet Post & Story Composer */}
      <UnifiedPostComposerModal
        isOpen={isUnifiedComposerOpen}
        onClose={() => setIsUnifiedComposerOpen(false)}
        currentUser={currentUser}
        commerceItems={commerceItems}
        initialPostType={composerInitialType}
        onCreatePost={handlePublishPost}
        onOpenVerificationModal={() => setIsVerificationModalOpen(true)}
        onUniversalContentCreated={onUniversalContentCreated}
      />
    </div>
  );
};
