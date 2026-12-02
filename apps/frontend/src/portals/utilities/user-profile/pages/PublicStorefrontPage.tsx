import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  formatDisplayHandle,
  normalizeHandle,
  type PublicProfileProjection,
} from '@paikarmart/shared';
import {
  Search,
  MessageCircle,
  ArrowLeft,
  Share2,
  Check,
  Wrench,
  Package,
  MessageSquare,
  SlidersHorizontal,
  Image as ImageIcon,
  MapPin,
  MoreVertical,
  ShieldCheck,
  Store,
  ShoppingBag,
  Star,
  User as UserIcon,
  X,
  Plus,
  Layers,
} from 'lucide-react';
import { CommerceItem, ReactionType, ServiceBooking, SocialPost, User } from '@/types';
import { DEFAULT_AVATAR_URL, DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { vendorApiClient } from '@/features/vendors';
import { FeedPostCard, useFollowedShortcuts, type ShortcutEntityKind } from '@/features/social';
import { ServiceCard, ServiceBookingModal } from '@/features/services';

interface PublicStorefrontPageProps {
  commerceItems: CommerceItem[];
  posts: SocialPost[];
  savedPostIds: string[];
  currentUser: User;
  onAddToCart: (item: CommerceItem, qty: number, isWholesale: boolean) => void;
  onBookService?: (booking: Omit<ServiceBooking, 'id' | 'status'>) => void;
  onReact: (postId: string, reaction: ReactionType) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onToggleSavedPost: (postId: string) => void;
  onDeductBalance?: (amount: number) => boolean;
}

type ProfileSectionTab = 'products' | 'category' | 'reviews' | 'posts' | 'services';
type SortOrder = 'default' | 'price-asc' | 'price-desc';

export const PublicStorefrontPage: React.FC<PublicStorefrontPageProps> = ({
  commerceItems,
  posts,
  savedPostIds,
  currentUser,
  onAddToCart,
  onBookService,
  onReact,
  onAddComment,
  onToggleSavedPost,
  onDeductBalance,
}) => {
  const { handle, storeId } = useParams<{ handle?: string; storeId?: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const rawParam = handle || storeId || currentUser.handle || currentUser.name;
  const targetSlug = normalizeHandle(rawParam);

  const [publicProfile, setPublicProfile] = useState<PublicProfileProjection | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>('products');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'retail' | 'wholesale'>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('default');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<CommerceItem | null>(null);
  const { isFollowed, toggleFollow } = useFollowedShortcuts();
  const [showPostsPhotosOnly, setShowPostsPhotosOnly] = useState(false);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPublicProfile(null);
    setSearchQuery('');
    setSelectedCategory('all');
    setModeFilter('all');
    setSortOrder('default');
    setIsFilterPanelOpen(false);
    setIsHeaderMenuOpen(false);
    setShowPostsPhotosOnly(false);

    void vendorApiClient
      .fetchPublicProfileByHandle(rawParam)
      .then((res) => {
        if (active) setPublicProfile(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [rawParam]);

  useEffect(() => {
    if (!isHeaderMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(event.target as Node)) {
        setIsHeaderMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsHeaderMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isHeaderMenuOpen]);

  const matchingPosts = useMemo(() => {
    return posts.filter((p) => {
      const authorSlug = normalizeHandle(p.authorHandle || p.authorName);
      const taggedSlug = p.taggedProduct
        ? normalizeHandle(p.taggedProduct.storeHandle || p.taggedProduct.storeName)
        : '';
      return (
        authorSlug === targetSlug ||
        p.authorId === rawParam ||
        (publicProfile?.storeId && p.authorId === publicProfile.storeId) ||
        taggedSlug === targetSlug
      );
    });
  }, [posts, targetSlug, rawParam, publicProfile]);

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return matchingPosts.filter((post) => {
      if (showPostsPhotosOnly && !post.mediaUrl?.trim()) return false;
      if (!query) return true;
      return `${post.content} ${post.authorName}`.toLowerCase().includes(query);
    });
  }, [matchingPosts, searchQuery, showPostsPhotosOnly]);

  const allStoreProducts = useMemo(() => {
    return commerceItems.filter((item) => {
      if (item.type === 'service' || item.type === 'rides') return false;
      const storeSlug = normalizeHandle(item.storeHandle || item.storeName);
      return (
        item.storeId === rawParam ||
        storeSlug === targetSlug ||
        (publicProfile?.storeId && item.storeId === publicProfile.storeId) ||
        (publicProfile && normalizeHandle(publicProfile.displayName) === storeSlug)
      );
    });
  }, [commerceItems, rawParam, targetSlug, publicProfile]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = allStoreProducts.filter((item) => {
      if (modeFilter !== 'all' && (item.tradeMode || item.type) !== modeFilter) return false;
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (query) {
        return (
          item.title.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query)
        );
      }
      return true;
    });

    if (sortOrder === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [allStoreProducts, modeFilter, selectedCategory, searchQuery, sortOrder]);

  const matchingServices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return commerceItems.filter((item) => {
      if (item.type !== 'service') return false;
      const storeSlug = normalizeHandle(item.storeHandle || item.storeName);
      const belongsToHandle =
        item.storeId === rawParam ||
        storeSlug === targetSlug ||
        (publicProfile?.storeId && item.storeId === publicProfile.storeId);
      if (!belongsToHandle) return false;
      if (query) {
        return (
          item.title.toLowerCase().includes(query) ||
          item.category.toLowerCase().includes(query)
        );
      }
      return true;
    });
  }, [commerceItems, rawParam, targetSlug, publicProfile, searchQuery]);

  const storeCategories = useMemo(() => {
    const map = new Map<string, { name: string; count: number; previewImage?: string }>();
    allStoreProducts.forEach((item) => {
      const catName = item.category?.trim() || (isBn ? 'অন্যান্য' : 'General');
      const existing = map.get(catName);
      if (existing) {
        existing.count += 1;
        if (!existing.previewImage && item.imageUrl) {
          existing.previewImage = item.imageUrl;
        }
      } else {
        map.set(catName, {
          name: catName,
          count: 1,
          previewImage: item.imageUrl,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [allStoreProducts, isBn]);

  const isOwner = useMemo(() => {
    const userSlug = normalizeHandle(currentUser.handle || currentUser.name);
    const vendorSlug = currentUser.vendorProfile
      ? normalizeHandle(currentUser.vendorProfile.handle || currentUser.vendorProfile.storeName)
      : '';
    return (
      userSlug === targetSlug ||
      (vendorSlug && vendorSlug === targetSlug) ||
      currentUser.id === rawParam ||
      Boolean(currentUser.vendorProfile?.id && currentUser.vendorProfile.id === rawParam) ||
      Boolean(currentUser.vendorProfile?.id && publicProfile?.storeId === currentUser.vendorProfile.id)
    );
  }, [currentUser, targetSlug, rawParam, publicProfile]);

  const isMerchantProfile =
    Boolean(publicProfile) ||
    allStoreProducts.length > 0 ||
    matchingServices.length > 0 ||
    (isOwner && currentUser.isVendor);

  useEffect(() => {
    if (!loading && !isMerchantProfile && allStoreProducts.length === 0 && matchingPosts.length > 0) {
      setActiveTab('posts');
    } else if (!loading && isMerchantProfile) {
      setActiveTab('products');
    }
  }, [loading, isMerchantProfile, allStoreProducts.length, matchingPosts.length]);

  const resolvedDisplayName =
    publicProfile?.displayName ||
    (isOwner ? currentUser.vendorProfile?.storeName || currentUser.name : undefined) ||
    allStoreProducts[0]?.storeName ||
    matchingServices[0]?.storeName ||
    matchingPosts[0]?.authorName ||
    rawParam.replace(/^@/, '').replace(/_/g, ' ');

  const resolvedHandle = formatDisplayHandle(publicProfile?.handle || targetSlug);

  const resolvedAvatar =
    publicProfile?.avatar ||
    matchingPosts[0]?.authorAvatar ||
    (isOwner ? currentUser.avatar : undefined);

  const resolvedLocation =
    publicProfile?.location ||
    (isOwner ? currentUser.vendorProfile?.location || currentUser.location : undefined);

  const isVerifiedMerchant = Boolean(
    publicProfile?.verified ||
      (isOwner && currentUser.vendorProfile?.verified) ||
      (isOwner && currentUser.personalVerification?.status === 'verified')
  );

  const resolvedBio =
    (isOwner ? currentUser.bio : undefined) ||
    (publicProfile?.category
      ? isBn
        ? `${publicProfile.category} স্টোর`
        : `${publicProfile.category} storefront`
      : undefined);

  const resolvedFollowId = publicProfile?.storeId || storeId || targetSlug;
  const resolvedFollowKind: ShortcutEntityKind =
    matchingServices.length > 0 && allStoreProducts.length === 0
      ? 'service'
      : isMerchantProfile
        ? 'shop'
        : 'creator';
  const resolvedFollowRoute = storeId
    ? `/store/${encodeURIComponent(storeId)}`
    : `/u/${encodeURIComponent(targetSlug)}`;
  const isFollowing = isFollowed([
    resolvedFollowId,
    rawParam,
    targetSlug,
    resolvedHandle,
    resolvedFollowRoute,
  ]);

  const handleToggleFollow = () => {
    toggleFollow(
      {
        id: resolvedFollowId,
        name: resolvedDisplayName,
        handle: resolvedHandle,
        logoUrl: resolvedAvatar || allStoreProducts[0]?.imageUrl || matchingServices[0]?.imageUrl,
        kind: resolvedFollowKind,
        route: resolvedFollowRoute,
        categoryLabel: publicProfile?.category || allStoreProducts[0]?.category || matchingServices[0]?.category,
      },
      [rawParam, targetSlug, resolvedHandle, resolvedFollowRoute]
    );
  };

  const handleCopyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
    setIsHeaderMenuOpen(false);
  };

  const handleQuickAdd = (item: CommerceItem) => {
    onAddToCart(item, 1, (item.tradeMode || item.type) === 'wholesale');
    setAddedProductId(item.id);
    window.setTimeout(() => {
      setAddedProductId((prev) => (prev === item.id ? null : prev));
    }, 1200);
  };

  const visibleTabs: { id: ProfileSectionTab; label: string }[] = [
    { id: 'products', label: isBn ? `পণ্য (${allStoreProducts.length})` : `Product (${allStoreProducts.length})` },
    { id: 'category', label: isBn ? 'ক্যাটাগরি' : 'Category' },
    { id: 'reviews', label: isBn ? 'রিভিউ' : 'Reviews' },
    { id: 'posts', label: isBn ? `পোস্ট (${matchingPosts.length})` : `Posts (${matchingPosts.length})` },
    ...(matchingServices.length > 0 || isMerchantProfile
      ? [{ id: 'services' as const, label: isBn ? `সার্ভিস (${matchingServices.length})` : `Services (${matchingServices.length})` }]
      : []),
  ];

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    modeFilter !== 'all' ||
    selectedCategory !== 'all' ||
    sortOrder !== 'default';

  const resetProductFilters = () => {
    setSearchQuery('');
    setModeFilter('all');
    setSelectedCategory('all');
    setSortOrder('default');
  };

  return (
    <div className="w-full space-y-5 pb-24">
      {/* Main Storefront / Profile Hero Card */}
      <section className="rounded-[26px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-6 shadow-sm space-y-5">
        {/* Top App Bar matching reference screenshot: [←] Title [⋮] */}
        <header className="flex items-center justify-between gap-2 pb-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label={isBn ? 'আগের পৃষ্ঠায় ফিরুন' : 'Go back'}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-all pm-touch active:scale-95 shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <h1 className="text-base sm:text-lg font-bold text-[var(--pm-text)] tracking-tight truncate">
            {isMerchantProfile
              ? isBn
                ? 'স্টোর দেখুন'
                : 'View Store'
              : isBn
                ? 'পাবলিক প্রোফাইল'
                : 'Public Profile'}
          </h1>

          <div ref={menuContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsHeaderMenuOpen((open) => !open)}
              aria-label={isBn ? 'অন্যান্য অপশন' : 'Store options'}
              aria-haspopup="menu"
              aria-expanded={isHeaderMenuOpen}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-all pm-touch active:scale-95"
            >
              <MoreVertical className="h-5 w-5" />
            </button>

            {isHeaderMenuOpen && (
              <div
                role="menu"
                aria-label={isBn ? 'স্টোর মেনু' : 'Store menu'}
                className="absolute right-0 top-12 z-40 w-56 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-1.5 shadow-xl animate-scale-in"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleCopyProfileLink}
                  className="w-full min-h-[42px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors text-left"
                >
                  {copiedLink ? (
                    <Check className="h-4 w-4 text-[var(--pm-success)] shrink-0" />
                  ) : (
                    <Share2 className="h-4 w-4 text-[var(--pm-accent)] shrink-0" />
                  )}
                  <span>
                    {copiedLink
                      ? isBn
                        ? 'লিঙ্ক কপি হয়েছে'
                        : 'Link copied'
                      : isBn
                        ? 'প্রোফাইল লিঙ্ক কপি করুন'
                        : 'Share / Copy link'}
                  </span>
                </button>

                <Link
                  to="/hub/marketplace"
                  role="menuitem"
                  onClick={() => setIsHeaderMenuOpen(false)}
                  className="w-full min-h-[42px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors"
                >
                  <ShoppingBag className="h-4 w-4 text-[var(--pm-muted)] shrink-0" />
                  <span>{isBn ? 'মার্কেটপ্লেস দেখুন' : 'Browse marketplace'}</span>
                </Link>

                {isOwner && (
                  <Link
                    to="/portal/profile"
                    role="menuitem"
                    onClick={() => setIsHeaderMenuOpen(false)}
                    className="w-full min-h-[42px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors"
                  >
                    <UserIcon className="h-4 w-4 text-[var(--pm-muted)] shrink-0" />
                    <span>{isBn ? 'আমার প্রোফাইল' : 'My profile'}</span>
                  </Link>
                )}

                {isOwner && currentUser.isVendor && (
                  <Link
                    to="/portal/vendor"
                    role="menuitem"
                    onClick={() => setIsHeaderMenuOpen(false)}
                    className="w-full min-h-[42px] flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--pm-accent)] hover:bg-[var(--pm-accent-soft)] transition-colors"
                  >
                    <Store className="h-4 w-4 shrink-0" />
                    <span>{isBn ? 'সেলার সেন্ট্রাল' : 'Seller Central'}</span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Centered Store / Profile Identity Section */}
        <div className="flex flex-col items-center text-center pt-1 space-y-3">
          <div className="relative inline-block">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-[3px] bg-gradient-to-tr from-[#315CFF] via-[#7557F5] to-pink-500 shadow-lg">
              <img
                src={safeMediaSrc(resolvedAvatar, DEFAULT_AVATAR_URL)}
                alt={resolvedDisplayName}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.src = DEFAULT_AVATAR_URL;
                }}
                className="w-full h-full rounded-full object-cover bg-[var(--pm-card)] border-2 border-[var(--pm-card)]"
              />
            </div>
            {isVerifiedMerchant && (
              <span
                title={isBn ? 'যাচাইকৃত স্টোর' : 'Verified store'}
                className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-[var(--pm-success)] text-white border-2 border-[var(--pm-card)] flex items-center justify-center shadow-sm"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
              </span>
            )}
          </div>

          <div className="space-y-1 max-w-md">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--pm-text)] tracking-tight text-balance">
              {resolvedDisplayName}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--pm-muted)] flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
              <span className="font-semibold text-[#315CFF]">{resolvedHandle}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--pm-muted)]" />
                <span>{resolvedLocation || (isBn ? 'ঢাকা, বাংলাদেশ' : 'Dhaka, Bangladesh')}</span>
              </span>
            </p>
            {resolvedBio && (
              <p className="pt-1 text-xs sm:text-sm text-[var(--pm-muted)] leading-relaxed line-clamp-2">
                {resolvedBio}
              </p>
            )}
          </div>
        </div>

        {/* 3-Column Metrics Row matching screenshot (authentic data only) */}
        <div className="grid grid-cols-3 gap-2 py-3 px-3 sm:px-6 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-center">
          <div className="flex flex-col items-center justify-center">
            <div className="flex items-center gap-1 text-sm sm:text-base font-black text-[var(--pm-text)] font-mono tabular-nums">
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500 shrink-0" />
              <span>{publicProfile?.rating ? publicProfile.rating.toFixed(1) : isBn ? 'নতুন' : 'New'}</span>
            </div>
            <span className="text-[11px] text-[var(--pm-muted)] font-medium mt-0.5">
              {isBn ? 'রেটিং' : 'Rating'}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center border-x border-[var(--pm-border)]">
            <span className="text-sm sm:text-base font-black text-[var(--pm-text)] font-mono tabular-nums">
              {allStoreProducts.length.toLocaleString()}
            </span>
            <span className="text-[11px] text-[var(--pm-muted)] font-medium mt-0.5">
              {isBn ? 'পণ্য' : 'Products'}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center">
            <span className="text-sm sm:text-base font-black text-[var(--pm-text)] font-mono tabular-nums">
              {matchingPosts.length.toLocaleString()}
            </span>
            <span className="text-[11px] text-[var(--pm-muted)] font-medium mt-0.5">
              {isBn ? 'পোস্ট' : 'Posts'}
            </span>
          </div>
        </div>

        {/* Action Row: Full-Width Primary Gradient Follow Pill + Dark Circular Chat CTA */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleFollow}
            aria-pressed={isFollowing}
            className={`flex-1 min-h-[46px] rounded-full text-sm font-bold transition-all pm-touch active:scale-[0.98] flex items-center justify-center gap-2 ${
              isFollowing
                ? 'bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                : 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white shadow-lg shadow-[#315CFF]/25 hover:opacity-95'
            }`}
          >
            {isFollowing && <Check className="h-4 w-4 text-[var(--pm-success)]" />}
            <span>
              {isFollowing
                ? isBn
                  ? 'ফলো করা হচ্ছে'
                  : 'Following'
                : isBn
                  ? 'ফলো করুন'
                  : 'Follow'}
            </span>
          </button>

          <Link
            to="/portal/messages"
            aria-label={isBn ? 'চ্যাট শুরু করুন' : 'Open chat'}
            title={isBn ? 'মেসেজ পাঠান' : 'Send message'}
            className="w-[46px] h-[46px] min-w-[46px] min-h-[46px] rounded-full bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shadow-md hover:opacity-90 transition-all pm-touch active:scale-95 shrink-0"
          >
            <MessageCircle className="h-5 w-5" />
          </Link>
        </div>

        {/* Main Underline Tabs matching screenshot */}
        <div className="border-b border-[var(--pm-border)] pt-1 -mx-4 sm:-mx-6 px-4 sm:px-6">
          <div
            className="flex items-center justify-around sm:justify-start sm:gap-6 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label={isBn ? 'স্টোর নেভিগেশন ট্যাব' : 'Store navigation tabs'}
          >
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] pb-2.5 px-2 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors relative pm-touch ${
                    isActive
                      ? 'text-[var(--pm-text)]'
                      : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#315CFF] to-[#7557F5] rounded-full" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sub-Filter Bar inside Products & Posts */}
        {(activeTab === 'products' || activeTab === 'posts') && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setIsFilterPanelOpen((prev) => !prev)}
                aria-expanded={isFilterPanelOpen}
                className={`min-h-[40px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all pm-touch ${
                  isFilterPanelOpen || hasActiveFilters
                    ? 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white shadow-sm'
                    : 'border border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{isBn ? 'ফিল্টার' : 'Filter'}</span>
              </button>

              {activeTab === 'products' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setModeFilter((prev) => (prev === 'retail' ? 'all' : 'retail'))}
                    aria-pressed={modeFilter === 'retail'}
                    className={`min-h-[40px] px-4 rounded-full border text-xs font-semibold shrink-0 whitespace-nowrap transition-all pm-touch ${
                      modeFilter === 'retail'
                        ? 'border-[#315CFF] bg-[#315CFF]/10 text-[#315CFF]'
                        : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                    }`}
                  >
                    {isBn ? 'রিটেইল পণ্য' : 'Retail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeFilter((prev) => (prev === 'wholesale' ? 'all' : 'wholesale'))}
                    aria-pressed={modeFilter === 'wholesale'}
                    className={`min-h-[40px] px-4 rounded-full border text-xs font-semibold shrink-0 whitespace-nowrap transition-all pm-touch ${
                      modeFilter === 'wholesale'
                        ? 'border-[#315CFF] bg-[#315CFF]/10 text-[#315CFF]'
                        : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                    }`}
                  >
                    {isBn ? 'হোলসেল রেট' : 'Wholesale'}
                  </button>
                  {selectedCategory !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className="min-h-[40px] px-3.5 rounded-full border border-[var(--pm-accent-border)] bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap pm-touch"
                    >
                      <span>{selectedCategory}</span>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowPostsPhotosOnly((prev) => !prev)}
                  aria-pressed={showPostsPhotosOnly}
                  className={`min-h-[40px] px-4 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all pm-touch ${
                    showPostsPhotosOnly
                      ? 'border-[#315CFF] bg-[#315CFF]/10 text-[#315CFF]'
                      : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>{isBn ? 'শুধু ছবি' : 'Photos only'}</span>
                </button>
              )}
            </div>

            {isFilterPanelOpen && (
              <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-3 space-y-2.5 animate-fade-in">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--pm-muted)] pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      activeTab === 'products'
                        ? isBn
                          ? 'এই দোকানে পণ্য বা ক্যাটাগরি খুঁজুন...'
                          : 'Search products or categories...'
                        : isBn
                          ? 'পোস্ট খুঁজুন...'
                          : 'Search posts...'
                    }
                    className="w-full h-10 pl-9 pr-8 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] outline-none focus:border-[#315CFF]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={isBn ? 'খোঁজা মুছুন' : 'Clear search'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--pm-muted)] hover:text-[var(--pm-text)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {activeTab === 'products' && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          { id: 'default', label: isBn ? 'ডিফল্ট' : 'Default' },
                          { id: 'price-asc', label: isBn ? 'দাম: কম থেকে বেশি' : 'Price: Low → High' },
                          { id: 'price-desc', label: isBn ? 'দাম: বেশি থেকে কম' : 'Price: High → Low' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSortOrder(opt.id)}
                          className={`min-h-[34px] px-3 rounded-lg text-[11px] font-semibold transition-colors ${
                            sortOrder === opt.id
                              ? 'bg-[var(--pm-card)] text-[var(--pm-text)] border border-[var(--pm-border-strong)] shadow-xs'
                              : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetProductFilters}
                        className="text-[11px] font-bold text-[#315CFF] hover:underline px-1"
                      >
                        {isBn ? 'রিসেট' : 'Reset'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Main Tab Body Content */}
      {loading ? (
        <div
          className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-10 text-center text-sm text-[var(--pm-muted)]"
          role="status"
        >
          {isBn ? 'স্টোরের তথ্য লোড হচ্ছে...' : 'Loading storefront details...'}
        </div>
      ) : (
        <div className="space-y-4">
          {/* TAB 1: PRODUCTS GRID */}
          {activeTab === 'products' && (
            <section className="space-y-3">
              {filteredProducts.length === 0 ? (
                <div className="p-8 rounded-[24px] bg-[var(--pm-card)] border border-[var(--pm-border)] text-center space-y-3">
                  <Package className="w-9 h-9 mx-auto text-[var(--pm-muted)] opacity-70" />
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-[var(--pm-text)]">
                      {hasActiveFilters
                        ? isBn
                          ? 'ফিল্টার অনুযায়ী কোনো পণ্য পাওয়া যায়নি'
                          : 'No products match your filters'
                        : isBn
                          ? `${resolvedDisplayName}-এ এখনো কোনো পণ্য যুক্ত হয়নি`
                          : `No products listed under ${resolvedHandle} yet`}
                    </h3>
                    <p className="text-xs text-[var(--pm-muted)]">
                      {hasActiveFilters
                        ? isBn
                          ? 'সব পণ্য দেখতে ফিল্টার রিসেট করুন।'
                          : 'Reset filters to see all available items.'
                        : isBn
                          ? 'পণ্য যুক্ত হলে এখানে ২-কলাম গ্রিডে দেখা যাবে।'
                          : 'Published retail and wholesale items will appear here.'}
                    </p>
                  </div>
                  {hasActiveFilters ? (
                    <button
                      type="button"
                      onClick={resetProductFilters}
                      className="inline-flex min-h-[42px] items-center justify-center rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-xs font-bold text-white shadow-sm"
                    >
                      {isBn ? 'ফিল্টার মুছুন' : 'Clear filters'}
                    </button>
                  ) : (
                    <Link
                      to="/hub/marketplace"
                      className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] px-5 text-xs font-bold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]"
                    >
                      {isBn ? 'মার্কেটপ্লেস দেখুন' : 'Explore Marketplace'}
                    </Link>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                  {filteredProducts.map((item) => {
                    const hasDiscount = Boolean(
                      item.originalPrice && item.originalPrice > item.price
                    );
                    const discountPct =
                      hasDiscount && item.originalPrice
                        ? Math.round(((item.originalPrice - item.price) / item.originalPrice) * 100)
                        : 0;
                    const justAdded = addedProductId === item.id;

                    return (
                      <article
                        key={item.id}
                        className="group relative flex flex-col justify-between rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-2.5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <div className="space-y-2">
                          <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[var(--pm-surface)]">
                            <Link
                              to={`/hub/marketplace/product/${encodeURIComponent(item.id)}`}
                              className="block w-full h-full"
                            >
                              <img
                                src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                onError={(event) => {
                                  event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </Link>

                            {hasDiscount && discountPct > 0 && (
                              <span className="absolute top-2 left-2 rounded-full bg-[#FF4747] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm font-mono tabular-nums">
                                -{discountPct}%
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleQuickAdd(item)}
                              aria-label={isBn ? `${item.title} কার্টে যোগ করুন` : `Add ${item.title} to cart`}
                              className={`absolute bottom-2 right-2 w-9 h-9 rounded-full flex items-center justify-center shadow-md transition-all active:scale-95 pm-touch ${
                                justAdded
                                  ? 'bg-[var(--pm-success)] text-white'
                                  : 'bg-[var(--pm-card)]/95 backdrop-blur-md text-[var(--pm-text)] border border-[var(--pm-border)] hover:bg-[var(--pm-surface)]'
                              }`}
                            >
                              {justAdded ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                            </button>
                          </div>

                          <div className="space-y-0.5 px-1 pb-0.5">
                            <p className="text-[10px] font-medium text-[var(--pm-muted)] truncate">
                              {item.category}
                            </p>
                            <Link
                              to={`/hub/marketplace/product/${encodeURIComponent(item.id)}`}
                              className="text-xs sm:text-sm font-bold text-[var(--pm-text)] hover:text-[#315CFF] line-clamp-1 block transition-colors"
                            >
                              {item.title}
                            </Link>
                            <div className="flex items-baseline gap-1.5 pt-0.5">
                              <span className="text-xs sm:text-sm font-mono tabular-nums font-black text-[var(--pm-text)]">
                                ৳{item.price.toLocaleString()}
                              </span>
                              {hasDiscount && item.originalPrice && (
                                <span className="text-[11px] font-mono tabular-nums text-[var(--pm-muted)] line-through">
                                  ৳{item.originalPrice.toLocaleString()}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 2: CATEGORY DIRECTORY */}
          {activeTab === 'category' && (
            <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm sm:text-base font-bold text-[var(--pm-text)] flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#315CFF]" />
                  <span>{isBn ? 'স্টোর ক্যাটাগরি' : 'Store Categories'}</span>
                </h3>
                <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
                  {storeCategories.length}
                </span>
              </div>

              {storeCategories.length === 0 ? (
                <div className="rounded-2xl bg-[var(--pm-surface)] px-5 py-10 text-center text-xs text-[var(--pm-muted)]">
                  {isBn ? 'এখনও কোনো পণ্যের ক্যাটাগরি তৈরি হয়নি।' : 'No product categories listed yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {storeCategories.map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat.name);
                        setActiveTab('products');
                      }}
                      className="group flex items-center gap-3 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-3 text-left hover:border-[#315CFF]/40 hover:bg-[var(--pm-card-hover)] transition-all pm-touch"
                    >
                      <div className="w-11 h-11 rounded-xl overflow-hidden bg-[var(--pm-card)] border border-[var(--pm-border)] shrink-0 flex items-center justify-center">
                        {cat.previewImage ? (
                          <img
                            src={safeMediaSrc(cat.previewImage, DEFAULT_PRODUCT_IMAGE_URL)}
                            alt={cat.name}
                            referrerPolicy="no-referrer"
                            onError={(event) => {
                              event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="h-4 w-4 text-[var(--pm-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs font-bold text-[var(--pm-text)] group-hover:text-[#315CFF] truncate">
                          {cat.name}
                        </span>
                        <span className="block text-[11px] text-[var(--pm-muted)] font-mono tabular-nums">
                          {cat.count} {isBn ? 'টি পণ্য' : cat.count === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: REVIEWS & TRUST */}
          {activeTab === 'reviews' && (
            <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--pm-border)] pb-4">
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--pm-text)]">
                    {isBn ? 'ক্রেতা রেটিং ও বিশ্বাসযোগ্যতা' : 'Ratings & Store Trust'}
                  </h3>
                  <p className="text-xs text-[var(--pm-muted)]">
                    {isVerifiedMerchant
                      ? isBn
                        ? 'এই স্টোরটি পাইকারমার্ট দ্বারা যাচাইকৃত।'
                        : 'Verified storefront on PaikarMart.'
                      : isBn
                        ? 'এই প্রোফাইলের অর্ডার ও পোস্ট প্রতিক্রিয়া।'
                        : 'Store feedback and buyer verification summary.'}
                  </p>
                </div>

                <div className="flex items-center gap-3 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] px-4 py-3 shrink-0">
                  <Star className="h-6 w-6 text-amber-500 fill-amber-500" />
                  <div>
                    <span className="text-lg font-black text-[var(--pm-text)] font-mono tabular-nums block leading-none">
                      {publicProfile?.rating ? publicProfile.rating.toFixed(1) : '—'}
                    </span>
                    <span className="text-[11px] text-[var(--pm-muted)]">
                      {publicProfile?.rating
                        ? isBn
                          ? '৫.০ এর মধ্যে'
                          : 'out of 5.0'
                        : isBn
                          ? 'এখনো রিভিউ নেই'
                          : 'No reviews yet'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] p-3.5 space-y-1">
                  <span className="text-[var(--pm-muted)] block">
                    {isBn ? 'ভেরিফিকেশন অবস্থা' : 'Verification status'}
                  </span>
                  <span className="font-bold text-[var(--pm-text)] inline-flex items-center gap-1.5">
                    <ShieldCheck
                      className={`h-4 w-4 ${
                        isVerifiedMerchant ? 'text-[var(--pm-success)]' : 'text-[var(--pm-muted)]'
                      }`}
                    />
                    {isVerifiedMerchant
                      ? isBn
                        ? 'যাচাইকৃত মার্চেন্ট'
                        : 'Verified Merchant'
                      : isBn
                        ? 'স্ট্যান্ডার্ড প্রোফাইল'
                        : 'Standard Profile'}
                  </span>
                </div>

                <div className="rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] p-3.5 space-y-1">
                  <span className="text-[var(--pm-muted)] block">
                    {isBn ? 'অবস্থান' : 'Location'}
                  </span>
                  <span className="font-bold text-[var(--pm-text)] inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#315CFF]" />
                    {resolvedLocation || (isBn ? 'ঢাকা, বাংলাদেশ' : 'Dhaka, Bangladesh')}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: POSTS & PHOTOS */}
          {activeTab === 'posts' && (
            <section className="space-y-3">
              {filteredPosts.length === 0 ? (
                <div className="p-8 rounded-[24px] bg-[var(--pm-card)] border border-[var(--pm-border)] text-center space-y-2">
                  <MessageSquare className="w-8 h-8 mx-auto text-[var(--pm-muted)] opacity-60" />
                  <p className="text-xs sm:text-sm text-[var(--pm-muted)]">
                    {searchQuery.trim()
                      ? isBn
                        ? `"${searchQuery.trim()}" অনুযায়ী কোনো পোস্ট পাওয়া যায়নি।`
                        : `No posts match "${searchQuery.trim()}".`
                      : showPostsPhotosOnly
                        ? isBn
                          ? 'কোনো ছবিসহ পোস্ট পাওয়া যায়নি।'
                          : 'No photo posts shared yet.'
                        : isBn
                          ? `${resolvedHandle}-এ এখনো কোনো পাবলিক পোস্ট নেই।`
                          : `No public posts shared under ${resolvedHandle} yet.`}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredPosts.map((post) => (
                    <FeedPostCard
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      isSaved={savedPostIds.includes(post.id)}
                      onReact={onReact}
                      onAddComment={onAddComment}
                      onToggleSave={onToggleSavedPost}
                      onAddToCart={(item) => onAddToCart(item, 1, item.type === 'wholesale')}
                      commerceItems={commerceItems}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 5: BOOKABLE SERVICES */}
          {activeTab === 'services' && (
            <section className="space-y-3">
              {matchingServices.length === 0 ? (
                <div className="p-8 rounded-[24px] bg-[var(--pm-card)] border border-[var(--pm-border)] text-center space-y-2">
                  <Wrench className="w-8 h-8 mx-auto text-[var(--pm-muted)] opacity-60" />
                  <p className="text-xs sm:text-sm text-[var(--pm-muted)]">
                    {isBn
                      ? `${resolvedHandle}-এ কোনো সার্ভিস পাওয়া যায়নি।`
                      : `No bookable services listed under ${resolvedHandle}.`}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {matchingServices.map((srv) => (
                    <ServiceCard
                      key={srv.id}
                      service={srv}
                      onClick={(s) => setSelectedService(s)}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {onBookService && (
        <ServiceBookingModal
          selectedService={selectedService}
          onClose={() => setSelectedService(null)}
          onBookService={onBookService}
          currentUser={currentUser}
          onDeductBalance={onDeductBalance}
        />
      )}
    </div>
  );
};