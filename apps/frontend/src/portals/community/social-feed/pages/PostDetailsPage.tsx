import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Gavel,
  Gift,
  Globe,
  HelpCircle,
  Heart,
  MessageCircle,
  MessageSquare,
  Send,
  Share2,
  ShoppingBag,
  ShoppingCart,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { CONTENT_TYPE_REGISTRY, formatDisplayHandle, normalizeHandle, parseAndValidateYouTubeUrl } from '@paikarmart/shared';
import type { CommerceItem, ReactionType, SocialPost, User } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { DEFAULT_AVATAR_URL, DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { ROUTE_PATHS } from '@/app/router/routeIds';
import { CardActionBar, CardActionButton, ContentCard, ContentCardMedia } from '@/components/shared/CardPrimitives';
import { ExpiringBadge } from '@/components/shared/ExpiringBadge';
import { ImageLightbox } from '@/components/shared/ImageLightbox';
import { Badge } from '@/components/shared/Badge';
import { ProductEngagementSection } from '@/features/marketplace/components/ProductEngagementSection';
import { DemandResponsesDrawer, YouTubeEmbedPlayer } from '@/features/content-publishing';
import { shareSocialPostApi } from '@/features/social/services/socialFeedApiClient';

export interface PostDetailsPageProps {
  posts: SocialPost[];
  commerceItems: CommerceItem[];
  currentUser: User;
  savedPostIds: string[];
  onReact: (postId: string, reaction: ReactionType) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onAddPostReview: (postId: string, rating: number, comment: string) => void;
  onAddPostQuestion: (postId: string, question: string) => void;
  onAnswerPostQuestion: (postId: string, questionId: string, answer: string) => void;
  onAddPostBid: (
    postId: string,
    payload: { amountBdt?: number; deliveryEta?: string; comment: string }
  ) => void;
  onToggleSave: (postId: string) => void;
  onAddToCart: (item: CommerceItem, qty?: number, isWholesale?: boolean) => void;
  onBuyNow?: (item: CommerceItem, qty?: number, isWholesale?: boolean) => void;
}

type DetailBottomTab = 'comments' | 'qna' | 'reviews' | 'bids';

export const PostDetailsPage: React.FC<PostDetailsPageProps> = ({
  posts,
  commerceItems,
  currentUser,
  savedPostIds,
  onReact,
  onAddComment,
  onAddPostReview,
  onAddPostQuestion,
  onAnswerPostQuestion,
  onAddPostBid,
  onToggleSave,
  onAddToCart,
  onBuyNow,
}) => {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const decodedPostId = postId ? decodeURIComponent(postId) : '';
  const post = useMemo(
    () => posts.find((p) => p.id === decodedPostId || p.contentId === decodedPostId),
    [posts, decodedPostId]
  );

  const linkedProduct = useMemo(() => {
    if (!post?.taggedProduct) return null;
    return commerceItems.find((item) => item.id === post.taggedProduct?.id) || null;
  }, [post, commerceItems]);

  const isDemandOrBid = Boolean(
    post &&
      (post.postType === 'demand' ||
        post.citizenCategory === 'bid' ||
        post.contentCategory === 'demand' ||
        post.contentType === 'service_request' ||
        post.contentType === 'job_post')
  );

  const hasProductContext = Boolean(
    post?.taggedProduct ||
      post?.postType === 'sale' ||
      post?.postType === 'offer_promo'
  );

  const [activeBottomTab, setActiveBottomTab] = useState<DetailBottomTab>(() =>
    isDemandOrBid ? 'bids' : 'comments'
  );
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<'shared' | 'copied' | 'failed' | null>(null);
  const [ctaNotice, setCtaNotice] = useState<string | null>(null);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const [isDemandDrawerOpen, setIsDemandDrawerOpen] = useState(false);
  const [demandStatus, setDemandStatus] = useState<string>(
    post?.lifecycleStatus || (post?.postType === 'demand' ? 'open' : '')
  );

  useEffect(() => {
    setActiveBottomTab(isDemandOrBid ? 'bids' : 'comments');
    setDemandStatus(post?.lifecycleStatus || (post?.postType === 'demand' ? 'open' : ''));
  }, [post?.id, isDemandOrBid, post?.lifecycleStatus, post?.postType]);

  // Comment state
  const [commentInput, setCommentInput] = useState('');
  const [likedCommentIds, setLikedCommentIds] = useState<string[]>([]);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  // Post-level Review state (when no linked catalog product or combined)
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  // Post-level Q&A state
  const [questionText, setQuestionText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Post-level Bid / Quote comment state
  const [bidAmount, setBidAmount] = useState('');
  const [bidEta, setBidEta] = useState('');
  const [bidComment, setBidComment] = useState('');

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4 text-center space-y-4">
        <ContentCard className="p-8 space-y-4">
          <h1 className="text-lg font-extrabold text-[var(--pm-text)]">
            {isBn ? 'পোস্টটি খুঁজে পাওয়া যায়নি' : 'Post not found'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--pm-muted)]">
            {isBn
              ? 'এই পোস্টটি মুছে ফেলা হয়েছে অথবা মেয়াদ শেষ হয়ে গেছে।'
              : 'This post may have been removed or expired.'}
          </p>
          <Link
            to={ROUTE_PATHS.SOCIAL}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-xs font-bold text-white shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isBn ? 'সোশ্যাল ফিডে ফিরুন' : 'Back to Social Feed'}</span>
          </Link>
        </ContentCard>
      </div>
    );
  }

  const isSaved = savedPostIds.includes(post.id);
  const isOwner =
    currentUser.id === post.authorId ||
    (Boolean(currentUser.name) && currentUser.name.toLowerCase() === post.authorName.toLowerCase());
  const totalReactions =
    post.reactionsCount.like +
    post.reactionsCount.love +
    post.reactionsCount.care +
    (post.reactionsCount.haha ?? 0) +
    (post.reactionsCount.clap ?? 0) +
    (post.reactionsCount.wow ?? 0) +
    (post.reactionsCount.sad ?? 0);

  const isYouTubePost = Boolean(
    post.externalPlatform === 'youtube' ||
      post.externalVideoId ||
      post.contentType === 'youtube_review' ||
      (post.externalUrl && parseAndValidateYouTubeUrl(post.externalUrl).valid)
  );
  const resolvedYouTubeVideoId =
    post.externalVideoId ||
    (post.externalUrl ? parseAndValidateYouTubeUrl(post.externalUrl).videoId : undefined);

  const postReviews = post.reviews || [];
  const postQna = post.qna || [];
  const postBids = post.bids || [];
  const avgPostRating =
    postReviews.length > 0
      ? (postReviews.reduce((sum, r) => sum + r.rating, 0) / postReviews.length).toFixed(1)
      : '5.0';

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: post.title || post.authorName,
          text: post.summary || post.content,
          url: shareUrl,
        });
        setShareStatus('shared');
        void shareSocialPostApi(post.id);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        setShareStatus('copied');
        void shareSocialPostApi(post.id);
      }
    } catch {
      setShareStatus('failed');
    }
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    onAddComment(post.id, commentInput.trim());
    setCommentInput('');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    onAddPostReview(post.id, reviewRating, reviewText.trim());
    setReviewText('');
    setReviewRating(5);
  };

  const handleQuestionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim()) return;
    onAddPostQuestion(post.id, questionText.trim());
    setQuestionText('');
  };

  const handleBidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bidComment.trim()) return;
    const numericPrice = bidAmount.trim() ? Number(bidAmount) : undefined;
    onAddPostBid(post.id, {
      amountBdt: numericPrice && Number.isFinite(numericPrice) ? numericPrice : undefined,
      deliveryEta: bidEta.trim() || undefined,
      comment: bidComment.trim(),
    });
    setBidAmount('');
    setBidEta('');
    setBidComment('');
  };

  const visibleTabs: { id: DetailBottomTab; label: string; count?: number }[] = [
    { id: 'comments', label: isBn ? 'মন্তব্য' : 'Comments', count: post.comments.length },
    {
      id: 'qna',
      label: isBn ? 'ক্রেতা Q&A' : 'Buyer Q&A',
      count: postQna.length,
    },
    {
      id: 'reviews',
      label: isBn ? 'রিভিউ ও রেটিং' : 'Reviews & Ratings',
      count: postReviews.length,
    },
    ...(isDemandOrBid
      ? [
          {
            id: 'bids' as const,
            label: isBn ? 'বিড ও কোটেশন' : 'Bids & Quotes',
            count: postBids.length,
          },
        ]
      : []),
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-24 animate-fadeIn">
      {/* Top Full-Page Reader Header */}
      <header className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 sm:px-5 py-3 shadow-xs">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] px-3.5 text-xs font-bold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
        </button>

        <div className="min-w-0 text-center">
          <p className="text-xs sm:text-sm font-extrabold text-[var(--pm-text)] truncate">
            {isBn ? 'পোস্টের সম্পূর্ণ বিবরণ' : 'Post Details'}
          </p>
          <p className="text-[11px] text-[var(--pm-muted)] truncate">
            {post.postType === 'demand'
              ? isBn ? 'ক্রেতার চাহিদা / RFQ' : 'Demand Request'
              : post.postType === 'sale'
              ? isBn ? 'বিক্রয় ও মার্কেটপ্লেস পোস্ট' : 'Marketplace Listing'
              : post.postType === 'offer_promo'
              ? isBn ? 'অফার ও ক্যাম্পেইন' : 'Promotional Offer'
              : isBn ? 'কমিউনিটি পোস্ট' : 'Community Post'}
          </p>
        </div>

        <Link
          to={ROUTE_PATHS.SOCIAL}
          className="inline-flex min-h-10 items-center rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] px-3.5 text-xs font-bold text-[var(--pm-accent)] hover:bg-[var(--pm-accent-soft)] transition-colors"
        >
          {isBn ? 'ফিড' : 'Feed'}
        </Link>
      </header>

      {/* Main Detailed Post Card */}
      <ContentCard className="p-4 sm:p-6 space-y-4">
        {/* Author Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(`/u/${normalizeHandle(post.authorHandle || post.authorName)}`)}
              className="relative cursor-pointer shrink-0"
            >
              <img
                src={safeMediaSrc(post.authorAvatar, DEFAULT_AVATAR_URL)}
                alt={post.authorName}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_AVATAR_URL;
                }}
                className="w-12 h-12 rounded-full object-cover ring-2 ring-[var(--pm-border)]"
              />
              {post.authorVerified && (
                <span className="absolute -right-0.5 -bottom-0.5 bg-[var(--pm-card)] rounded-full p-0.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--pm-accent)] fill-[var(--pm-accent-soft)]" />
                </span>
              )}
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => navigate(`/u/${normalizeHandle(post.authorHandle || post.authorName)}`)}
                  className="text-base font-black text-[var(--pm-text)] hover:text-[var(--pm-accent)] hover:underline cursor-pointer text-left"
                >
                  {post.authorName}
                </button>
                <span className="text-xs font-mono text-[var(--pm-muted)]">
                  {formatDisplayHandle(post.authorHandle || post.authorName)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[var(--pm-muted)] mt-0.5">
                <span>{post.timestamp}</span>
                <span aria-hidden="true">·</span>
                <Globe className="w-3.5 h-3.5" />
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
            {post.postType === 'demand' && (
              <Badge tone="warning" size="md" className="font-black uppercase tracking-wider">
                {isBn ? 'চাহিদা' : 'Demand'}
              </Badge>
            )}
            {post.postType === 'sale' && (
              <Badge tone="success" size="md" className="font-black uppercase tracking-wider">
                {isBn ? 'বিক্রি' : 'Sale'}
              </Badge>
            )}
            {post.postType === 'offer_promo' && (
              <Badge tone="accent" size="md" className="font-black uppercase tracking-wider">
                {isBn ? 'অফার' : 'Offer'}
              </Badge>
            )}
            {post.contentType && post.contentType !== 'text_post' && (
              <span className="text-[11px] font-semibold text-[var(--pm-muted)]">
                {isBn
                  ? CONTENT_TYPE_REGISTRY[post.contentType]?.labelBn
                  : CONTENT_TYPE_REGISTRY[post.contentType]?.labelEn || post.contentType}
              </span>
            )}
          </div>
        </div>

        {/* Structured Heading + Short Summary + Full Details */}
        <div className="space-y-3 pt-1">
          {post.title && (
            <h1 className="text-lg sm:text-2xl font-black text-[var(--pm-text)] leading-snug text-balance">
              {post.title}
            </h1>
          )}

          {post.summary && (
            <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] px-4 py-3">
              <p className="text-xs font-bold text-[var(--pm-muted)] mb-1">
                {isBn ? 'সংক্ষিপ্ত বিবরণ' : 'Quick Overview'}
              </p>
              <p className="text-sm font-semibold text-[var(--pm-text)] leading-relaxed whitespace-pre-line">
                {post.summary}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            {(post.title || post.summary) && (
              <p className="text-xs font-bold text-[var(--pm-muted)]">
                {isBn ? 'সম্পূর্ণ বিস্তারিত' : 'Full Details'}
              </p>
            )}
            <p className="text-[15px] sm:text-base leading-relaxed text-[var(--pm-text)] whitespace-pre-line">
              {post.content}
            </p>
          </div>
        </div>

        {/* Media (YouTube / Video / Image) */}
        {isYouTubePost && (
          <div className="rounded-2xl overflow-hidden border border-[var(--pm-border)]">
            <YouTubeEmbedPlayer
              contentId={post.contentId || post.id}
              videoId={resolvedYouTubeVideoId}
              url={post.externalUrl}
              title={post.externalMetadata?.title || post.title || post.content}
              authorName={post.externalMetadata?.authorName}
              thumbnailUrl={post.externalMetadata?.thumbnailUrl || post.mediaUrl}
              verifiedPurchase={Boolean(post.verifiedPurchase)}
              taggedProductId={post.taggedProduct?.id}
              taggedProductName={post.taggedProduct?.title}
              onSelectProduct={(prodId) => navigate(`/hub/marketplace/product/${prodId}`)}
            />
          </div>
        )}

        {!isYouTubePost && post.mediaUrl?.trim() && (
          /\.(mp4|webm|mov)(\?|$)|^data:video\/|^blob:/i.test(post.mediaUrl.trim()) ? (
            <ContentCardMedia className="rounded-2xl border border-[var(--pm-border)] bg-black">
              <video
                src={post.mediaUrl.trim()}
                controls
                playsInline
                className="w-full max-h-[540px] object-contain"
              />
            </ContentCardMedia>
          ) : (
            <>
              <ContentCardMedia
                onClick={() => setLightboxOpen(true)}
                className="rounded-2xl border border-[var(--pm-border)] cursor-zoom-in"
              >
                <img
                  src={safeMediaSrc(post.mediaUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                  alt={post.title || post.authorName}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                  }}
                  className="w-full max-h-[540px] object-cover"
                />
              </ContentCardMedia>
              <ImageLightbox
                isOpen={lightboxOpen}
                imageUrl={safeMediaSrc(post.mediaUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                caption={post.title || post.content}
                onClose={() => setLightboxOpen(false)}
              />
            </>
          )
        )}

        {/* Promo Banner if present */}
        {post.structuredPayload && Boolean(post.structuredPayload.promoCode) && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <span className="font-mono text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-indigo-200">
                  {String(post.structuredPayload.promoCode)}
                </span>
                <p className="mt-0.5 text-[11px] text-indigo-700 dark:text-indigo-300">
                  {post.structuredPayload.minOrderAmount
                    ? `Min. order ৳${Number(post.structuredPayload.minOrderAmount).toLocaleString()} · Valid on checkout`
                    : 'Valid on PaikarMart checkout'}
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
              className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              {copiedPromo ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedPromo ? (isBn ? 'কপি হয়েছে' : 'Copied!') : (isBn ? 'কপি কোড' : 'Copy Code')}</span>
            </button>
          </div>
        )}

        {/* Linked Tagged Product Card with Direct Purchase / Cart Actions */}
        {post.taggedProduct && (
          <div className="rounded-2xl p-4 bg-[var(--pm-surface)] border border-[var(--pm-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div
              onClick={() => navigate(`/hub/marketplace/product/${post.taggedProduct!.id}`)}
              className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer group"
            >
              <img
                src={safeMediaSrc(post.taggedProduct.image, DEFAULT_PRODUCT_IMAGE_URL)}
                alt={post.taggedProduct.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                }}
                className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-[var(--pm-border)]"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[var(--pm-accent)]">
                  {post.taggedProduct.category} · {post.taggedProduct.storeName}
                </p>
                <h2 className="text-sm sm:text-base font-extrabold text-[var(--pm-text)] group-hover:text-[var(--pm-accent)] truncate">
                  {post.taggedProduct.title}
                </h2>
                <p className="text-sm font-mono font-black text-[var(--pm-text)] tabular-nums mt-0.5">
                  ৳{post.taggedProduct.price.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {linkedProduct && (
                <>
                  <button
                    type="button"
                    onClick={() => onAddToCart(linkedProduct, 1, linkedProduct.type === 'wholesale')}
                    className="min-h-10 px-3.5 rounded-full border border-[var(--pm-border)] bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)] text-xs font-bold text-[var(--pm-text)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5 text-[#315CFF]" />
                    <span>{isBn ? 'কার্টে নিন' : 'Add to Cart'}</span>
                  </button>
                  {onBuyNow && (
                    <button
                      type="button"
                      onClick={() => onBuyNow(linkedProduct, 1, linkedProduct.type === 'wholesale')}
                      className="min-h-10 px-4 rounded-full bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{isBn ? 'অর্ডার করুন' : 'Buy Now'}</span>
                    </button>
                  )}
                </>
              )}
              <Link
                to={`/hub/marketplace/product/${post.taggedProduct.id}`}
                className="min-h-10 px-4 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <span>{isBn ? 'পণ্য দেখুন' : 'Product Page'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Demand RFQ Info Box */}
        {isDemandOrBid && (
          <div className="rounded-2xl border border-orange-200/80 bg-orange-50/40 dark:bg-orange-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-orange-600 shrink-0" />
              <div>
                <p className="text-xs font-bold text-orange-950 dark:text-orange-200">
                  {isBn ? 'ক্রেতার চাহিদা ও বিড প্যানেল' : 'Buyer Demand & Supplier Proposals'}
                </p>
                <p className="text-[11px] text-orange-800 dark:text-orange-300">
                  {post.structuredPayload?.targetBudget
                    ? `${isBn ? 'বাজেট:' : 'Budget:'} ৳${Number(post.structuredPayload.targetBudget).toLocaleString()} · `
                    : ''}
                  {post.structuredPayload?.requiredQuantity
                    ? `${isBn ? 'পরিমাণ:' : 'Qty:'} ${Number(post.structuredPayload.requiredQuantity)} ${String(post.structuredPayload.unit || 'units')}`
                    : isBn
                    ? 'নিচে সরাসরি বিড বা কোটেশন কমেন্ট করুন'
                    : 'Submit your bid or quote below'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDemandDrawerOpen(true)}
              className="min-h-10 px-4 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
            >
              {isOwner
                ? isBn ? 'কোটেশন ম্যানেজ করুন' : 'Manage Quotes'
                : isBn ? 'অফিসিয়াল কোটেশন দিন' : 'Official Quote Drawer'}
            </button>
          </div>
        )}

        {/* Unified Iconic Action Bar */}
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
            label={isBn ? 'পছন্দ' : 'Like'}
            active={Boolean(post.userReaction)}
            activeTone={post.userReaction === 'love' ? 'danger' : 'accent'}
            count={totalReactions}
            onMouseEnter={() => setShowReactionPicker(true)}
            onClick={() => onReact(post.id, post.userReaction === 'like' ? 'love' : 'like')}
          />

          <CardActionButton
            icon={MessageCircle}
            label={isBn ? 'মন্তব্য' : 'Comments'}
            active={activeBottomTab === 'comments'}
            count={post.comments.length}
            onClick={() => {
              setActiveBottomTab('comments');
              commentInputRef.current?.focus();
            }}
          />

          <CardActionButton
            icon={Bookmark}
            label={isSaved ? (isBn ? 'সেভ সরান' : 'Unsave') : (isBn ? 'সেভ করুন' : 'Save')}
            active={isSaved}
            onClick={() => onToggleSave(post.id)}
          />

          <CardActionButton
            icon={Share2}
            label={shareStatus === 'copied' ? (isBn ? 'লিংক কপি হয়েছে' : 'Copied') : (isBn ? 'শেয়ার করুন' : 'Share')}
            count={post.sharesCount}
            onClick={handleShare}
          />

          {isDemandOrBid && (
            <CardActionButton
              icon={Briefcase}
              label={isBn ? 'প্রস্তাব / বিড পাঠান' : 'Send Proposal'}
              active={activeBottomTab === 'bids'}
              onClick={() => setActiveBottomTab('bids')}
            />
          )}

          {post.postType === 'sale' && !isDemandOrBid && (
            <CardActionButton
              icon={MessageSquare}
              label={isBn ? 'বিক্রেতাকে বার্তা দিন' : 'Contact Seller'}
              onClick={() => {
                setCtaNotice(isBn ? 'বিক্রেতাকে বার্তা পাঠানো হয়েছে!' : 'Message sent to seller!');
                setTimeout(() => setCtaNotice(null), 2500);
              }}
            />
          )}
        </CardActionBar>

        {ctaNotice && (
          <p role="status" className="text-center text-xs font-bold text-[var(--pm-success)]">
            {ctaNotice}
          </p>
        )}
      </ContentCard>

      {/* Bottom Interactive Engagement Hub: Comments, Buyer Q&A, Reviews & Ratings, Bids */}
      <ContentCard className="p-4 sm:p-6 space-y-5">
        <div
          role="tablist"
          aria-label={isBn ? 'পোস্ট এনগেজমেন্ট ট্যাব' : 'Post engagement tabs'}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)]"
        >
          {visibleTabs.map((tab) => {
            const active = activeBottomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveBottomTab(tab.id)}
                className={`min-h-10 flex-1 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[var(--pm-card)] text-[var(--pm-text)] shadow-sm border border-[var(--pm-border)]'
                    : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="font-mono text-[11px] tabular-nums opacity-75">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: COMMENTS */}
        {activeBottomTab === 'comments' && (
          <div className="space-y-4">
            <form onSubmit={handleCommentSubmit} className="flex items-center gap-3">
              <img
                src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_AVATAR_URL;
                }}
                className="w-9 h-9 rounded-full object-cover shrink-0 border border-[var(--pm-border)]"
              />
              <div className="relative flex-1">
                <input
                  ref={commentInputRef}
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={isBn ? 'আপনার মতামত বা মন্তব্য লিখুন...' : 'Write a comment...'}
                  className="w-full rounded-full border border-[var(--pm-border)] bg-[var(--pm-input)] pl-4 pr-11 py-2.5 text-xs sm:text-sm text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!commentInput.trim()}
                  aria-label={isBn ? 'মন্তব্য পাঠান' : 'Send comment'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {post.comments.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--pm-muted)]">
                {isBn ? 'এখনও কোনো মন্তব্য নেই। প্রথম মন্তব্যটি করুন!' : 'No comments yet. Start the discussion!'}
              </p>
            ) : (
              <div className="space-y-3">
                {post.comments.map((comment) => (
                  <div key={comment.id} className="flex items-start gap-3">
                    <img
                      src={safeMediaSrc(comment.authorAvatar, DEFAULT_AVATAR_URL)}
                      alt={comment.authorName}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_AVATAR_URL;
                      }}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-[var(--pm-border)]"
                    />
                    <div className="flex-1 space-y-1">
                      <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] px-4 py-2.5">
                        <span className="text-xs font-extrabold text-[var(--pm-text)] block mb-0.5">
                          {comment.authorName}
                        </span>
                        <p className="text-xs sm:text-sm text-[var(--pm-text)] leading-relaxed">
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
                          className={`cursor-pointer ${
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
                        <span>{comment.timestamp || 'Just now'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: BUYER Q&A */}
        {activeBottomTab === 'qna' && (
          <div className="space-y-5">
            {linkedProduct ? (
              <ProductEngagementSection
                productId={linkedProduct.id}
                currentUser={currentUser}
                isBn={isBn}
                defaultSubTab="qna"
                fallbackRating={linkedProduct.rating}
                fallbackReviewsCount={linkedProduct.reviewsCount}
              />
            ) : (
              <div className="space-y-4">
                <form onSubmit={handleQuestionSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    placeholder={
                      hasProductContext
                        ? isBn
                          ? 'পণ্য, দাম, স্টক বা ডেলিভারি নিয়ে প্রশ্ন করুন...'
                          : 'Ask a buyer question about price, stock, or specs...'
                        : isBn
                        ? 'এই পোস্ট বা সেবা সম্পর্কে প্রশ্ন লিখুন...'
                        : 'Ask a question about this post...'
                    }
                    className="flex-1 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] px-3.5 py-2.5 text-xs sm:text-sm text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!questionText.trim()}
                    className="min-h-10 px-4 rounded-xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isBn ? 'জিজ্ঞাসা করুন' : 'Ask'}</span>
                  </button>
                </form>

                {postQna.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--pm-muted)] flex flex-col items-center gap-1.5">
                    <HelpCircle className="w-5 h-5 text-[var(--pm-muted)]" />
                    <span>
                      {isBn
                        ? 'এখনও কোনো প্রশ্নোত্তর (Q&A) নেই। প্রথম প্রশ্নটি করুন!'
                        : 'No buyer Q&As yet. Ask the first question!'}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {postQna.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs sm:text-sm font-bold text-[var(--pm-text)] flex items-start gap-2">
                            <MessageSquare className="w-4 h-4 text-[var(--pm-accent)] shrink-0 mt-0.5" />
                            <span>{item.question}</span>
                          </p>
                          <span className="text-[11px] text-[var(--pm-muted)] shrink-0">
                            {item.authorName}
                          </span>
                        </div>
                        {item.answer ? (
                          <div className="pl-6 text-xs sm:text-sm text-[var(--pm-text)]">
                            <span className="font-bold text-[var(--pm-success)]">
                              {item.answeredBy || post.authorName}:{' '}
                            </span>
                            <span className="text-[var(--pm-muted)]">{item.answer}</span>
                          </div>
                        ) : (
                          <div className="pl-6 space-y-2">
                            <p className="text-[11px] text-[var(--pm-muted)]">
                              {isBn ? 'উত্তরের অপেক্ষায়...' : 'Awaiting reply'}
                            </p>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={replyDrafts[item.id] || ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                                placeholder={isBn ? 'উত্তর লিখুন...' : 'Write an answer...'}
                                className="flex-1 rounded-lg border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-1.5 text-xs text-[var(--pm-text)] focus:border-[var(--pm-accent)] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const draft = (replyDrafts[item.id] || '').trim();
                                  if (!draft) return;
                                  onAnswerPostQuestion(post.id, item.id, draft);
                                  setReplyDrafts((prev) => ({ ...prev, [item.id]: '' }));
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[var(--pm-accent)] text-white text-xs font-bold cursor-pointer"
                              >
                                {isBn ? 'উত্তর দিন' : 'Answer'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: REVIEWS & RATINGS */}
        {activeBottomTab === 'reviews' && (
          <div className="space-y-5">
            {linkedProduct ? (
              <ProductEngagementSection
                productId={linkedProduct.id}
                currentUser={currentUser}
                isBn={isBn}
                defaultSubTab="reviews"
                fallbackRating={linkedProduct.rating}
                fallbackReviewsCount={linkedProduct.reviewsCount}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4">
                  <div className="flex items-center gap-2.5">
                    <Star className="w-6 h-6 fill-amber-500 text-amber-500" />
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-mono font-black text-[var(--pm-text)] tabular-nums">
                          {avgPostRating}
                        </span>
                        <span className="text-xs font-mono text-[var(--pm-muted)]">/ 5.0</span>
                      </div>
                      <p className="text-xs text-[var(--pm-muted)]">
                        {postReviews.length} {isBn ? 'টি ক্রেতা রিভিউ' : 'reviews'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Review & Rating Composer */}
                <form
                  onSubmit={handleReviewSubmit}
                  className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--pm-text)]">
                      {isBn ? 'আপনার রেটিং দিন:' : 'Select Your Rating:'}
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              star <= reviewRating
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-[var(--pm-border-strong)]'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder={
                      isBn
                        ? 'মান, অভিজ্ঞতা বা পণ্য সম্পর্কে আপনার বাস্তব রিভিউ লিখুন...'
                        : 'Share your honest review and rating...'
                    }
                    className="w-full resize-none rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3 text-xs sm:text-sm text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!reviewText.trim()}
                    className="min-h-10 px-5 rounded-full bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                  >
                    {isBn ? 'রিভিউ ও রেটিং পোস্ট করুন' : 'Post Review & Rating'}
                  </button>
                </form>

                {postReviews.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[var(--pm-muted)]">
                    {isBn ? 'এখনও কোনো রিভিউ দেওয়া হয়নি।' : 'No reviews submitted yet.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {postReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={safeMediaSrc(rev.authorAvatar, DEFAULT_AVATAR_URL)}
                              alt={rev.authorName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-[var(--pm-border)]"
                            />
                            <div>
                              <span className="text-xs font-bold text-[var(--pm-text)] block">
                                {rev.authorName}
                              </span>
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    className={`w-3 h-3 ${
                                      s <= rev.rating
                                        ? 'fill-amber-500 text-amber-500'
                                        : 'text-[var(--pm-border-strong)]'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono text-[var(--pm-muted)]">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[var(--pm-text)] leading-relaxed">
                          {rev.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: BIDS / PROPOSALS / BIT COMMENTS */}
        {activeBottomTab === 'bids' && isDemandOrBid && (
          <div className="space-y-4">
            <form
              onSubmit={handleBidSubmit}
              className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-[var(--pm-text)] flex items-center gap-1.5">
                  <Gavel className="w-4 h-4 text-orange-500" />
                  <span>{isBn ? 'আপনার বিড / অফার প্রস্তাব দিন' : 'Submit a Bid / Quote Comment'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsDemandDrawerOpen(true)}
                  className="text-[11px] font-bold text-[var(--pm-accent)] hover:underline cursor-pointer"
                >
                  {isBn ? 'অফিসিয়াল ড্রয়ার খুলুন' : 'Open Quote Drawer'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min={0}
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  placeholder={isBn ? 'বিড মূল্য (৳ BDT)' : 'Bid / Offer Price (৳ BDT)'}
                  className="rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-2 text-xs text-[var(--pm-text)] font-mono placeholder:font-sans placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:outline-none"
                />
                <input
                  type="text"
                  value={bidEta}
                  onChange={(e) => setBidEta(e.target.value)}
                  placeholder={isBn ? 'ডেলিভারি সময় (যেমন: ২ দিন)' : 'Delivery ETA (e.g., 2 days)'}
                  className="rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-2 text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:outline-none"
                />
              </div>

              <textarea
                rows={2}
                value={bidComment}
                onChange={(e) => setBidComment(e.target.value)}
                placeholder={
                  isBn
                    ? 'আপনার বিডের শর্তাবলি, পণ্যের মান বা ডেলিভারি বিবরণ লিখুন...'
                    : 'Write your bid comment, supply terms, or availability...'
                }
                className="w-full resize-none rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3 text-xs sm:text-sm text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)] focus:outline-none"
              />

              <button
                type="submit"
                disabled={!bidComment.trim()}
                className="min-h-10 px-5 rounded-full bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                {isBn ? 'বিড কমেন্ট পোস্ট করুন' : 'Post Bid Comment'}
              </button>
            </form>

            {postBids.length === 0 ? (
              <p className="py-5 text-center text-xs text-[var(--pm-muted)]">
                {isBn ? 'এখনও কোনো বিড কমেন্ট জমা পড়েনি।' : 'No bid comments yet.'}
              </p>
            ) : (
              <div className="space-y-3">
                {postBids.map((bid) => (
                  <div
                    key={bid.id}
                    className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={safeMediaSrc(bid.bidderAvatar, DEFAULT_AVATAR_URL)}
                          alt={bid.bidderName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-[var(--pm-border)]"
                        />
                        <div>
                          <span className="text-xs font-bold text-[var(--pm-text)] block">
                            {bid.bidderName}
                          </span>
                          <span className="text-[11px] text-[var(--pm-muted)]">
                            {new Date(bid.createdAt).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        {typeof bid.amountBdt === 'number' && (
                          <span className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums block">
                            ৳{bid.amountBdt.toLocaleString()}
                          </span>
                        )}
                        {bid.deliveryEta && (
                          <span className="text-[11px] text-[var(--pm-muted)]">
                            {bid.deliveryEta}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--pm-text)] leading-relaxed">
                      {bid.comment}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </ContentCard>

      {isDemandOrBid && (
        <DemandResponsesDrawer
          contentId={post.contentId || post.id}
          demandTitle={post.title || post.content.slice(0, 80) || 'Wholesale Sourcing Request'}
          isOwner={isOwner}
          lifecycleStatus={demandStatus}
          isOpen={isDemandDrawerOpen}
          onClose={() => setIsDemandDrawerOpen(false)}
          onStatusUpdated={(newStatus) => setDemandStatus(newStatus)}
        />
      )}
    </div>
  );
};
