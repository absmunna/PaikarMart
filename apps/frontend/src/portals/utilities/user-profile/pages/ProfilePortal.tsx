import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { normalizeHandle } from '@paikarmart/shared';
import { DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import {
  User as UserType,
  SocialPost,
  Order,
  ServiceBooking,
  CommerceItem,
} from '@/types';
import {
  ShieldCheck,
  Wrench,
  Eye,
  Briefcase,
  GraduationCap,
  MapPin,
  Image as ImageIcon,
  Settings,
  BarChart2,
  Share2,
  Check,
  Package,
  Star,
} from 'lucide-react';
import { FeedPostCard } from '@/features/social';
import { fetchMyContentApi } from '@/features/content-publishing';
import { useLanguage } from '@/contexts/LanguageContext';
import { ProfileHeader } from '@/portals/utilities/user-profile/components/ProfileHeader';

interface ProfilePortalProps {
  currentUser: UserType;
  posts: SocialPost[];
  savedPostIds: string[];
  orders: Order[];
  bookings: ServiceBooking[];
  onReact: (postId: string, reaction: any) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onToggleSavedPost: (postId: string) => void;
  onAddToCart: (item: any) => void;
  commerceItems: CommerceItem[];
  onContentLifecycleChanged?: (contentId: string, newStatus: string) => void;
  onContentUpdated?: (updatedItem: unknown) => void;
}

type ProfileTab = 'posts' | 'products' | 'about' | 'photos' | 'bookings' | 'analytics';

const SpendingAnalyticsDashboard = React.lazy(() =>
  import('@/portals/utilities/user-profile/components/SpendingAnalyticsDashboard').then((module) => ({
    default: module.SpendingAnalyticsDashboard,
  }))
);

interface ProfileSectionBoundaryProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
}

class ProfileSectionBoundary extends React.Component<
  ProfileSectionBoundaryProps,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('Profile insights failed to load:', error);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export const ProfilePortal: React.FC<ProfilePortalProps> = ({
  currentUser,
  posts,
  savedPostIds,
  orders,
  bookings,
  onReact,
  onAddComment,
  onToggleSavedPost,
  onAddToCart,
  commerceItems,
  onContentLifecycleChanged,
  onContentUpdated,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [copiedProfile, setCopiedProfile] = useState(false);
  const [postScope, setPostScope] = useState<'published' | 'managed'>('published');
  const [managedContents, setManagedContents] = useState<SocialPost[]>([]);
  const [loadingManaged, setLoadingManaged] = useState(false);

  React.useEffect(() => {
    if (postScope !== 'managed') return;
    let active = true;
    setLoadingManaged(true);
    fetchMyContentApi()
      .then((items) => {
        if (active) setManagedContents(items);
      })
      .catch(() => {
        if (active) setManagedContents([]);
      })
      .finally(() => {
        if (active) setLoadingManaged(false);
      });
    return () => {
      active = false;
    };
  }, [postScope]);

  const userPosts = posts.filter((p) => p.authorId === currentUser.id || p.authorName === currentUser.name);
  const displayedPosts = postScope === 'managed'
    ? managedContents.filter((item) => item.lifecycleStatus !== 'deleted')
    : userPosts;
  const userPhotos = userPosts.filter((post) => Boolean(post.mediaUrl));
  const userProducts = commerceItems.filter(
    (item) =>
      item.storeId === currentUser.id ||
      (currentUser.vendorProfile?.storeName && item.storeName === currentUser.vendorProfile.storeName)
  );
  const profileTabs: { id: ProfileTab; label: string }[] = [
    { id: 'posts', label: isBn ? `পোস্ট (${userPosts.length})` : `Posts (${userPosts.length})` },
    ...(currentUser.isVendor || userProducts.length > 0
      ? [{ id: 'products' as const, label: isBn ? `পণ্য (${userProducts.length})` : `Products (${userProducts.length})` }]
      : []),
    { id: 'about', label: isBn ? 'পরিচিতি' : 'About' },
    { id: 'photos', label: isBn ? `ছবি (${userPhotos.length})` : `Photos (${userPhotos.length})` },
    { id: 'bookings', label: isBn ? `বুকিং (${bookings.length})` : `Bookings (${bookings.length})` },
    { id: 'analytics', label: isBn ? 'ইনসাইটস' : 'Insights' },
  ];

  const publicProfileSlug = normalizeHandle(
    currentUser.vendorProfile?.handle ||
      currentUser.vendorProfile?.storeName ||
      currentUser.handle ||
      currentUser.name
  );

  const handleShareProfile = async () => {
    const shareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/u/${encodeURIComponent(publicProfileSlug)}`
        : '';
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: currentUser.name, url: shareUrl });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard && shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedProfile(true);
        window.setTimeout(() => setCopiedProfile(false), 1800);
      }
    } catch {
      // ignore user-cancelled share dialog
    }
  };

  return (
    <div className="space-y-4 pb-24 sm:space-y-5">
      <ProfileHeader
        displayName={currentUser.name}
        avatar={currentUser.avatar}
        coverImage={currentUser.coverImage}
        handle={currentUser.handle.startsWith('@') ? currentUser.handle : `@${currentUser.handle}`}
        location={currentUser.location}
        bio={currentUser.bio}
        verifiedLabel={currentUser.vendorProfile?.verified ? (isBn ? 'ভেরিফাইড বিক্রেতা' : 'Verified seller') : undefined}
        badge={
          currentUser.isVendor && !currentUser.vendorProfile?.verified ? (
            <span className="text-xs font-semibold text-[var(--pm-muted)]">
              · {isBn ? 'বিক্রেতা প্রোফাইল' : 'Seller profile'}
            </span>
          ) : undefined
        }
        secondaryMeta={currentUser.profession ? <span>{currentUser.profession}</span> : undefined}
        actions={
          <div className="flex items-center gap-3">
            <Link
              to={`/u/${encodeURIComponent(publicProfileSlug)}`}
              className="flex-1 sm:flex-initial sm:min-w-[210px] inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-[#315CFF]/25 hover:opacity-95 transition-all pm-touch active:scale-[0.98]"
            >
              <Eye className="h-4 w-4 shrink-0" />
              <span>{isBn ? 'পাবলিক প্রোফাইল দেখুন' : 'View Public Profile'}</span>
            </Link>

            <button
              type="button"
              onClick={handleShareProfile}
              aria-label={copiedProfile ? (isBn ? 'লিংক কপি হয়েছে' : 'Profile link copied') : (isBn ? 'প্রোফাইল শেয়ার করুন' : 'Share profile')}
              title={copiedProfile ? (isBn ? 'লিংক কপি হয়েছে' : 'Copied') : (isBn ? 'শেয়ার করুন' : 'Share profile')}
              className="w-[46px] h-[46px] min-w-[46px] min-h-[46px] rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] flex items-center justify-center shadow-xs hover:border-[#315CFF] transition-all pm-touch active:scale-95 shrink-0 cursor-pointer"
            >
              {copiedProfile ? <Check className="h-4 w-4 text-[var(--pm-success)]" /> : <Share2 className="h-4 w-4" />}
            </button>

            <Link
              to="/settings"
              aria-label={isBn ? 'প্রোফাইল ও সেটিংস সম্পাদনা করুন' : 'Edit profile & settings'}
              title={isBn ? 'সেটিংস' : 'Settings'}
              className="w-[46px] h-[46px] min-w-[46px] min-h-[46px] rounded-full bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shadow-md hover:opacity-90 transition-all pm-touch active:scale-95 shrink-0"
            >
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        }
        stats={
          <div className="grid grid-cols-3 gap-2 py-3 px-3 sm:px-5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-center">
            <div className="flex flex-col items-center justify-center">
              <strong className="text-sm sm:text-base font-black text-[var(--pm-text)] font-mono tabular-nums">
                {userPosts.length}
              </strong>
              <span className="text-[11px] font-medium text-[var(--pm-muted)] mt-0.5">
                {isBn ? 'পোস্ট' : userPosts.length === 1 ? 'Post' : 'Posts'}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center border-x border-[var(--pm-border)]">
              <strong className="text-sm sm:text-base font-black text-[var(--pm-text)] font-mono tabular-nums">
                {userPhotos.length}
              </strong>
              <span className="text-[11px] font-medium text-[var(--pm-muted)] mt-0.5">
                {isBn ? 'ছবি' : 'Photos'}
              </span>
            </div>
            <div className="flex flex-col items-center justify-center">
              <strong className="text-sm sm:text-base font-black text-[var(--pm-text)] font-mono tabular-nums">
                {orders.length}
              </strong>
              <span className="text-[11px] font-medium text-[var(--pm-muted)] mt-0.5">
                {isBn ? 'অর্ডার' : 'Orders'}
              </span>
            </div>
          </div>
        }
        tabs={
          <div
            className="flex items-center justify-between sm:justify-start sm:gap-6 overflow-x-auto no-scrollbar pt-1"
            role="tablist"
            aria-label={isBn ? 'প্রোফাইল বিভাগ' : 'Profile sections'}
          >
            {profileTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] px-2 pb-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 relative transition-colors pm-touch ${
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
        }
      />

      {activeTab === 'posts' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(240px,0.85fr)_minmax(0,1.35fr)]">
          <aside className="space-y-4">
            <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 shadow-xs">
              <h2 className="text-base sm:text-lg font-bold text-[var(--pm-text)]">{isBn ? 'পরিচিতি' : 'Intro'}</h2>
              <p className="mt-2 text-xs sm:text-sm leading-6 text-[var(--pm-muted)]">
                {currentUser.bio || (isBn ? 'এখনও কোনো পরিচিতি যোগ করা হয়নি।' : 'No introduction added yet.')}
              </p>
              <div className="mt-4 space-y-3 border-t border-[var(--pm-border)] pt-4 text-xs sm:text-sm">
                {currentUser.location && (
                  <p className="flex items-center gap-2 text-[var(--pm-text)]">
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--pm-muted)]" />
                    <span>{currentUser.location}</span>
                  </p>
                )}
                {currentUser.profession && (
                  <p className="flex items-center gap-2 text-[var(--pm-text)]">
                    <Briefcase className="h-4 w-4 shrink-0 text-[var(--pm-muted)]" />
                    <span>{currentUser.profession}</span>
                  </p>
                )}
                {currentUser.education && (
                  <p className="flex items-center gap-2 text-[var(--pm-text)]">
                    <GraduationCap className="h-4 w-4 shrink-0 text-[var(--pm-muted)]" />
                    <span>{currentUser.education}</span>
                  </p>
                )}
                {currentUser.personalVerification?.status === 'verified' && (
                  <p className="flex items-center gap-2 text-[var(--pm-text)]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--pm-success)]" />
                    <span>{isBn ? 'পরিচয় যাচাই করা হয়েছে' : 'Identity verified'}</span>
                  </p>
                )}
              </div>
              {currentUser.skills && currentUser.skills.length > 0 && (
                <div className="mt-4 border-t border-[var(--pm-border)] pt-4">
                  <p className="text-xs text-[var(--pm-muted)] leading-relaxed">
                    {currentUser.skills.join(' · ')}
                  </p>
                </div>
              )}
            </section>

            {userPhotos.length > 0 && (
              <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base sm:text-lg font-bold text-[var(--pm-text)]">{isBn ? 'ছবি' : 'Photos'}</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('photos')}
                    className="text-xs sm:text-sm font-semibold text-[#315CFF] hover:underline"
                  >
                    {isBn ? 'সব দেখুন' : 'See all'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 overflow-hidden rounded-xl">
                  {userPhotos.slice(0, 6).map((post) => (
                    <img
                      key={post.id}
                      src={safeMediaSrc(post.mediaUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                      alt={isBn ? 'প্রোফাইল পোস্টের ছবি' : 'Profile post'}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                      }}
                      className="aspect-square w-full object-cover rounded-lg bg-[var(--pm-surface)]"
                    />
                  ))}
                </div>
              </section>
            )}
          </aside>

          <section className="space-y-4">
            <div className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] px-5 py-4 shadow-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[var(--pm-text)]">
                  {postScope === 'managed'
                    ? isBn ? 'ড্রাফট, নির্ধারিত ও আর্কাইভ' : 'Drafts, Scheduled & Archive'
                    : isBn ? 'পোস্ট' : 'Posts'}
                </h2>
                <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
                  {displayedPosts.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-[var(--pm-surface)] p-1 border border-[var(--pm-border)]">
                <button
                  type="button"
                  onClick={() => setPostScope('published')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    postScope === 'published'
                      ? 'bg-[#315CFF] text-white shadow-xs'
                      : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                  }`}
                >
                  {isBn ? 'প্রকাশিত' : 'Published'}
                </button>
                <button
                  type="button"
                  onClick={() => setPostScope('managed')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    postScope === 'managed'
                      ? 'bg-[#315CFF] text-white shadow-xs'
                      : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                  }`}
                >
                  {isBn ? 'ড্রাফট ও আর্কাইভ' : 'Drafts & Archive'}
                </button>
              </div>
            </div>
            {loadingManaged && postScope === 'managed' ? (
              <div className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-8 text-center text-xs text-[var(--pm-muted)]">
                {isBn ? 'লোড হচ্ছে...' : 'Loading content records...'}
              </div>
            ) : displayedPosts.length > 0 ? (
              displayedPosts.map((post) => (
                <div key={post.id} className="space-y-1.5">
                  {postScope === 'managed' && post.lifecycleStatus && (
                    <div className="flex items-center justify-between px-3 text-[11px] font-bold text-[var(--pm-muted)]">
                      <span className="uppercase tracking-wider">
                        Status: {post.lifecycleStatus}
                      </span>
                      {post.scheduledAt && (
                        <span>Scheduled: {new Date(post.scheduledAt).toLocaleString()}</span>
                      )}
                    </div>
                  )}
                  <FeedPostCard
                    post={post}
                    currentUser={currentUser}
                    isSaved={savedPostIds.includes(post.id)}
                    onReact={onReact}
                    onAddComment={onAddComment}
                    onToggleSave={onToggleSavedPost}
                    onAddToCart={onAddToCart}
                    commerceItems={commerceItems}
                    onLifecycleChanged={(cid, newStatus) => {
                      onContentLifecycleChanged?.(cid, newStatus);
                      setManagedContents((prev) =>
                        prev
                          .map((item) =>
                            item.id === cid || item.contentId === cid
                              ? { ...item, lifecycleStatus: newStatus as SocialPost['lifecycleStatus'] }
                              : item
                          )
                          .filter((item) => item.lifecycleStatus !== 'deleted')
                      );
                    }}
                    onContentUpdated={(updatedRaw) => {
                      onContentUpdated?.(updatedRaw);
                      if (updatedRaw && typeof updatedRaw === 'object') {
                        const updated = updatedRaw as SocialPost;
                        const matchId = updated.contentId || updated.id;
                        if (matchId) {
                          setManagedContents((prev) =>
                            prev.map((item) =>
                              item.id === matchId || item.contentId === matchId
                                ? { ...item, ...updated }
                                : item
                            )
                          );
                        }
                      }
                    }}
                  />
                </div>
              ))
            ) : (
              <div className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-8 text-center">
                <p className="text-sm text-[var(--pm-muted)]">
                  {postScope === 'managed'
                    ? isBn
                      ? 'আপনার কোনো ড্রাফট বা আর্কাইভ করা পোস্ট নেই।'
                      : 'No drafts, scheduled items, or archived content yet.'
                    : isBn
                    ? 'আপনার শেয়ার করা পোস্ট এখানে দেখা যাবে।'
                    : 'Posts you share will appear here.'}
                </p>
                <Link
                  to="/portal/social"
                  className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95"
                >
                  {isBn ? 'ফিডে যান' : 'Open feed'}
                </Link>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'products' && (
        <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--pm-text)]">
              {isBn ? 'আমার দোকানের পণ্য' : 'Store Products'}
            </h2>
            {currentUser.isVendor && (
              <Link
                to="/portal/vendor"
                className="text-xs font-bold text-[#315CFF] hover:underline"
              >
                {isBn ? 'সেলার ড্যাশবোর্ড' : 'Seller Central'}
              </Link>
            )}
          </div>
          {userProducts.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {userProducts.map((item) => (
                <Link
                  key={item.id}
                  to={`/hub/marketplace/product/${encodeURIComponent(item.id)}`}
                  className="group rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] overflow-hidden hover:border-[var(--pm-accent)]/50 transition-colors"
                >
                  <div className="aspect-square bg-[var(--pm-card)] overflow-hidden">
                    <img
                      src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-2.5 space-y-1">
                    <h3 className="text-xs font-bold text-[var(--pm-text)] line-clamp-2 min-h-[32px]">
                      {item.title}
                    </h3>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-black text-[var(--pm-accent)] tabular-nums">
                        ৳{item.price.toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-500 tabular-nums">
                        <Star className="w-3 h-3 fill-current" />
                        {item.rating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--pm-surface)] px-5 py-10 text-center space-y-3">
              <Package className="mx-auto h-8 w-8 text-[var(--pm-muted)]" />
              <p className="text-sm text-[var(--pm-muted)]">
                {isBn ? 'এখনো কোনো পণ্য তালিকাভুক্ত হয়নি।' : 'No store products listed yet.'}
              </p>
              <Link
                to="/portal/vendor"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95"
              >
                {isBn ? 'পণ্য যোগ করুন' : 'Open Seller Central'}
              </Link>
            </div>
          )}
        </section>
      )}

      {activeTab === 'about' && (
        <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 sm:p-6 shadow-xs">
          <div className="mb-4">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--pm-text)]">{isBn ? 'পরিচিতি' : 'About'}</h2>
          </div>
          <p className="max-w-3xl text-sm leading-6 text-[var(--pm-muted)]">
            {currentUser.bio || (isBn ? 'এখনও কোনো পরিচিতি যোগ করা হয়নি।' : 'No introduction added yet.')}
          </p>
          <dl className="mt-5 grid gap-4 border-t border-[var(--pm-border)] pt-5 sm:grid-cols-2">
            {[
              { label: isBn ? 'অবস্থান' : 'Location', value: currentUser.location },
              { label: isBn ? 'পেশা' : 'Work', value: currentUser.profession },
              { label: isBn ? 'শিক্ষা' : 'Education', value: currentUser.education },
              { label: isBn ? 'অ্যাকাউন্ট' : 'Account type', value: currentUser.role },
            ]
              .filter((item) => item.value)
              .map((item) => (
                <div key={item.label}>
                  <dt className="text-xs font-semibold text-[var(--pm-muted)]">{item.label}</dt>
                  <dd className="mt-1 text-sm font-medium text-[var(--pm-text)]">{item.value}</dd>
                </div>
              ))}
          </dl>
          {currentUser.skills && currentUser.skills.length > 0 && (
            <div className="mt-5 border-t border-[var(--pm-border)] pt-5">
              <h3 className="text-sm font-semibold text-[var(--pm-text)]">{isBn ? 'দক্ষতা ও আগ্রহ' : 'Skills & interests'}</h3>
              <p className="mt-2 text-sm text-[var(--pm-muted)] leading-relaxed">
                {currentUser.skills.join(' · ')}
              </p>
            </div>
          )}
        </section>
      )}

      {activeTab === 'photos' && (
        <section className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-6 shadow-xs">
          <h2 className="mb-4 text-lg sm:text-xl font-bold text-[var(--pm-text)]">{isBn ? 'ছবি' : 'Photos'}</h2>
          {userPhotos.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {userPhotos.map((post) => (
                <figure key={post.id} className="overflow-hidden rounded-xl bg-[var(--pm-surface)]">
                  <img
                    src={safeMediaSrc(post.mediaUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                    alt={post.content}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                    }}
                    className="aspect-square w-full object-cover"
                  />
                </figure>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--pm-surface)] px-5 py-10 text-center">
              <ImageIcon className="mx-auto h-8 w-8 text-[var(--pm-muted)]" />
              <p className="mt-3 text-sm text-[var(--pm-muted)]">
                {isBn ? 'এখনও কোনো ছবি শেয়ার করা হয়নি।' : 'No photos shared yet.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('posts')}
                className="mt-3 text-sm font-semibold text-[#315CFF] hover:underline"
              >
                {isBn ? 'পোস্টে ফিরুন' : 'Back to posts'}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Recharts Spending & Order History Analytics */}
      {activeTab === 'analytics' && (
        <ProfileSectionBoundary
          fallback={
            <section role="alert" className="rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-6 text-center">
              <BarChart2 className="mx-auto h-8 w-8 text-[var(--pm-muted)]" />
              <h2 className="mt-3 text-base font-semibold text-[var(--pm-text)]">
                {isBn ? 'ইনসাইটস লোড করা যায়নি' : 'Insights could not be loaded'}
              </h2>
              <p className="mt-1 text-sm text-[var(--pm-muted)]">
                {isBn ? 'আপনার প্রোফাইলের অন্য অংশগুলো ব্যবহার করতে পারবেন।' : 'Your profile is still available while this section is unavailable.'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('posts')}
                className="mt-4 min-h-10 rounded-full bg-[var(--pm-surface)] px-5 text-sm font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]"
              >
                {isBn ? 'প্রোফাইলে ফিরুন' : 'Back to profile'}
              </button>
            </section>
          }
        >
          <React.Suspense
            fallback={
              <div role="status" aria-label={isBn ? 'ইনসাইটস লোড হচ্ছে' : 'Loading insights'} className="space-y-4">
                <span className="sr-only">{isBn ? 'ইনসাইটস লোড হচ্ছে' : 'Loading insights'}</span>
                <div className="h-28 animate-pulse rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] motion-reduce:animate-none" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="h-64 animate-pulse rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] motion-reduce:animate-none" />
                  <div className="h-64 animate-pulse rounded-[24px] border border-[var(--pm-border)] bg-[var(--pm-card)] motion-reduce:animate-none" />
                </div>
              </div>
            }
          >
            <SpendingAnalyticsDashboard orders={orders} />
          </React.Suspense>
        </ProfileSectionBoundary>
      )}

      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {bookings.length > 0 ? (
            bookings.map((booking) => (
              <div key={booking.id} className="bg-[var(--pm-card)] border border-[var(--pm-border)] rounded-[24px] p-5 space-y-3 shadow-xs">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--pm-border)] pb-3">
                  <div>
                    <span className="text-[11px] font-bold text-[var(--pm-success)] font-mono tabular-nums">
                      {isBn ? `বুকিং #${booking.id}` : `Booking #${booking.id}`}
                    </span>
                    <h4 className="text-sm font-bold text-[var(--pm-text)]">{booking.serviceTitle}</h4>
                  </div>
                  <span className="text-xs font-bold text-[var(--pm-accent)] capitalize">
                    {booking.status}
                  </span>
                </div>
                <div className="text-xs text-[var(--pm-muted)] space-y-1">
                  <p>
                    {isBn ? 'সার্ভিস প্রোভাইডার:' : 'Provider:'}{' '}
                    <strong className="text-[var(--pm-text)]">{booking.providerName}</strong>
                  </p>
                  <p>
                    {isBn ? 'সময়সূচি:' : 'Schedule:'}{' '}
                    <strong className="text-[var(--pm-text)]">
                      {booking.date} · {booking.timeSlot}
                    </strong>
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-[var(--pm-card)] border border-[var(--pm-border)] rounded-[24px] p-10 text-center space-y-3 shadow-xs">
              <Wrench className="w-9 h-9 text-[var(--pm-muted)] mx-auto opacity-75" />
              <p className="text-[var(--pm-muted)] text-sm font-medium">
                {isBn
                  ? 'এখনো কোনো সার্ভিস বুকিং নেই। কাছাকাছি সেবাগুলো দেখুন।'
                  : 'No service bookings yet. Explore nearby services.'}
              </p>
              <Link
                to="/hub/services"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95"
              >
                {isBn ? 'সার্ভিস দেখুন' : 'Browse services'}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
