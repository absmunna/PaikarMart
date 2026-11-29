import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StoriesTray } from '@/portals/community/social-feed/components/StoriesTray';
import { PostComposer } from '@/portals/community/social-feed/components/PostComposer';
import { FeedPostCard } from '@/features/social';
import { PersonalVerificationModal } from '@/portals/utilities/user-profile/components/PersonalVerificationModal';
import { useAuth } from '@/features/auth';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  AdMobBanner,
  SocialFeedListSkeleton,
  SocialPostSkeleton,
} from '@/design-system/components';
import { INITIAL_STORIES } from '@/data/mockData';
import { User, SocialPost, CommerceItem, ReactionType, PostType, TaggedProduct, CitizenPostCategory } from '@/types';

interface SocialPortalProps {
  currentUser: User;
  posts: SocialPost[];
  savedPostIds: string[];
  commerceItems: CommerceItem[];
  isLoading?: boolean;
  onCreatePost: (
    content: string,
    taggedProduct?: TaggedProduct,
    mediaUrl?: string,
    postType?: PostType,
    citizenCategory?: CitizenPostCategory,
    aiSafetyVerified?: boolean,
    aiRiskAssessment?: 'safe' | 'low_risk' | 'high_risk_flagged'
  ) => void;
  onReactToPost: (postId: string, reaction: ReactionType) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onToggleSavedPost: (postId: string) => void;
  onAddToCart: (item: CommerceItem) => void;
}

export const SocialPortal: React.FC<SocialPortalProps> = ({
  currentUser,
  posts,
  savedPostIds,
  commerceItems,
  isLoading = false,
  onCreatePost,
  onReactToPost,
  onAddComment,
  onToggleSavedPost,
  onAddToCart
}) => {
  const { setCurrentUser } = useAuth();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [visibleCount, setVisibleCount] = useState(5);
  const [feedFilter, setFeedFilter] = useState<'all' | 'products' | 'media' | 'demands' | 'verified'>('all');
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const feedTopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(5);
  }, [posts.length, feedFilter]);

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
    switch (feedFilter) {
      case 'products':
        return posts.filter((p) => Boolean(p.taggedProduct));
      case 'media':
        return posts.filter((p) => Boolean(p.mediaUrl?.trim()));
      case 'demands':
        return posts.filter((p) => p.postType === 'demand' || p.postType === 'sale');
      case 'verified':
        return posts.filter((p) => Boolean(p.authorVerified));
      default:
        return posts;
    }
  }, [posts, feedFilter]);

  const visiblePosts = filteredPosts.slice(0, visibleCount);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (isLoading || !sentinel || visibleCount >= filteredPosts.length) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisibleCount((count) => Math.min(count + 5, filteredPosts.length));
    }, { rootMargin: '280px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [isLoading, filteredPosts.length, visibleCount]);

  return (
    <div ref={feedTopRef} className="space-y-4 sm:space-y-6 pb-2 animate-fadeIn">
      {/* Facebook Horizontal Stories Carousel */}
      <StoriesTray
        stories={INITIAL_STORIES}
        currentUser={currentUser}
      />

      {/* "What's on your mind?" Post Composer with Tag Commerce Product */}
      <PostComposer
        currentUser={currentUser}
        commerceItems={commerceItems}
        onCreatePost={handlePublishPost}
        onOpenVerificationModal={() => setIsVerificationModalOpen(true)}
      />

      {/* Feed Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 px-0.5" role="group" aria-label={isBn ? 'ফিড ক্যাটাগরি' : 'Feed categories'}>
        {[
          { id: 'all', labelBn: 'সব পোস্ট', labelEn: 'All Posts' },
          { id: 'products', labelBn: 'পণ্যসহ পোস্ট', labelEn: 'Products' },
          { id: 'media', labelBn: 'ছবি ও ভিডিও', labelEn: 'Photos & Media' },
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
            className={`min-h-9 px-4 rounded-full text-xs font-bold whitespace-nowrap transition-all pm-touch cursor-pointer ${
              feedFilter === tab.id
                ? 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white shadow-md shadow-[#315CFF]/20'
                : 'bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
            }`}
          >
            {isBn ? tab.labelBn : tab.labelEn}
          </button>
        ))}
      </div>

      {/* Feed Posts List */}
      {isLoading ? (
        <SocialFeedListSkeleton count={3} />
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
              />
              {index === 2 && <AdMobBanner />}
            </React.Fragment>
          ))}

          {visiblePosts.length > 0 && visiblePosts.length < 3 && <AdMobBanner />}

          {visibleCount < filteredPosts.length && (
            <div ref={loadMoreRef} aria-label="Loading older posts" aria-live="polite">
              <SocialPostSkeleton showMedia={false} />
            </div>
          )}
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
    </div>
  );
};

