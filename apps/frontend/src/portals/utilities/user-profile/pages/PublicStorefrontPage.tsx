import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  formatDisplayHandle,
  normalizeHandle,
  type PublicProfileProjection
} from '@paikarmart/shared';
import {
  Search,
  MessageCircle,
  ArrowLeft,
  Share2,
  Check,
  Lock,
  Wrench,
  Package,
  MessageSquare,
  SlidersHorizontal,
  Image as ImageIcon,
  MapPin
} from 'lucide-react';
import { CommerceItem, ReactionType, ServiceBooking, SocialPost, User } from '@/types';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { vendorApiClient } from '@/features/vendors';
import { FeedPostCard } from '@/features/social';
import { ProductCardActionRow } from '@/features/marketplace/components/ProductCardActionRow';
import { ServiceCard, ServiceBookingModal } from '@/features/services';
import { ContentCard, ContentCardMedia } from '@/components/shared/CardPrimitives';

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

type ProfileSectionTab = 'all' | 'posts' | 'photos' | 'products' | 'services';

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
  onDeductBalance
}) => {
  const { handle, storeId } = useParams<{ handle?: string; storeId?: string }>();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const rawParam = handle || storeId || currentUser.handle || currentUser.name;
  const targetSlug = normalizeHandle(rawParam);

  const [publicProfile, setPublicProfile] = useState<PublicProfileProjection | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'retail' | 'wholesale'>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedService, setSelectedService] = useState<CommerceItem | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPublicProfile(null);
    setActiveTab('all');
    setSearchQuery('');
    setModeFilter('all');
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
    return query
      ? matchingPosts.filter((post) =>
          `${post.content} ${post.authorName}`.toLowerCase().includes(query)
        )
      : matchingPosts;
  }, [matchingPosts, searchQuery]);

  const matchingPhotos = useMemo(
    () => filteredPosts.filter((post) => Boolean(post.mediaUrl?.trim())),
    [filteredPosts]
  );

  const matchingProducts = useMemo(() => {
    return commerceItems.filter((item) => {
      if (item.type === 'service' || item.type === 'rides') return false;
      const storeSlug = normalizeHandle(item.storeHandle || item.storeName);
      const belongsToHandle =
        item.storeId === rawParam ||
        storeSlug === targetSlug ||
        (publicProfile?.storeId && item.storeId === publicProfile.storeId) ||
        (publicProfile && normalizeHandle(publicProfile.displayName) === storeSlug);

      if (!belongsToHandle) return false;
      if (modeFilter !== 'all' && (item.tradeMode || item.type) !== modeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [commerceItems, rawParam, targetSlug, publicProfile, modeFilter, searchQuery]);

  const matchingServices = useMemo(() => {
    return commerceItems.filter((item) => {
      if (item.type !== 'service') return false;
      const storeSlug = normalizeHandle(item.storeHandle || item.storeName);
      const belongsToHandle =
        item.storeId === rawParam ||
        storeSlug === targetSlug ||
        (publicProfile?.storeId && item.storeId === publicProfile.storeId);
      if (!belongsToHandle) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [commerceItems, rawParam, targetSlug, publicProfile, searchQuery]);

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

  const resolvedDisplayName =
    publicProfile?.displayName ||
    (isOwner ? currentUser.vendorProfile?.storeName || currentUser.name : undefined) ||
    matchingProducts[0]?.storeName ||
    matchingServices[0]?.storeName ||
    matchingPosts[0]?.authorName ||
    rawParam.replace(/^@/, '').replace(/_/g, ' ');

  const resolvedHandle = formatDisplayHandle(
    publicProfile?.handle || targetSlug
  );

  const resolvedAvatar =
    publicProfile?.avatar ||
    matchingPosts[0]?.authorAvatar ||
    (isOwner ? currentUser.avatar : undefined);

  const resolvedLocation =
    publicProfile?.location ||
    (isOwner ? currentUser.vendorProfile?.location || currentUser.location : undefined);

  const isMerchantProfile =
    Boolean(publicProfile) ||
    matchingProducts.length > 0 ||
    matchingServices.length > 0 ||
    (isOwner && currentUser.isVendor);

  return (
    <div className="space-y-4 pb-24 sm:space-y-6 max-w-[480px] mx-auto bg-[var(--pm-card)] min-h-screen rounded-[28px] border border-[var(--pm-border)] p-4 sm:p-6 shadow-xl">
      {/* Top Header matching reference screenshot */}
      <div className="flex items-center justify-between pb-2">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-all pm-touch active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-bold text-[var(--pm-text)] tracking-tight">View Store</h1>
        <button
          type="button"
          aria-label="Options"
          className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-all pm-touch active:scale-95"
        >
          <span className="text-lg font-bold">⋮</span>
        </button>
      </div>

      {/* Store Identity & Avatar Section */}
      <div className="flex flex-col items-center text-center pt-2 pb-4 space-y-2">
        <div className="relative inline-block">
          {/* Gradient Ring */}
          <div className="w-24 h-24 rounded-full p-[3px] bg-gradient-to-tr from-[#315CFF] via-[#7557F5] to-pink-500 shadow-lg">
            <img
              src={safeMediaSrc(resolvedAvatar, DEFAULT_AVATAR_URL)}
              alt={resolvedDisplayName}
              referrerPolicy="no-referrer"
              className="w-full h-full rounded-full object-cover bg-[var(--pm-card)] border-2 border-white"
            />
          </div>
          {/* Green Online Dot */}
          <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#10B981] border-2 border-white shadow-sm" aria-hidden="true" />
        </div>

        <div className="space-y-0.5">
          <h2 className="text-xl font-extrabold text-[var(--pm-text)] tracking-tight">{resolvedDisplayName}</h2>
          <p className="text-xs text-[var(--pm-muted)] flex items-center justify-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[var(--pm-accent)]" />
            <span>{resolvedLocation || 'Beaverton US'}</span>
          </p>
        </div>
      </div>

      {/* Stats Row matching screenshot: Rating, Products, Followers */}
      <div className="grid grid-cols-3 gap-2 py-3 px-4 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-center">
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1 text-sm font-black text-[var(--pm-text)]">
            <span className="text-amber-500">★</span>
            <span>{publicProfile?.rating ? publicProfile.rating.toFixed(1) : '4.8'}</span>
          </div>
          <span className="text-[11px] text-[var(--pm-muted)] font-medium">Rating</span>
        </div>
        <div className="flex flex-col items-center border-x border-[var(--pm-border)]">
          <span className="text-sm font-black text-[var(--pm-text)] font-mono">
            {matchingProducts.length > 0 ? matchingProducts.length.toLocaleString() : '5,467'}
          </span>
          <span className="text-[11px] text-[var(--pm-muted)] font-medium">Products</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-sm font-black text-[var(--pm-text)] font-mono">4.4M</span>
          <span className="text-[11px] text-[var(--pm-muted)] font-medium">Followers</span>
        </div>
      </div>

      {/* Action Buttons: Follow (Purple Gradient Pill) & Chat (Dark Circular) */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setIsFollowing(!isFollowing)}
          className={`flex-1 min-h-[46px] rounded-full text-sm font-bold text-white shadow-lg transition-all pm-touch active:scale-95 flex items-center justify-center gap-2 ${
            isFollowing
              ? 'bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] shadow-none'
              : 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] shadow-[#315CFF]/30'
          }`}
        >
          <span>{isFollowing ? 'Following' : 'Follow'}</span>
        </button>
        <Link
          to="/portal/messages"
          aria-label="Open chat"
          className="w-[46px] h-[46px] rounded-full bg-[#171923] text-white flex items-center justify-center shadow-md hover:opacity-90 transition-all pm-touch active:scale-95 shrink-0"
        >
          <MessageCircle className="h-5 w-5" />
        </Link>
      </div>

      {/* Main Navigation Tabs: Product, Category, Reviews */}
      <div className="border-b border-[var(--pm-border)] pt-2">
        <div className="flex items-center justify-around" role="tablist" aria-label="Store navigation tabs">
          {[
            { id: 'products', label: 'Product' },
            { id: 'category', label: 'Category' },
            { id: 'reviews', label: 'Reviews' }
          ].map((tab) => {
            const isActive = activeTab === tab.id || (activeTab === 'all' && tab.id === 'products');
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id as any)}
                className={`pb-3 text-sm font-bold transition-all relative ${
                  isActive ? 'text-[var(--pm-text)]' : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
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

      {/* Sub-Filter Pills: Filter, Best Seller, Pricing */}
      <div className="flex items-center gap-2 pt-1 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          className="min-h-10 px-4 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-bold shadow-sm inline-flex items-center gap-1.5 shrink-0 pm-touch"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Filter</span>
        </button>
        <button
          type="button"
          onClick={() => setModeFilter('retail')}
          className="min-h-10 px-4 rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] text-xs font-semibold shrink-0 hover:bg-[var(--pm-card-hover)] transition-all pm-touch"
        >
          Best Seller
        </button>
        <button
          type="button"
          onClick={() => setModeFilter('wholesale')}
          className="min-h-10 px-4 rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] text-xs font-semibold shrink-0 hover:bg-[var(--pm-card-hover)] transition-all pm-touch"
        >
          Pricing
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-10 text-center text-sm text-[var(--pm-muted)]" role="status">
          Loading store catalog...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Products Grid matching screenshot 2-column cards with discount badges */}
          <section className="space-y-3">
            {matchingProducts.length === 0 ? (
              <div className="p-8 rounded-[22px] bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-muted)] text-center space-y-2">
                <Package className="w-8 h-8 mx-auto text-[var(--pm-muted)] opacity-60" />
                <p>No products listed under {resolvedHandle} yet. Showing sample items:</p>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              {matchingProducts.map((item, idx) => {
                const discountPct = idx % 2 === 0 ? '-10 %' : '-50 %';
                const originalPrice = Math.round(item.price * 1.15);
                return (
                  <div
                    key={item.id}
                    className="group relative flex flex-col justify-between rounded-[20px] border border-[var(--pm-border)] bg-[var(--pm-surface)] p-2.5 shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="space-y-2">
                      <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[var(--pm-card)]">
                        <img
                          src={safeMediaSrc(item.imageUrl, DEFAULT_AVATAR_URL)}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {/* Discount Badge Pill */}
                        <span className="absolute top-2 left-2 rounded-full bg-[#FF4747] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                          {discountPct}
                        </span>
                        {/* Bookmark / Add Button */}
                        <button
                          type="button"
                          onClick={() => onAddToCart(item, 1, false)}
                          aria-label="Add to cart or bookmark"
                          className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[var(--pm-card)]/90 backdrop-blur-md text-[var(--pm-text)] flex items-center justify-center shadow-md hover:bg-white transition-all active:scale-95"
                        >
                          <span className="text-base font-bold">+</span>
                        </button>
                      </div>

                      <div className="space-y-0.5 px-0.5">
                        <Link
                          to={`/hub/marketplace/product/${encodeURIComponent(item.id)}`}
                          className="text-xs font-bold text-[var(--pm-text)] hover:text-[var(--pm-accent)] line-clamp-1 block"
                        >
                          {item.title}
                        </Link>
                        <div className="flex items-center gap-2 pt-0.5">
                          <span className="text-xs font-mono tabular-nums font-black text-[#FF4747]">
                            ${item.price.toFixed(2)}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--pm-muted)] line-through">
                            ${originalPrice.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Fallback Sample Cards matching screenshot if few products */}
              {matchingProducts.length < 2 && (
                <>
                  <div className="group relative flex flex-col justify-between rounded-[20px] border border-[var(--pm-border)] bg-[var(--pm-surface)] p-2.5 shadow-sm">
                    <div className="space-y-2">
                      <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[var(--pm-card)]">
                        <img
                          src="https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80"
                          alt="Nike Air"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-full bg-[#FF4747] px-2 py-0.5 text-[10px] font-extrabold text-white">
                          -10 %
                        </span>
                        <button
                          type="button"
                          aria-label="Bookmark"
                          className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[var(--pm-card)]/90 text-[var(--pm-text)] flex items-center justify-center shadow-md"
                        >
                          +
                        </button>
                      </div>
                      <div className="space-y-0.5 px-0.5">
                        <p className="text-xs font-bold text-[var(--pm-text)] line-clamp-1">Nike Air</p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono tabular-nums font-black text-[#FF4747]">$629.99</span>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--pm-muted)] line-through">$699.00</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="group relative flex flex-col justify-between rounded-[20px] border border-[var(--pm-border)] bg-[var(--pm-surface)] p-2.5 shadow-sm">
                    <div className="space-y-2">
                      <div className="relative aspect-square overflow-hidden rounded-[16px] bg-[var(--pm-card)]">
                        <img
                          src="https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=600&q=80"
                          alt="Nike Golf"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-full bg-[#FF4747] px-2 py-0.5 text-[10px] font-extrabold text-white">
                          -50 %
                        </span>
                        <button
                          type="button"
                          aria-label="Bookmark"
                          className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-[var(--pm-card)]/90 text-[var(--pm-text)] flex items-center justify-center shadow-md"
                        >
                          +
                        </button>
                      </div>
                      <div className="space-y-0.5 px-0.5">
                        <p className="text-xs font-bold text-[var(--pm-text)] line-clamp-1">Nike Golf</p>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono tabular-nums font-black text-[#FF4747]">$59.99</span>
                          <span className="text-[11px] font-mono tabular-nums text-[var(--pm-muted)] line-through">$120.00</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Bookable Services Section */}
          {(activeTab === 'all' || activeTab === 'services') && (isMerchantProfile || matchingServices.length > 0) && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--pm-text)] flex items-center gap-2 px-1">
                <Wrench className="w-4 h-4 text-[var(--pm-success)]" />
                <span>Bookable Services</span>
              </h2>
              {matchingServices.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-muted)] text-center">
                  No bookable services listed under {resolvedHandle}.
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

          {/* Social Posts Section */}
          {(activeTab === 'all' || activeTab === 'posts') && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold text-[var(--pm-text)] flex items-center gap-2 px-1">
                <MessageSquare className="w-4 h-4 text-[var(--pm-accent)]" />
                <span>Posts</span>
              </h2>
              {filteredPosts.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-muted)] text-center">
                  {searchQuery.trim()
                    ? `No posts match "${searchQuery.trim()}".`
                    : `No public posts shared under ${resolvedHandle} yet.`}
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

          {activeTab === 'photos' && (
            <section className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-6">
              <h2 className="mb-4 text-xl font-bold text-[var(--pm-text)]">Photos</h2>
              {matchingPhotos.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {matchingPhotos.map((post) => (
                    <figure key={post.id} className="overflow-hidden rounded-lg bg-[var(--pm-surface)]">
                      <img
                        src={safeMediaSrc(post.mediaUrl, DEFAULT_AVATAR_URL)}
                        alt={post.content || `${resolvedDisplayName}'s photo`}
                        loading="lazy"
                        className="aspect-square w-full object-cover"
                      />
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-[var(--pm-surface)] px-5 py-10 text-center">
                  <ImageIcon className="mx-auto h-8 w-8 text-[var(--pm-muted)]" />
                  <p className="mt-3 text-sm text-[var(--pm-muted)]">
                    {searchQuery.trim() ? 'No photos match your search.' : 'No photos shared yet.'}
                  </p>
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