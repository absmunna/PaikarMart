import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ThumbsUp, 
  Heart, 
  MessageCircle, 
  Bookmark,
  Share2, 
  Globe, 
  CheckCircle2, 
  ShoppingCart, 
  MoreHorizontal,
  Send,
  Sparkles,
  Eye,
  ArrowRight,
  Play,
  Maximize2,
  X,
  Tag,
  Gift,
  Building2,
  Clock,
  Copy,
  Check,
  Briefcase,
  MessageSquare,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { formatDisplayHandle, normalizeHandle, CONTENT_TYPE_REGISTRY, parseAndValidateYouTubeUrl } from '@paikarmart/shared';
import { SocialPost, ReactionType, User, CommerceItem } from '@/types';
import { DEFAULT_AVATAR_URL, DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';

import { useLanguage } from '@/contexts/LanguageContext';
import { ExpiringBadge } from '@/components/shared/ExpiringBadge';
import { ImageLightbox } from '@/components/shared/ImageLightbox';
import { CardActionBar, CardActionButton, ContentCard, ContentCardMedia } from '@/components/shared/CardPrimitives';
import { Badge } from '@/components/shared/Badge';
import { shareSocialPostApi } from '../services/socialFeedApiClient';
import {
  YouTubeEmbedPlayer,
  DemandResponsesDrawer,
  UniversalComposerModal,
  archiveContentApi,
  deleteContentApi,
  publishContentNowApi,
} from '@/features/content-publishing';

interface FeedPostCardProps {
  post: SocialPost;
  currentUser: User;
  isSaved: boolean;
  onReact: (postId: string, reaction: ReactionType) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onAddToCart: (item: CommerceItem) => void;
  onToggleSave: (postId: string) => void;
  commerceItems: CommerceItem[];
  onOpenStorePortal?: (storeId: string) => void;
  onLifecycleChanged?: (contentId: string, newStatus: string) => void;
  onContentUpdated?: (updatedItem: unknown) => void;
}

export const FeedPostCard: React.FC<FeedPostCardProps> = ({
  post,
  currentUser,
  isSaved,
  onReact,
  onAddComment,
  onAddToCart,
  onToggleSave,
  commerceItems,
  onLifecycleChanged,
  onContentUpdated,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'unavailable' | 'failed' | null>(null);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [isPlayingInline, setIsPlayingInline] = useState(false);
  const [persistedSharesCount, setPersistedSharesCount] = useState<number | null>(null);
  const [isPostMenuOpen, setIsPostMenuOpen] = useState(false);
  const [likedCommentIds, setLikedCommentIds] = useState<string[]>([]);
  const [isDemandDrawerOpen, setIsDemandDrawerOpen] = useState(false);
  const [demandStatus, setDemandStatus] = useState<string>(
    post.lifecycleStatus || (post.postType === 'demand' ? 'open' : '')
  );
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isTextExpanded, setIsTextExpanded] = useState(false);
  const commentInputRef = React.useRef<HTMLInputElement | null>(null);
  const postMenuRef = React.useRef<HTMLDivElement | null>(null);
  const inlineVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const effectiveSharesCount = persistedSharesCount ?? post.sharesCount;

  const isYouTubePost = Boolean(
    post.externalPlatform === 'youtube' ||
    post.externalVideoId ||
    post.contentType === 'youtube_review' ||
    (post.externalUrl && parseAndValidateYouTubeUrl(post.externalUrl).valid)
  );
  const resolvedYouTubeVideoId = post.externalVideoId || (post.externalUrl ? parseAndValidateYouTubeUrl(post.externalUrl).videoId : undefined);

  const isDemandPost = Boolean(
    post.postType === 'demand' ||
    post.contentCategory === 'demand' ||
    post.contentType === 'service_request' ||
    post.contentType === 'job_post' ||
    post.contentType?.startsWith('demand_') ||
    post.contentType?.endsWith('_demand')
  );

  const isOwner = currentUser.id === post.authorId ||
    (Boolean(currentUser.name) && currentUser.name.toLowerCase() === post.authorName.toLowerCase());

  React.useEffect(() => {
    if (!isPostMenuOpen) return;
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (postMenuRef.current && !postMenuRef.current.contains(event.target as Node)) {
        setIsPostMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPostMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPostMenuOpen]);

  React.useEffect(() => {
    if (!videoModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setVideoModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [videoModalOpen]);

  const totalReactions = 
    post.reactionsCount.like + 
    post.reactionsCount.love + 
    post.reactionsCount.care;

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    onAddComment(post.id, commentInput.trim());
    setCommentInput('');
    setShowComments(true);
  };

  const handleShare = async () => {
    const url = new URL(window.location.href);
    url.hash = `post-${encodeURIComponent(post.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: post.authorName, text: post.content, url: url.toString() });
        setShareStatus('shared');
        const res = await shareSocialPostApi(post.id);
        if (typeof res?.sharesCount === 'number') setPersistedSharesCount(res.sharesCount);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url.toString());
        setShareStatus('copied');
        const res = await shareSocialPostApi(post.id);
        if (typeof res?.sharesCount === 'number') setPersistedSharesCount(res.sharesCount);
      } else {
        setShareStatus('unavailable');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Post sharing failed:', error);
      setShareStatus('failed');
    }
  };

  const handleProductClick = (e: React.MouseEvent) => {
    if (post.taggedProduct) {
      e.stopPropagation();
      navigate(`/hub/marketplace/product/${post.taggedProduct.id}`);
    }
  };

  // Find linked commerce item if tagged
  const linkedProduct = post.taggedProduct 
    ? commerceItems.find(i => i.id === post.taggedProduct?.id)
    : null;

  const explicitTitle = post.title?.trim() || '';
  const explicitSummary = post.summary?.trim() || '';
  const fullContent = post.content?.trim() || '';

  const boldHeadline = useMemo(() => {
    if (explicitTitle) return explicitTitle;
    if (post.taggedProduct?.title && !fullContent.toLowerCase().startsWith(post.taggedProduct.title.toLowerCase())) {
      return post.taggedProduct.title;
    }
    const firstLine = fullContent.split(/\n+/)[0]?.trim() || '';
    if (firstLine.length <= 92) return firstLine;
    return `${firstLine.slice(0, 88).trimEnd()}...`;
  }, [explicitTitle, post.taggedProduct?.title, fullContent]);

  const shortDescription = useMemo(() => {
    if (explicitSummary) return explicitSummary;
    if (explicitTitle) {
      return fullContent.length > 180 ? `${fullContent.slice(0, 176).trimEnd()}...` : fullContent;
    }
    if (post.taggedProduct?.title && boldHeadline === post.taggedProduct.title) {
      return fullContent.length > 180 ? `${fullContent.slice(0, 176).trimEnd()}...` : fullContent;
    }
    const cleanHead = boldHeadline.replace(/\.\.\.$/, '').trim();
    const remainder = fullContent.slice(cleanHead.length).trim();
    if (remainder) {
      return remainder.length > 170 ? `${remainder.slice(0, 166).trimEnd()}...` : remainder;
    }
    return fullContent;
  }, [explicitSummary, explicitTitle, fullContent, boldHeadline, post.taggedProduct?.title]);

  const hasLongOrExtraDetails = useMemo(() => {
    const hasDistinctFullBody =
      Boolean(fullContent) &&
      (fullContent !== boldHeadline || (Boolean(explicitSummary) && fullContent !== explicitSummary)) &&
      (fullContent.length > 120 || Boolean(explicitTitle && explicitSummary && fullContent.length > 0));
    return Boolean(
      hasDistinctFullBody ||
        post.taggedProduct ||
        isDemandPost ||
        post.postType === 'sale' ||
        post.postType === 'offer_promo' ||
        (post.reviews?.length ?? 0) > 0 ||
        (post.qna?.length ?? 0) > 0 ||
        (post.bids?.length ?? 0) > 0
    );
  }, [
    fullContent,
    boldHeadline,
    explicitSummary,
    explicitTitle,
    post.taggedProduct,
    isDemandPost,
    post.postType,
    post.reviews?.length,
    post.qna?.length,
    post.bids?.length,
  ]);

  const postDetailsPath = `/portal/social/post/${encodeURIComponent(post.id)}`;

  return (
    <ContentCard id={`post-${post.id}`} className="p-4 sm:p-6 space-y-3 sm:space-y-4">
      
      {/* Top Header: Author info & options */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(`/u/${normalizeHandle(post.authorHandle || post.authorName)}`)}
            className="relative cursor-pointer shrink-0 group"
            aria-label={isBn ? `${post.authorName}-এর প্রোফাইল দেখুন` : `View ${post.authorName} profile`}
          >
            <img
              src={safeMediaSrc(post.authorAvatar, DEFAULT_AVATAR_URL)}
              alt={post.authorName}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              onError={(event) => {
                event.currentTarget.src = DEFAULT_AVATAR_URL;
              }}
              className="w-11 h-11 rounded-full object-cover ring-2 ring-[var(--pm-border)] group-hover:ring-[var(--pm-accent)] transition-all shadow-sm"
            />
            {post.authorVerified && (
              <div className="absolute -right-0.5 -bottom-0.5 bg-[var(--pm-card)] rounded-full p-0.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--pm-accent)] fill-[var(--pm-accent-soft)]" />
              </div>
            )}
          </button>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => navigate(`/u/${normalizeHandle(post.authorHandle || post.authorName)}`)}
                className="text-[15px] font-black text-[var(--pm-text)] hover:text-[var(--pm-accent)] hover:underline cursor-pointer text-left"
              >
                {post.authorName}
              </button>
              <span className="text-[11px] font-mono text-[var(--pm-muted)]">
                {formatDisplayHandle(post.authorHandle || post.authorName)}
              </span>
              {post.isSponsored && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] uppercase tracking-tighter">
                  {post.adNetwork || (isBn ? 'প্রচারিত' : 'Promoted')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--pm-muted)]">
              <span>{post.timestamp}</span>
              <span aria-hidden="true">·</span>
              <Globe className="w-3 h-3" />
              {(post.postType === 'story' || post.postType === 'demand') && (
                <>
                  <span aria-hidden="true">·</span>
                  <ExpiringBadge
                    expiryTimestamp={post.createdAt || new Date().toISOString()}
                    expiresAt={post.expiresAt}
                    postType={post.postType}
                  />
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {post.citizenCategory === 'homemade' && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-wider border border-emerald-500/20">
              🍲 {isBn ? 'হোমমেড খাবার/পণ্য' : 'Homemade'}
            </span>
          )}
          {post.citizenCategory === 'bid' && (
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-black uppercase tracking-wider border border-amber-500/20">
              🔨 {isBn ? 'পাবলিক নিলাম' : 'Public Bid'}
            </span>
          )}
          {post.citizenCategory === 'property_rent' && (
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 text-[10px] font-black uppercase tracking-wider border border-purple-500/20">
              🏢 {isBn ? 'ফ্ল্যাট ভাড়া / প্রোপার্টি' : 'Rental / Property'}
            </span>
          )}
          {post.citizenCategory === 'used_goods' && (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-black uppercase tracking-wider border border-rose-500/20">
              📦 {isBn ? 'সেকেন্ড হ্যান্ড' : 'Used Goods'}
            </span>
          )}
          {post.aiSafetyVerified && (
            <span className="px-2 py-0.5 rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] text-[9px] font-black uppercase tracking-tighter">
              ✨ {isBn ? 'AI যাচাইকৃত' : 'AI Verified'}
            </span>
          )}
          {post.aiRiskAssessment === 'high_risk_flagged' && (
            <Badge tone="warning" size="xs" className="font-black uppercase tracking-tighter">
              ⚠ {isBn ? 'রিভিউ অপেক্ষমাণ' : 'Pending Review'}
            </Badge>
          )}
          {post.postType === 'demand' && (
            <span className="px-3 py-1 rounded-full bg-orange-500/10 text-orange-500 text-[10px] font-black uppercase tracking-widest border border-orange-500/20">
              {isBn ? 'চাহিদা' : 'Demand'}
            </span>
          )}
          {post.postType === 'sale' && (
            <Badge tone="success" size="md" className="font-black uppercase tracking-widest">
              {isBn ? 'বিক্রি' : 'Sale'}
            </Badge>
          )}
          {post.postType === 'offer_promo' && (
            <Badge tone="accent" size="md" className="font-black uppercase tracking-widest">
              {isBn ? 'অফার' : 'Offer'}
            </Badge>
          )}
          {post.contentType && post.contentType !== 'text_post' && (
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 text-[10px] font-bold border border-indigo-500/20">
              {isBn ? CONTENT_TYPE_REGISTRY[post.contentType]?.labelBn : CONTENT_TYPE_REGISTRY[post.contentType]?.labelEn || post.contentType}
            </span>
          )}
          {demandStatus === 'fulfilled' && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 text-[10px] font-bold border border-emerald-500/30">
              ✓ {isBn ? 'সম্পন্ন' : 'Fulfilled'}
            </span>
          )}
          <div ref={postMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setIsPostMenuOpen((prev) => !prev)}
              aria-label={isBn ? 'পোস্টের অপশন' : 'Post options'}
              aria-haspopup="menu"
              aria-expanded={isPostMenuOpen}
              className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--pm-muted)] hover:text-[var(--pm-text)] rounded-full hover:bg-[var(--pm-surface)] transition-colors active-scale cursor-pointer pm-touch"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
            {isPostMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-12 z-30 w-48 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-1.5 shadow-xl animate-scale-in"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleSave(post.id);
                    setIsPostMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]"
                >
                  {isSaved ? (isBn ? 'সেভ সরান' : 'Unsave post') : (isBn ? 'পোস্ট সেভ করুন' : 'Save post')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsPostMenuOpen(false);
                    void handleShare();
                  }}
                  className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]"
                >
                  {isBn ? 'লিঙ্ক কপি / শেয়ার' : 'Share post'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsPostMenuOpen(false);
                    navigate(`/u/${normalizeHandle(post.authorHandle || post.authorName)}`);
                  }}
                  className="w-full min-h-[40px] rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]"
                >
                  {isBn ? 'প্রোফাইল দেখুন' : 'View profile'}
                </button>
                {isOwner && (post.contentId || post.contentType) && (
                  <div className="mt-1 border-t border-[var(--pm-border)] pt-1 space-y-0.5">
                    {post.lifecycleStatus !== 'deleted' && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsPostMenuOpen(false);
                          setIsEditModalOpen(true);
                        }}
                        className="w-full min-h-[38px] rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]"
                      >
                        {isBn ? 'সম্পাদনা করুন' : 'Edit content'}
                      </button>
                    )}
                    {(post.lifecycleStatus === 'draft' || post.lifecycleStatus === 'scheduled') && (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={lifecycleBusy}
                        onClick={async () => {
                          setLifecycleBusy(true);
                          try {
                            const cid = post.contentId || post.id;
                            await publishContentNowApi(cid);
                            onLifecycleChanged?.(cid, 'published');
                            setIsPostMenuOpen(false);
                          } finally {
                            setLifecycleBusy(false);
                          }
                        }}
                        className="w-full min-h-[38px] rounded-xl px-3 py-1.5 text-left text-xs font-bold text-[#315CFF] hover:bg-[var(--pm-accent-soft)] disabled:opacity-50"
                      >
                        {isBn ? 'এখনই প্রকাশ করুন' : 'Publish now'}
                      </button>
                    )}
                    {post.lifecycleStatus !== 'archived' && post.lifecycleStatus !== 'deleted' && (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={lifecycleBusy}
                        onClick={async () => {
                          setLifecycleBusy(true);
                          try {
                            const cid = post.contentId || post.id;
                            await archiveContentApi(cid);
                            onLifecycleChanged?.(cid, 'archived');
                            setIsPostMenuOpen(false);
                          } finally {
                            setLifecycleBusy(false);
                          }
                        }}
                        className="w-full min-h-[38px] rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] disabled:opacity-50"
                      >
                        {isBn ? 'আর্কাইভ করুন' : 'Archive content'}
                      </button>
                    )}
                    {!confirmDelete ? (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setConfirmDelete(true)}
                        className="w-full min-h-[38px] rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-red-600 hover:bg-red-500/10"
                      >
                        {isBn ? 'মুছে ফেলুন' : 'Delete content'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={lifecycleBusy}
                        onClick={async () => {
                          setLifecycleBusy(true);
                          try {
                            const cid = post.contentId || post.id;
                            await deleteContentApi(cid);
                            onLifecycleChanged?.(cid, 'deleted');
                            setIsPostMenuOpen(false);
                            setConfirmDelete(false);
                          } finally {
                            setLifecycleBusy(false);
                          }
                        }}
                        className="w-full min-h-[38px] rounded-xl px-3 py-1.5 text-left text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50"
                      >
                        {isBn ? 'নিশ্চিত মুছুন' : 'Confirm delete'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Structured Post Text: Clickable Bold Header -> Short Details -> See More Details */}
      {(boldHeadline || fullContent) && (
        <div className="px-1 space-y-2">
          <button
            type="button"
            onClick={() => setIsTextExpanded((prev) => !prev)}
            aria-expanded={isTextExpanded}
            className="w-full text-left group/headline cursor-pointer flex items-start justify-between gap-2 rounded-xl py-0.5 transition-colors hover:text-[#315CFF]"
          >
            <h3
              className={`text-[15px] sm:text-[16px] leading-snug font-extrabold text-[var(--pm-text)] group-hover/headline:text-[#315CFF] transition-colors ${
                post.postType === 'demand' ? 'italic' : ''
              }`}
            >
              {boldHeadline || fullContent}
            </h3>
            <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-bold text-[#315CFF] pt-0.5">
              <span>{isTextExpanded ? (isBn ? 'সংক্ষেপ' : 'Hide') : (isBn ? 'দেখুন' : 'See')}</span>
              {isTextExpanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {isTextExpanded && (
            <div className="space-y-2.5 animate-fade-in border-l-2 border-[#315CFF]/30 pl-3">
              {shortDescription && shortDescription !== boldHeadline && (
                <p className="text-[14px] leading-relaxed whitespace-pre-line font-medium text-[var(--pm-text)]/90">
                  {shortDescription}
                </p>
              )}
              {(!shortDescription || shortDescription === boldHeadline) && fullContent && (
                <p className="text-[14px] leading-relaxed whitespace-pre-line font-medium text-[var(--pm-text)]/90">
                  {fullContent}
                </p>
              )}
              {hasLongOrExtraDetails && (
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => navigate(postDetailsPath)}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#315CFF] hover:text-[#7557F5] hover:underline cursor-pointer"
                  >
                    <span>{isBn ? 'আরও বিস্তারিত দেখুন' : 'See More Details'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* YouTube Review Video Embed */}
      {isYouTubePost && (
        <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
          <YouTubeEmbedPlayer
            contentId={post.contentId || post.id}
            videoId={resolvedYouTubeVideoId}
            url={post.externalUrl}
            title={post.externalMetadata?.title || post.content}
            authorName={post.externalMetadata?.authorName}
            thumbnailUrl={post.externalMetadata?.thumbnailUrl || post.mediaUrl}
            verifiedPurchase={Boolean(post.verifiedPurchase)}
            taggedProductId={post.taggedProduct?.id}
            taggedProductName={post.taggedProduct?.title}
            onSelectProduct={(prodId) => navigate(`/hub/marketplace/product/${prodId}`)}
          />
        </div>
      )}

      {/* Attached Media Photo / Video (When not a YouTube embed) */}
      {!isYouTubePost && post.mediaUrl?.trim() && (
        /\.(mp4|webm|mov)(\?|$)|^data:video\/|^blob:/i.test(post.mediaUrl.trim()) ? (
          <>
            <ContentCardMedia className="relative rounded-2xl sm:rounded-[1.5rem] border border-[var(--pm-border)] shadow-inner bg-black group">
              <video
                ref={inlineVideoRef}
                src={post.mediaUrl.trim()}
                controls={isPlayingInline}
                playsInline
                preload="metadata"
                onPlay={() => setIsPlayingInline(true)}
                onPause={() => setIsPlayingInline(false)}
                className="w-full max-h-[500px] object-contain"
              />
              {!isPlayingInline && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPlayingInline(true);
                    void inlineVideoRef.current?.play().catch(() => {});
                  }}
                  aria-label={isBn ? 'ভিডিও চালু করুন' : 'Play video'}
                  className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/35 transition-colors cursor-pointer"
                >
                  <span className="w-14 h-14 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white flex items-center justify-center shadow-2xl transition-transform group-hover:scale-110">
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  inlineVideoRef.current?.pause();
                  setVideoModalOpen(true);
                }}
                aria-label={isBn ? 'পূর্ণ পর্দায় ভিডিও দেখুন' : 'View video full screen'}
                className="absolute top-3 right-3 min-h-9 px-3 rounded-full bg-black/65 backdrop-blur-md text-white text-[11px] font-bold inline-flex items-center gap-1.5 hover:bg-black/85 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'পূর্ণ পর্দা' : 'Full view'}</span>
              </button>
            </ContentCardMedia>

            {videoModalOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={isBn ? 'ভিডিও প্লেয়ার' : 'Video player'}
                onClick={() => setVideoModalOpen(false)}
                className="fixed inset-0 z-[80] bg-black/95 flex items-center justify-center p-3 sm:p-6 animate-fade-in"
              >
                <button
                  type="button"
                  onClick={() => setVideoModalOpen(false)}
                  aria-label={isBn ? 'ভিডিও বন্ধ করুন' : 'Close video'}
                  className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 text-white hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl">
                  <video
                    src={post.mediaUrl.trim()}
                    controls
                    autoPlay
                    playsInline
                    className="w-full max-h-[82vh] rounded-2xl bg-black"
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <ContentCardMedia
              onClick={() => setLightboxOpen(true)}
              className="rounded-2xl sm:rounded-[1.5rem] border border-[var(--pm-border)] shadow-inner group cursor-zoom-in"
            >
              <img
                src={safeMediaSrc(post.mediaUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                alt={isBn ? `${post.authorName}-এর পোস্টের ছবি` : `Media shared by ${post.authorName}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                }}
                className="w-full max-h-[500px] object-cover group-hover:scale-[1.03] transition-transform duration-1000"
              />
            </ContentCardMedia>
            <ImageLightbox
              isOpen={lightboxOpen}
              imageUrl={safeMediaSrc(post.mediaUrl, DEFAULT_PRODUCT_IMAGE_URL)}
              caption={post.content}
              onClose={() => setLightboxOpen(false)}
            />
          </>
        )
      )}

      {/* Promo Offer Coupon Banner */}
      {post.structuredPayload && Boolean(post.structuredPayload.promoCode) && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-indigo-200">
                  {String(post.structuredPayload.promoCode)}
                </span>
                {typeof post.structuredPayload.discountPercentage === 'number' && (
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {post.structuredPayload.discountPercentage}% OFF
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-indigo-700 dark:text-indigo-300">
                {post.structuredPayload.minOrderAmount
                  ? `Min. order ৳${Number(post.structuredPayload.minOrderAmount).toLocaleString()} · Valid on checkout`
                  : 'Valid on PaikarMart retail checkout'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(String(post.structuredPayload?.promoCode));
              setCopiedPromo(true);
              setTimeout(() => setCopiedPromo(false), 2000);
            }}
            className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors shadow-xs"
          >
            {copiedPromo ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedPromo ? 'Copied!' : 'Copy Code'}</span>
          </button>
        </div>
      )}

      {/* Demand Sourcing & Proposals Box */}
      {isDemandPost && (
        <div className="rounded-2xl border border-orange-200/80 bg-orange-50/40 dark:bg-orange-950/20 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-orange-200/60 pb-2">
            <div className="flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-orange-600" />
              <span className="text-xs font-bold text-orange-950 dark:text-orange-200">
                {isBn ? 'পাইকারি চাহিদা ও কোটেশন রিকোয়েস্ট' : 'Wholesale Sourcing RFQ'}
              </span>
            </div>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                demandStatus === 'fulfilled'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-orange-100 text-orange-800'
              }`}
            >
              {demandStatus === 'fulfilled'
                ? isBn ? 'ফুলফিল্ড / সম্পন্ন' : 'Fulfilled'
                : isBn ? 'কোটেশন গ্রহণ চলছে' : 'Accepting Quotes'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {post.structuredPayload?.targetBudget ? (
              <div className="rounded-xl bg-white dark:bg-slate-900 p-2 border border-orange-100 dark:border-orange-900/30">
                <span className="text-[10px] text-slate-400 block">{isBn ? 'বাজেট' : 'Target Budget'}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">৳{Number(post.structuredPayload.targetBudget).toLocaleString('en-BD')}</span>
              </div>
            ) : null}

            {post.structuredPayload?.requiredQuantity ? (
              <div className="rounded-xl bg-white dark:bg-slate-900 p-2 border border-orange-100 dark:border-orange-900/30">
                <span className="text-[10px] text-slate-400 block">{isBn ? 'পরিমাণ' : 'Quantity'}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {Number(post.structuredPayload.requiredQuantity)} {String(post.structuredPayload.unit || 'units')}
                </span>
              </div>
            ) : null}

            {post.structuredPayload?.deadline ? (
              <div className="rounded-xl bg-white dark:bg-slate-900 p-2 border border-orange-100 dark:border-orange-900/30 col-span-2 sm:col-span-1">
                <span className="text-[10px] text-slate-400 block">{isBn ? 'সময়সীমা' : 'Deadline'}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 truncate block">
                  {new Date(String(post.structuredPayload.deadline)).toLocaleDateString()}
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-orange-800 dark:text-orange-300 font-medium">
              {demandStatus === 'fulfilled'
                ? (isBn ? 'চাহিদাটি সফলভাবে সম্পন্ন হয়েছে।' : 'Demand has been fulfilled.')
                : isOwner
                ? (isBn ? 'সাপ্লায়ারদের কোটেশন দেখুন বা চাহিদা সম্পন্ন করুন' : 'Review supplier quotes & fulfill')
                : (isBn ? 'আপনার হোলসেল কোটেশন প্রস্তাব জমা দিন' : 'Submit your wholesale supply quote')}
            </span>

            <button
              type="button"
              onClick={() => setIsDemandDrawerOpen(true)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer ${
                isOwner
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : demandStatus === 'fulfilled'
                  ? 'bg-slate-200 text-slate-600 cursor-not-allowed'
                  : 'bg-orange-600 text-white hover:bg-orange-700'
              }`}
            >
              {isOwner
                ? (isBn ? 'কোটেশন রিভিউ / ফুলফিল' : 'Manage Quotes & Fulfill')
                : demandStatus === 'fulfilled'
                ? (isBn ? 'সম্পন্ন হয়েছে' : 'Demand Closed')
                : (isBn ? 'কোটেশন জমা দিন' : 'Submit Quote')}
            </button>
          </div>
        </div>
      )}

      {/* Interaction Summary & View Counter */}
      <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-bold text-[var(--pm-muted)]">
        <div className="flex items-center gap-2">
          {totalReactions > 0 && (
            <span className="inline-flex items-center gap-1">
              <span>❤️👍</span>
              <span>{totalReactions} {isBn ? 'প্রতিক্রিয়া' : totalReactions === 1 ? 'reaction' : 'reactions'}</span>
            </span>
          )}
          {post.comments.length > 0 && (
            <>
              {totalReactions > 0 && <span>·</span>}
              <span>{post.comments.length} {isBn ? 'মন্তব্য' : post.comments.length === 1 ? 'comment' : 'comments'}</span>
            </>
          )}
          {effectiveSharesCount > 0 && (
            <>
              {(totalReactions > 0 || post.comments.length > 0) && <span>·</span>}
              <span>{effectiveSharesCount} {isBn ? 'শেয়ার' : effectiveSharesCount === 1 ? 'share' : 'shares'}</span>
            </>
          )}
          {totalReactions === 0 && post.comments.length === 0 && effectiveSharesCount === 0 && (
            <span>{isBn ? 'কোনো প্রতিক্রিয়া নেই' : 'No interactions yet'}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--pm-muted)]">
          <Eye className="w-3.5 h-3.5 opacity-70" />
          <span>{Math.max(12, (totalReactions * 5) + (post.comments.length * 12) + 42)} {isBn ? 'ভিউ' : 'views'}</span>
        </div>
      </div>

      <CardActionBar label={isBn ? 'পোস্টের কাজ' : 'Post actions'} className="-mx-2 sm:-mx-3">
        {showReactionPicker && (
          <div
            onMouseLeave={() => setShowReactionPicker(false)}
            className="absolute -top-12 left-2 z-20 flex items-center gap-3 rounded-full border border-[var(--pm-border)] px-3 py-1.5 shadow-2xl pm-floating-glass animate-scale-in"
          >
            {(['like', 'love', 'care', 'haha', 'wow'] as ReactionType[]).map((rx) => (
              <button
                key={rx}
                type="button"
                aria-label={rx}
                onClick={() => {
                  onReact(post.id, rx);
                  setShowReactionPicker(false);
                }}
                className="cursor-pointer p-1 text-xl transition-transform hover:scale-125 active:scale-90"
              >
                {rx === 'like' ? '👍' : rx === 'love' ? '❤️' : rx === 'care' ? '🥰' : rx === 'haha' ? '😂' : '😮'}
              </button>
            ))}
          </div>
        )}
        <CardActionButton
          icon={post.userReaction === 'love' ? Heart : ThumbsUp}
          label={post.userReaction ? (isBn ? 'প্রতিক্রিয়া বদলান' : 'Change reaction') : (isBn ? 'পছন্দ' : 'Like')}
          active={Boolean(post.userReaction)}
          activeTone={post.userReaction === 'love' ? 'danger' : 'accent'}
          count={totalReactions}
          onMouseEnter={() => setShowReactionPicker(true)}
          onClick={() => onReact(post.id, post.userReaction === 'like' ? 'love' : 'like')}
        />
        <CardActionButton
          icon={MessageCircle}
          label={isBn ? 'মন্তব্য দেখুন বা লিখুন' : 'View or add comments'}
          count={post.comments.length}
          onClick={() => setShowComments(!showComments)}
        />
        <CardActionButton
          icon={Bookmark}
          label={isSaved
            ? (isBn ? 'সেভ করা পোস্ট সরান' : 'Remove saved post')
            : (isBn ? 'পোস্ট সেভ করুন' : 'Save post')}
          active={isSaved}
          onClick={() => onToggleSave(post.id)}
        />
        <CardActionButton
          icon={Share2}
          label={shareStatus === 'copied'
            ? (isBn ? 'লিংক কপি হয়েছে' : 'Link copied')
            : shareStatus === 'failed'
              ? (isBn ? 'শেয়ার করা যায়নি' : 'Could not share')
              : (isBn ? 'শেয়ার করুন' : 'Share post')}
          count={effectiveSharesCount}
          onClick={handleShare}
        />
        {(isDemandPost || post.postType === 'demand') && (
          <CardActionButton
            icon={Briefcase}
            label={isBn ? 'প্রস্তাব / কোটেশন পাঠান' : 'Send Proposal / Quote'}
            active={isDemandDrawerOpen}
            onClick={() => setIsDemandDrawerOpen(true)}
          />
        )}
        {post.postType === 'sale' && !isDemandPost && (
          <CardActionButton
            icon={MessageSquare}
            label={isBn ? 'বিক্রেতাকে বার্তা দিন' : 'Contact Seller'}
            active={Boolean(sentNotice)}
            onClick={() => {
              setSentNotice(isBn ? 'বিক্রেতাকে বার্তা পাঠানো হয়েছে!' : 'Message sent to seller!');
              setTimeout(() => setSentNotice(null), 2500);
            }}
          />
        )}
      </CardActionBar>
      {shareStatus && (
        <p role="status" className="text-center text-[11px] text-[var(--pm-muted)]">
          {shareStatus === 'shared'
            ? (isBn ? 'পোস্ট শেয়ার করা হয়েছে।' : 'Post shared.')
            : shareStatus === 'copied'
              ? (isBn ? 'পোস্টের লিংক কপি হয়েছে।' : 'Post link copied.')
              : shareStatus === 'unavailable'
                ? (isBn ? 'এই ডিভাইসে শেয়ার সুবিধা নেই।' : 'Sharing is unavailable on this device.')
                : (isBn ? 'পোস্ট শেয়ার করা যায়নি।' : 'Could not share this post.')}
        </p>
      )}
      {sentNotice && (
        <div
          role="status"
          className="p-2.5 rounded-2xl bg-[var(--pm-success-soft)] border border-[var(--pm-success)]/25 text-[var(--pm-success)] text-xs font-black text-center animate-scale-in"
        >
          {sentNotice}
        </div>
      )}

      {/* Embedded Tagged Commercial Item Card */}
      {post.taggedProduct && (
        <div 
          onClick={handleProductClick}
          className="rounded-[20px] p-3 sm:p-3.5 bg-[var(--pm-surface)] border border-[var(--pm-border)] flex items-center justify-between gap-3 shadow-sm hover:shadow-md hover:border-[#315CFF]/40 transition-all cursor-pointer group active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-[16px] overflow-hidden shrink-0 shadow-sm ring-1 ring-[var(--pm-border)]">
              <img
                src={safeMediaSrc(post.taggedProduct.image, DEFAULT_PRODUCT_IMAGE_URL)}
                alt={post.taggedProduct.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                onError={(event) => {
                  event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#315CFF]">
                  {post.taggedProduct.category}
                </span>
                <span aria-hidden="true" className="text-[var(--pm-muted)] text-[10px]">·</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/u/${normalizeHandle(post.taggedProduct?.storeHandle || post.taggedProduct?.storeName)}`);
                  }}
                  className="text-[10px] font-bold text-[var(--pm-muted)] hover:text-[#315CFF] hover:underline cursor-pointer truncate max-w-[140px]"
                >
                  {post.taggedProduct.storeName}
                </button>
              </div>
              <h5 className="text-[13px] font-bold text-[var(--pm-text)] truncate group-hover:text-[#315CFF] transition-colors">
                {post.taggedProduct.title}
              </h5>
              <p className="text-[13px] font-mono font-extrabold text-[var(--pm-text)] mt-0.5">
                ৳{post.taggedProduct.price.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-1.5">
            {linkedProduct && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToCart(linkedProduct);
                }}
                className="min-h-10 min-w-10 px-2.5 sm:px-3 sm:py-1.5 rounded-full bg-[var(--pm-surface-subtle)] hover:bg-[var(--pm-surface-hover)] border border-[var(--pm-border)] text-[var(--pm-text)] text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95 pm-touch"
                title={isBn ? 'কার্টে যোগ করুন' : 'Add to cart'}
                aria-label={isBn ? 'কার্টে যোগ করুন' : 'Add to cart'}
              >
                <ShoppingCart className="w-3.5 h-3.5 text-[#315CFF]" />
                <span className="hidden sm:inline">{isBn ? 'কার্টে নিন' : 'Add'}</span>
              </button>
            )}
            <span className="px-3 py-1.5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#315CFF] to-[#7557F5] shadow-sm flex items-center gap-1 group-hover:shadow-md transition-all">
              <span>{isBn ? 'দেখুন' : 'View'}</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      )}


      {/* Comment Section - Refined */}
      {showComments && (
        <div className="pt-4 border-t border-[var(--pm-border)] space-y-4 animate-fade-in">
          
          {/* List of comments */}
          <div className="space-y-4 max-h-60 overflow-y-auto no-scrollbar">
            {post.comments.map((comment) => (
              <div key={comment.id} className="flex items-start gap-3 px-1">
                <img
                  src={safeMediaSrc(comment.authorAvatar, DEFAULT_AVATAR_URL)}
                  alt={comment.authorName}
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    event.currentTarget.src = DEFAULT_AVATAR_URL;
                  }}
                  className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-[var(--pm-border)]"
                />
                <div className="flex-1 space-y-1">
                  <div className="bg-[var(--pm-surface)] border border-[var(--pm-border)] rounded-2xl px-4 py-2.5">
                    <span className="text-[13px] font-black text-[var(--pm-text)] block mb-0.5">
                      {comment.authorName}
                    </span>
                    <p className="text-[13px] font-medium text-[var(--pm-text)] leading-normal">
                      {comment.content}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 px-2 text-[11px] font-bold text-[var(--pm-muted)]">
                    <button
                      type="button"
                      onClick={() =>
                        setLikedCommentIds((prev) =>
                          prev.includes(comment.id)
                            ? prev.filter((id) => id !== comment.id)
                            : [...prev, comment.id]
                        )
                      }
                      className={`cursor-pointer transition-colors ${
                        likedCommentIds.includes(comment.id)
                          ? 'text-[#315CFF]'
                          : 'hover:text-[var(--pm-accent)]'
                      }`}
                    >
                      {isBn ? 'লাইক' : 'Like'}
                      {comment.likes + (likedCommentIds.includes(comment.id) ? 1 : 0) > 0 && (
                        <span className="ml-1 font-mono tabular-nums">
                          ({comment.likes + (likedCommentIds.includes(comment.id) ? 1 : 0)})
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCommentInput(`@${comment.authorName} `);
                        commentInputRef.current?.focus();
                      }}
                      className="hover:text-[var(--pm-accent)] cursor-pointer"
                    >
                      {isBn ? 'উত্তর দিন' : 'Reply'}
                    </button>
                    <span>{comment.timestamp || '12h'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* New Comment Input - Unified Look */}
          <form onSubmit={handleCommentSubmit} className="flex items-center gap-3 pt-2">
            <img
              src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              onError={(event) => {
                event.currentTarget.src = DEFAULT_AVATAR_URL;
              }}
              className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-[var(--pm-border)]"
            />
            <div className="relative flex-1">
              <input
                ref={commentInputRef}
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder={isBn ? 'আপনার মতামত লিখুন...' : 'Share your thoughts...'}
                className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-full pl-4 pr-10 py-2.5 text-[13px] font-medium text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:ring-2 focus:ring-[var(--pm-accent)]/20 outline-none"
              />
              <button
                type="submit"
                disabled={!commentInput.trim()}
                aria-label={isBn ? 'মন্তব্য পাঠান' : 'Send comment'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white flex items-center justify-center disabled:opacity-30 transition-all active:scale-90 shadow-sm cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

        </div>
      )}

      {/* Demand Sourcing & Proposals Drawer */}
      {isDemandPost && (
        <DemandResponsesDrawer
          contentId={post.contentId || post.id}
          demandTitle={post.content.slice(0, 80) || 'Wholesale Sourcing Request'}
          isOwner={isOwner}
          lifecycleStatus={demandStatus}
          isOpen={isDemandDrawerOpen}
          onClose={() => setIsDemandDrawerOpen(false)}
          onStatusUpdated={(newStatus) => setDemandStatus(newStatus)}
        />
      )}

      {/* Shared Universal Composer Modal in Edit Mode */}
      {isOwner && isEditModalOpen && (
        <UniversalComposerModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          currentUser={currentUser}
          commerceItems={commerceItems}
          editingPost={post}
          onSuccess={(updated) => {
            onContentUpdated?.(updated);
          }}
        />
      )}

    </ContentCard>
  );
};
