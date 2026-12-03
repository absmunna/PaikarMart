import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type {
  AppNotification,
  CommerceItem,
  Order,
  PortalTab,
  PostType,
  ReactionType,
  ServiceBooking,
  SocialPost,
  Story,
  StoryReactionType,
  TaggedProduct,
  CitizenPostCategory,
  User,
} from '@/types';
import type { PortalFilterType } from '@/features/marketplace';
import type { SettingsSectionId } from '@/portals/utilities/settings-center';
import { AuthGuard } from '@/app/guards/AuthGuard';
import { RoleGuard } from '@/app/guards/RoleGuard';
import { ROUTE_PATHS } from '@/app/router/routeIds';
import {
  HubDirectorySkeleton,
  NotificationsListSkeleton,
  OrdersListSkeleton,
  PortalSkeleton,
  ProfileViewSkeleton,
  RouteCenterSkeleton,
  WalletViewSkeleton,
} from '@/design-system/components';
import { ComingSoonNotice } from '@/components/shared/ComingSoonNotice';
import { getComingSoonFeature } from '@/app/router/featureAvailability';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const reloadKey = 'paikarmart_chunk_retry_once';
    try {
      const mod = await importer();
      try {
        sessionStorage.removeItem(reloadKey);
      } catch {
        // ignore storage restrictions
      }
      return mod;
    } catch (error) {
      let alreadyRetried = false;
      try {
        alreadyRetried = sessionStorage.getItem(reloadKey) === '1';
      } catch {
        alreadyRetried = false;
      }

      if (!alreadyRetried) {
        try {
          sessionStorage.setItem(reloadKey, '1');
          if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map((r) => r.unregister()));
          }
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          }
        } catch {
          // ignore cleanup errors
        }
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    }
  });
}

// Lazy-loaded Domain-Grouped Portal Modules
const SocialPortal = lazyWithRetry(() => import('@/portals/community/social-feed').then((m) => ({ default: m.SocialPortal })));
const PostDetailsPage = lazyWithRetry(() => import('@/portals/community/social-feed').then((m) => ({ default: m.PostDetailsPage })));
const ExplorePortal = lazyWithRetry(() => import('@/portals/utilities/explore').then((m) => ({ default: m.ExplorePortal })));
const MarketplaceHub = lazyWithRetry(() => import('@/hubs/marketplace-hub').then((m) => ({ default: m.MarketplaceHub })));
const WholesalePortal = lazyWithRetry(() => import('@/portals/marketplaces/wholesale').then((m) => ({ default: m.WholesalePortal })));
const ServicesHub = lazyWithRetry(() => import('@/hubs/services-hub').then((m) => ({ default: m.ServicesHub })));
const CommunityHub = lazyWithRetry(() => import('@/hubs/community-hub').then((m) => ({ default: m.CommunityHub })));
const UtilityHub = lazyWithRetry(() => import('@/hubs/utility-hub').then((m) => ({ default: m.UtilityHub })));
const TransitPortal = lazyWithRetry(() => import('@/portals/logistics/transit-logistics').then((m) => ({ default: m.TransitPortal })));
const CreatorPortal = lazyWithRetry(() => import('@/portals/community/creator-studio').then((m) => ({ default: m.CreatorPortal })));
const SellerCentralPortal = lazyWithRetry(() => import('@/portals/utilities/seller-central').then((m) => ({ default: m.SellerCentralPortal })));
const SellerInventoryPage = lazyWithRetry(() => import('@/portals/utilities/seller-central').then((m) => ({ default: m.SellerInventoryPage })));
const ProfilePortal = lazyWithRetry(() =>
  import('@/portals/utilities/user-profile/pages/ProfilePortal').then((m) => ({ default: m.ProfilePortal }))
);
const PublicStorefrontPage = lazyWithRetry(() =>
  import('@/portals/utilities/user-profile/pages/PublicStorefrontPage').then((m) => ({ default: m.PublicStorefrontPage }))
);
const NotificationsPortal = lazyWithRetry(() => import('@/portals/utilities/notifications-center').then((m) => ({ default: m.NotificationsPortal })));
const OrdersPortal = lazyWithRetry(() => import('@/portals/utilities/orders-hub').then((m) => ({ default: m.OrdersPortal })));
const WalletPortal = lazyWithRetry(() => import('@/portals/utilities/wallet').then((m) => ({ default: m.WalletPortal })));
const UserGuidePortal = lazyWithRetry(() => import('@/portals/utilities/guide').then((m) => ({ default: m.UserGuidePortal })));
const ProductDetailsLanding = lazyWithRetry(() => import('@/portals/marketplaces/retail').then((m) => ({ default: m.ProductDetailsLanding })));
const SettingsPortal = lazyWithRetry(() =>
  import('@/portals/utilities/settings-center').then((m) => ({ default: m.SettingsPortal }))
);
const MyAccountSettingsPage = lazyWithRetry(() =>
  import('@/portals/utilities/settings-center').then((m) => ({ default: m.MyAccountSettingsPage }))
);
const MessagesPortal = lazyWithRetry(() => import('@/portals/community/messages').then((m) => ({ default: m.MessagesPortal })));
const DemandBoardPortal = lazyWithRetry(() =>
  import('@/portals/shared/demand-board').then((m) => ({ default: m.DemandBoardPortal }))
);
const NearbyRadarPortal = lazyWithRetry(() =>
  import('@/portals/shared/nearby-radar').then((m) => ({ default: m.NearbyRadarPortal }))
);
const WishlistPortal = lazyWithRetry(() =>
  import('@/portals/marketplaces/wishlist').then((m) => ({ default: m.WishlistPortal }))
);
const AiMapsStudioPortal = lazyWithRetry(() =>
  import('@/portals/utilities/ai-maps-studio').then((m) => ({ default: m.AiMapsStudioPortal }))
);

export interface AppRouteManifestProps {
  currentTab: PortalTab;
  defaultRootRoute?: string;
  currentUser: User;
  setCurrentUser: React.Dispatch<React.SetStateAction<User>>;
  posts: SocialPost[];
  savedPostIds: string[];
  filteredPosts: SocialPost[];
  commerceItems: CommerceItem[];
  isCatalogLoading?: boolean;
  catalogNotice?: string | null;
  isFeedLoading?: boolean;
  isNotificationsLoading?: boolean;
  isAuthLoading?: boolean;
  orders: Order[];
  bookings: ServiceBooking[];
  notifications: AppNotification[];
  unreadNotificationsCount?: number;
  searchQuery: string;
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  appliedPromoCode: string;
  activePortalFilter: PortalFilterType;
  selectedSubCategory: string;
  activeCommerceChildPortalId: string;
  activeServicePortalId: string;
  activeLogisticsSubPortal: 'ride' | 'courier' | 'cargo' | 'fleet';
  initialSettingsSection: SettingsSectionId;
  setCurrentTab: (tab: PortalTab) => void;
  navigate: (to: string) => void;
  onOpenCloudGuide: () => void;
  onOpenWallet: () => void;
  onOpenNotifications: () => void;
  onOpenAuthModal: (tab?: 'login' | 'register') => void;
  onOpenSuperAdminModal: () => void;
  onOpenVendorModal: () => void;
  onOpenSettingsPortal: (section?: SettingsSectionId) => void;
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
  onUniversalContentCreated?: (created: unknown) => void;
  onContentLifecycleChanged?: (contentId: string, newStatus: string) => void;
  onContentUpdated?: (updatedItem: unknown) => void;
  onReactToPost: (postId: string, reaction: ReactionType) => void;
  stories?: Story[];
  onReactToStory?: (storyId: string, reaction: StoryReactionType) => void;
  onAddComment: (postId: string, commentText: string) => void;
  onAddPostReview?: (postId: string, rating: number, comment: string) => void;
  onAddPostQuestion?: (postId: string, question: string) => void;
  onAnswerPostQuestion?: (postId: string, questionId: string, answer: string) => void;
  onAddPostBid?: (
    postId: string,
    payload: { amountBdt?: number; deliveryEta?: string; comment: string }
  ) => void;
  onToggleSavedPost: (postId: string) => void;
  onAddToCart: (product: CommerceItem, quantity?: number, isWholesale?: boolean, specialInstructions?: string) => void;
  onBuyNow: (product: CommerceItem, quantity?: number, isWholesale?: boolean, specialInstructions?: string) => void;
  onSelectVoucher: (code: string) => void;
  onOrderPlaced: (newOrder: Order) => void;
  onUpdateOrder: (updatedOrder: Order) => void;
  onReorderOrder: (newOrder: Order) => void;
  onBookService: (bookingData: Omit<ServiceBooking, 'id' | 'status'>) => void;
  onDeductBalance: (amount: number) => boolean;
  onAddNewProduct: (newProductData: Omit<CommerceItem, 'id' | 'rating' | 'reviewsCount'>) => void;
  onCreatePromoPost: (product: CommerceItem) => void;
  onMarkNotificationAsRead: (id: string) => void;
  onMarkAllNotificationsAsRead: () => void;
  onClearAllNotifications: () => void;
}

export const AppRouteManifest: React.FC<AppRouteManifestProps> = ({
  currentTab,
  defaultRootRoute = ROUTE_PATHS.SOCIAL,
  currentUser,
  setCurrentUser,
  posts,
  savedPostIds,
  filteredPosts,
  commerceItems,
  isCatalogLoading = false,
  catalogNotice = null,
  isFeedLoading = false,
  isNotificationsLoading = false,
  isAuthLoading = false,
  orders,
  bookings,
  notifications,
  unreadNotificationsCount = 0,
  searchQuery,
  setSearchQuery,
  appliedPromoCode,
  activePortalFilter,
  selectedSubCategory,
  activeCommerceChildPortalId,
  activeServicePortalId,
  activeLogisticsSubPortal,
  initialSettingsSection,
  setCurrentTab,
  navigate,
  onOpenCloudGuide,
  onOpenWallet,
  onOpenNotifications,
  onOpenAuthModal,
  onOpenSuperAdminModal,
  onOpenVendorModal,
  onOpenSettingsPortal,
  onCreatePost,
  onUniversalContentCreated,
  onContentLifecycleChanged,
  onContentUpdated,
  onReactToPost,
  stories,
  onReactToStory,
  onAddComment,
  onAddPostReview,
  onAddPostQuestion,
  onAnswerPostQuestion,
  onAddPostBid,
  onToggleSavedPost,
  onAddToCart,
  onBuyNow,
  onSelectVoucher,
  onOrderPlaced,
  onUpdateOrder,
  onReorderOrder,
  onBookService,
  onDeductBalance,
  onAddNewProduct,
  onCreatePromoPost,
  onMarkNotificationAsRead,
  onMarkAllNotificationsAsRead,
  onClearAllNotifications,
}) => {
  const location = useLocation();
  const comingSoonFeature = getComingSoonFeature(location.pathname);
  if (comingSoonFeature) {
    return <ComingSoonNotice featureName={comingSoonFeature} />;
  }

  return (
    <React.Suspense
      fallback={
        <RouteCenterSkeleton pathname={location.pathname} currentTab={currentTab} />
      }
    >
      <Routes>
        <Route path={ROUTE_PATHS.ROOT} element={<Navigate to={defaultRootRoute} replace />} />

        <Route
          path={ROUTE_PATHS.EXPLORE}
          element={
            <ExplorePortal
              currentUser={currentUser}
              onSelectTab={setCurrentTab}
              onOpenWallet={onOpenWallet}
              onOpenCloudGuide={onOpenCloudGuide}
              onQuickSearch={(q) => setSearchQuery(q)}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.SOCIAL}
          element={
            <SocialPortal
              currentUser={currentUser}
              posts={filteredPosts}
              stories={stories}
              savedPostIds={savedPostIds}
              commerceItems={commerceItems}
              isLoading={isFeedLoading}
              onCreatePost={onCreatePost}
              onUniversalContentCreated={onUniversalContentCreated}
              onContentLifecycleChanged={onContentLifecycleChanged}
              onContentUpdated={onContentUpdated}
              onReactToPost={onReactToPost}
              onReactToStory={onReactToStory}
              onAddComment={onAddComment}
              onToggleSavedPost={onToggleSavedPost}
              onAddToCart={(item) => onAddToCart(item, 1, item.type === 'wholesale')}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.POST_DETAILS}
          element={
            <PostDetailsPage
              posts={posts}
              commerceItems={commerceItems}
              currentUser={currentUser}
              savedPostIds={savedPostIds}
              onReact={onReactToPost}
              onAddComment={onAddComment}
              onAddPostReview={onAddPostReview ?? (() => {})}
              onAddPostQuestion={onAddPostQuestion ?? (() => {})}
              onAnswerPostQuestion={onAnswerPostQuestion ?? (() => {})}
              onAddPostBid={onAddPostBid ?? (() => {})}
              onToggleSave={onToggleSavedPost}
              onAddToCart={(item, qty = 1, isWholesale = item.type === 'wholesale') =>
                onAddToCart(item, qty, isWholesale)
              }
              onBuyNow={(item, qty = 1, isWholesale = item.type === 'wholesale') =>
                onBuyNow(item, qty, isWholesale)
              }
            />
          }
        />

        <Route
          path={ROUTE_PATHS.MARKETPLACE_HUB}
          element={
            <MarketplaceHub
              items={commerceItems}
              isLoading={isCatalogLoading}
              catalogNotice={catalogNotice}
              onAddToCart={onAddToCart}
              onBuyNow={onBuyNow}
              onSelectTab={setCurrentTab}
              currentUser={currentUser}
              appliedVoucherCode={appliedPromoCode}
              externalSearchQuery={searchQuery}
              externalActivePortal={activePortalFilter}
              externalSubCategory={selectedSubCategory}
              externalChildPortalId={activeCommerceChildPortalId}
              onSelectVoucher={onSelectVoucher}
              onOrderPlaced={onOrderPlaced}
            />
          }
        />

        <Route path={ROUTE_PATHS.MARKETPLACE_LEGACY} element={<Navigate to={ROUTE_PATHS.MARKETPLACE_HUB} replace />} />

        <Route
          path={ROUTE_PATHS.WHOLESALE}
          element={
            <WholesalePortal
              items={commerceItems}
              isLoading={isCatalogLoading}
              currentUser={currentUser}
              onAddToCart={onAddToCart}
              onBuyNow={onBuyNow}
              onSelectTab={setCurrentTab}
              externalSearchQuery={searchQuery}
              externalSubCategory={selectedSubCategory}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.PRODUCT_DETAILS}
          element={
            <ProductDetailsLanding
              currentUser={currentUser}
              commerceItems={commerceItems}
              onAddToCart={onAddToCart}
              onBuyNow={onBuyNow}
              isLoading={isCatalogLoading}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.PRODUCT_DETAILS_LEGACY}
          element={<Navigate to={ROUTE_PATHS.PRODUCT_DETAILS} replace />}
        />

        <Route
          path={ROUTE_PATHS.SERVICES_HUB}
          element={
            <ServicesHub
              items={commerceItems}
              activePortalId={activeServicePortalId}
              externalSearchQuery={searchQuery}
              externalSubCategory={selectedSubCategory}
              onBookService={onBookService}
              bookings={bookings}
              currentUser={currentUser}
              onDeductBalance={onDeductBalance}
            />
          }
        />

        <Route path={ROUTE_PATHS.SERVICES_LEGACY} element={<Navigate to={ROUTE_PATHS.SERVICES_HUB} replace />} />

        <Route
          path={ROUTE_PATHS.TRANSIT}
          element={
            <TransitPortal
              rideItems={commerceItems.filter((i) => i.type === 'rides')}
              currentUser={currentUser}
              initialSubPortal={activeLogisticsSubPortal}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.CREATOR}
          element={
            <CreatorPortal
              currentUser={currentUser}
              onDeductBalance={onDeductBalance}
              commerceItems={commerceItems}
              onAddToCart={(item) => onAddToCart(item, 1, item.tradeMode === 'wholesale')}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.COMMUNITY_HUB}
          element={
            <CommunityHub
              currentUser={currentUser}
              posts={filteredPosts}
              stories={stories}
              savedPostIds={savedPostIds}
              commerceItems={commerceItems}
              isLoading={isFeedLoading}
              onCreatePost={onCreatePost}
              onUniversalContentCreated={onUniversalContentCreated}
              onReactToPost={onReactToPost}
              onReactToStory={onReactToStory}
              onAddComment={onAddComment}
              onToggleSavedPost={onToggleSavedPost}
              onAddToCart={(item) => onAddToCart(item, 1, item.type === 'wholesale')}
              onDeductBalance={onDeductBalance}
              onSelectTab={setCurrentTab}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.UTILITY_HUB}
          element={
            <UtilityHub
              currentUser={currentUser}
              orders={orders}
              unreadNotificationsCount={notifications.filter((n) => !n.read).length}
              onSelectTab={setCurrentTab}
              onOpenWallet={onOpenWallet}
              onOpenNotifications={onOpenNotifications}
              onOpenCloudGuide={onOpenCloudGuide}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.SELLER_INVENTORY}
          element={
            isAuthLoading ? (
              <HubDirectorySkeleton />
            ) : (
              <RoleGuard
                currentUser={currentUser}
                requiredMode="seller"
                onNavigateHome={() => navigate(ROUTE_PATHS.SOCIAL)}
              >
                {currentUser.vendorProfile && (
                  <SellerInventoryPage
                    products={commerceItems}
                    storeId={currentUser.vendorProfile.id}
                    storeName={currentUser.vendorProfile.storeName}
                    onAddNewProduct={onAddNewProduct}
                    onCreatePromoPost={onCreatePromoPost}
                  />
                )}
              </RoleGuard>
            )
          }
        />

        <Route
          path={ROUTE_PATHS.SELLER}
          element={
            isAuthLoading ? (
              <HubDirectorySkeleton />
            ) : (
              <RoleGuard
                currentUser={currentUser}
                requiredMode="seller"
                onNavigateHome={() => navigate(ROUTE_PATHS.SOCIAL)}
              >
                {currentUser.vendorProfile && (
                  <SellerCentralPortal
                    vendorProfile={currentUser.vendorProfile}
                    currentUser={currentUser}
                    products={commerceItems}
                    bookings={bookings}
                    onAddNewProduct={onAddNewProduct}
                    onCreatePromoPost={onCreatePromoPost}
                    onSelectTab={setCurrentTab}
                  />
                )}
              </RoleGuard>
            )
          }
        />

        <Route
          path={ROUTE_PATHS.PUBLIC_HANDLE}
          element={
            <PublicStorefrontPage
              commerceItems={commerceItems}
              posts={posts}
              savedPostIds={savedPostIds}
              currentUser={currentUser}
              onAddToCart={onAddToCart}
              onBookService={onBookService}
              onReact={onReactToPost}
              onAddComment={onAddComment}
              onToggleSavedPost={onToggleSavedPost}
              onDeductBalance={onDeductBalance}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.PUBLIC_STORE}
          element={
            <PublicStorefrontPage
              commerceItems={commerceItems}
              posts={posts}
              savedPostIds={savedPostIds}
              currentUser={currentUser}
              onAddToCart={onAddToCart}
              onBookService={onBookService}
              onReact={onReactToPost}
              onAddComment={onAddComment}
              onToggleSavedPost={onToggleSavedPost}
              onDeductBalance={onDeductBalance}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.PROFILE}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<ProfileViewSkeleton />}
            >
              <ProfilePortal
                currentUser={currentUser}
                posts={posts}
                savedPostIds={savedPostIds}
                orders={orders}
                bookings={bookings}
                onReact={onReactToPost}
                onAddComment={onAddComment}
                onToggleSavedPost={onToggleSavedPost}
                onAddToCart={onAddToCart}
                commerceItems={commerceItems}
                onContentLifecycleChanged={onContentLifecycleChanged}
                onContentUpdated={onContentUpdated}
              />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.NOTIFICATIONS}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<NotificationsListSkeleton />}
            >
              <NotificationsPortal
                notifications={notifications}
                onMarkAsRead={onMarkNotificationAsRead}
                onMarkAllAsRead={onMarkAllNotificationsAsRead}
                onClearAll={onClearAllNotifications}
                onSelectTab={setCurrentTab}
              />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.ORDERS}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<OrdersListSkeleton />}
            >
              <OrdersPortal
                currentUser={currentUser}
                orders={orders}
                onUpdateOrder={onUpdateOrder}
                onReorderOrder={onReorderOrder}
                onSelectTab={setCurrentTab}
              />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.WALLET}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<WalletViewSkeleton />}
            >
              <WalletPortal
                currentUser={currentUser}
                onUpdateUser={setCurrentUser}
                onSelectTab={setCurrentTab}
              />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.MESSAGES}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<PortalSkeleton />}
            >
              <MessagesPortal onClose={() => navigate(ROUTE_PATHS.SOCIAL)} />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.GUIDE}
          element={
            <UserGuidePortal
              onSelectTab={setCurrentTab}
              isVendor={currentUser.isVendor}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.ACCOUNT}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<HubDirectorySkeleton />}
            >
              <MyAccountSettingsPage
                currentUser={currentUser}
                onUpdateUser={setCurrentUser}
                onSelectTab={setCurrentTab}
                onOpenNotifications={onOpenNotifications}
                onOpenSettingsPortal={onOpenSettingsPortal}
                unreadNotificationsCount={unreadNotificationsCount}
              />
            </AuthGuard>
          }
        />

        <Route
          path={`${ROUTE_PATHS.ACCOUNT}/:section`}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<HubDirectorySkeleton />}
            >
              <MyAccountSettingsPage
                currentUser={currentUser}
                onUpdateUser={setCurrentUser}
                onSelectTab={setCurrentTab}
                onOpenNotifications={onOpenNotifications}
                onOpenSettingsPortal={onOpenSettingsPortal}
                unreadNotificationsCount={unreadNotificationsCount}
              />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.SETTINGS}
          element={
            <AuthGuard
              onOpenAuthModal={onOpenAuthModal}
              fallback={<HubDirectorySkeleton />}
            >
              <SettingsPortal
                initialSection={initialSettingsSection}
                onSelectTab={setCurrentTab}
                currentUser={currentUser}
                onUpdateUser={setCurrentUser}
                onClose={() => navigate(ROUTE_PATHS.SOCIAL)}
              />
            </AuthGuard>
          }
        />

        <Route
          path={ROUTE_PATHS.DEMAND}
          element={
            <DemandBoardPortal
              currentUser={currentUser}
              onSelectTab={setCurrentTab}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.NEARBY}
          element={
            <NearbyRadarPortal
              currentUser={currentUser}
              commerceItems={commerceItems}
              onAddToCart={(item, qty, isWholesale) => onAddToCart(item, qty, isWholesale)}
              onBookService={onBookService}
              onSelectTab={setCurrentTab}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.WISHLIST}
          element={
            <WishlistPortal
              onAddToCart={onAddToCart}
              onBuyNow={onBuyNow}
              onSelectTab={setCurrentTab}
              posts={posts}
              savedPostIds={savedPostIds}
              onToggleSavedPost={onToggleSavedPost}
            />
          }
        />

        <Route
          path={ROUTE_PATHS.AI_STUDIO}
          element={
            <AiMapsStudioPortal
              currentUser={currentUser}
            />
          }
        />

        <Route path="*" element={<Navigate to={defaultRootRoute} replace />} />
      </Routes>
    </React.Suspense>
  );
};
