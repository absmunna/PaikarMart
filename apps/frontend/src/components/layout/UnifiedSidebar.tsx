import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  Cloud,
  CreditCard,
  Flag,
  Globe,
  Heart,
  HelpCircle,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  Plus,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  User as UserIcon,
  Video,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { CommerceItem, PortalTab, SettingsSectionId, SocialPost, User } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useLocationSettings } from '@/contexts/LocationContext';
import { formatAdministrativeArea } from '@/utils/administrativeArea';
import { useAuth } from '@/features/auth';
import { useWishlist } from '@/features/marketplace/hooks/useWishlist';
import {
  deriveLiveCatalogShortcuts,
  useFollowedShortcuts,
} from '@/features/social/hooks/useFollowedShortcuts';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';
import { ROUTE_PATHS } from '@/shared/constants/routes';
import { LogoutConfirmDialog } from '@/portals/utilities/settings-center/components/account-settings/LogoutConfirmDialog';
import {
  buildAccountSectionUrl,
  resolveAccountSection,
} from '@/portals/utilities/settings-center/accountSectionRouting';
import {
  SidebarQuickViewModal,
  type QuickViewShortcutCandidate,
} from '@/components/layout/SidebarQuickViewModal';

export interface UnifiedSidebarProps {
  mode: 'desktop' | 'drawer';
  isOpen?: boolean;
  onClose?: () => void;
  currentTab?: PortalTab;
  onSelectTab: (tab: PortalTab) => void;
  currentUser: User;
  onOpenVendorModal: () => void;
  onOpenCloudGuide: () => void;
  onOpenSettingsPortal?: (section?: SettingsSectionId) => void;
  onOpenSuperAdminModal?: () => void;
  onOpenSellerInventory?: () => void;
  onOpenSellerOrders?: () => void;
  onOpenLocationModal?: () => void;
  onOpenAuthModal?: (tab?: 'login' | 'register') => void;
  onQuickFilter?: (query: string, targetTab?: PortalTab) => void;
  cartCount?: number;
  ordersCount?: number;
  savedPostsCount?: number;
  unreadNotificationsCount?: number;
  commerceItems?: CommerceItem[];
  posts?: SocialPost[];
  onOpenCart?: () => void;
  onOpenWallet?: () => void;
  onOpenNotifications?: () => void;
}

interface AccessibleBusinessEntry {
  id: string;
  name: string;
  kindLabel: string;
  logoUrl?: string;
  isService: boolean;
  isOrg?: boolean;
  isOwnerStore: boolean;
  canEnterSeller: boolean;
  storeRoute: string;
}

export const UnifiedSidebar: React.FC<UnifiedSidebarProps> = ({
  mode,
  isOpen = true,
  onClose,
  currentTab = 'feed',
  onSelectTab,
  currentUser,
  onOpenVendorModal,
  onOpenCloudGuide,
  onOpenSettingsPortal,
  onOpenSuperAdminModal,
  onOpenSellerInventory,
  onOpenSellerOrders,
  onOpenLocationModal,
  onOpenAuthModal,
  cartCount = 0,
  ordersCount = 0,
  savedPostsCount = 0,
  unreadNotificationsCount = 0,
  commerceItems = [],
  posts = [],
  onOpenCart,
  onOpenWallet,
  onOpenNotifications,
}) => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { language, setLanguage } = useLanguage();
  const { themeMode, setThemeMode, presets } = useTheme();
  const { activeLocation, activeArea, detectLiveLocation, isLocating } = useLocationSettings();
  const {
    firebaseUser,
    signOut,
    vendorDelegates,
    hasPaikarMartAccess,
    paikarMartProfile,
    activeProfileMode,
    switchProfileMode,
  } = useAuth();
  const { wishlistCount } = useWishlist();
  const { followedShortcuts, isFollowed, toggleFollow } = useFollowedShortcuts();

  const isBn = language === 'bn';
  const pathAccountSection = pathname.startsWith(`${ROUTE_PATHS.ACCOUNT}/`)
    ? pathname.slice(ROUTE_PATHS.ACCOUNT.length + 1).split('/')[0]
    : undefined;
  const activeAccountSection =
    currentTab === 'account'
      ? resolveAccountSection(new URLSearchParams(search).get('section'), pathAccountSection)
      : 'overview';
  const locationSummary =
    formatAdministrativeArea(activeArea, isBn) || activeLocation?.trim() || 'Dhaka, Bangladesh';

  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showBusinessAccessList, setShowBusinessAccessList] = useState(true);
  const [showAllUtilities, setShowAllUtilities] = useState(false);
  const [quickViewTarget, setQuickViewTarget] = useState<QuickViewShortcutCandidate | null>(null);
  const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
  const [brokenLogoMap, setBrokenLogoMap] = useState<Record<string, boolean>>({});

  // Collapsible bottom accordion states (closed by default, expandable on tap)
  const [openSections, setOpenSections] = useState<{
    account: boolean;
    business: boolean;
    preferences: boolean;
    help: boolean;
  }>({
    account: false,
    business: false,
    preferences: false,
    help: false,
  });

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [section]: !prev[section] }));
  };

  // Close on Escape key when drawer is open
  React.useEffect(() => {
    if (mode !== 'drawer' || !isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isQuickViewOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, isOpen, isQuickViewOpen, onClose]);

  const accessibleBusinesses = useMemo<AccessibleBusinessEntry[]>(() => {
    if (!firebaseUser) return [];
    const seen = new Set<string>();
    const entries: AccessibleBusinessEntry[] = [];

    const pushVendor = (
      vp: NonNullable<User['vendorProfile']>,
      isOwnerStore: boolean,
      roleHint?: string
    ) => {
      if (!vp?.id || seen.has(vp.id)) return;
      seen.add(vp.id);
      const isService =
        vp.category === 'services' || Boolean(vp.activeRoles?.includes('service_provider'));
      const kindLabel = roleHint
        ? roleHint
        : isService
          ? isBn
            ? 'সার্ভিস স্টোর'
            : 'Service Store'
          : vp.category === 'wholesale'
            ? isBn
              ? 'হোলসেল শপ'
              : 'Wholesale Shop'
            : isBn
              ? 'শপ স্টোর'
              : 'Shop Store';
      entries.push({
        id: vp.id,
        name: vp.storeName,
        kindLabel,
        logoUrl: vp.bannerUrl,
        isService,
        isOwnerStore,
        canEnterSeller: Boolean(currentUser.isVendor && isOwnerStore),
        storeRoute: `/store/${encodeURIComponent(vp.id)}`,
      });
    };

    if (currentUser.vendorProfile) {
      pushVendor(currentUser.vendorProfile, true);
    }
    if (Array.isArray(currentUser.vendorProfiles)) {
      currentUser.vendorProfiles.forEach((vp) => pushVendor(vp, true));
    }

    const userEmail = firebaseUser.email?.trim().toLowerCase();
    if (userEmail && Array.isArray(vendorDelegates)) {
      vendorDelegates
        .filter((d) => d.status === 'active' && d.email.trim().toLowerCase() === userEmail)
        .forEach((delegate) => {
          if (seen.has(delegate.vendorId)) return;
          seen.add(delegate.vendorId);
          entries.push({
            id: delegate.vendorId,
            name: delegate.vendorName,
            kindLabel: isBn
              ? `টিম অ্যাক্সেস (${delegate.pageRole})`
              : `Team access · ${delegate.pageRole}`,
            isService: false,
            isOwnerStore: false,
            canEnterSeller: false,
            storeRoute: `/store/${encodeURIComponent(delegate.vendorId)}`,
          });
        });
    }

    if (hasPaikarMartAccess && paikarMartProfile?.id && !seen.has(paikarMartProfile.id)) {
      seen.add(paikarMartProfile.id);
      entries.push({
        id: paikarMartProfile.id,
        name: paikarMartProfile.name || 'PaikarMart',
        kindLabel: isBn ? 'অর্গানাইজেশন পেজ' : 'Organization',
        logoUrl: paikarMartProfile.avatar,
        isService: false,
        isOrg: true,
        isOwnerStore: false,
        canEnterSeller: false,
        storeRoute: ROUTE_PATHS.PROFILE,
      });
    }

    return entries;
  }, [
    currentUser.isVendor,
    currentUser.vendorProfile,
    currentUser.vendorProfiles,
    firebaseUser,
    hasPaikarMartAccess,
    isBn,
    paikarMartProfile,
    vendorDelegates,
  ]);

  const suggestedShortcuts = useMemo(
    () => deriveLiveCatalogShortcuts(commerceItems, posts, 10),
    [commerceItems, posts]
  );

  const visibleShortcuts = useMemo<QuickViewShortcutCandidate[]>(() => {
    if (followedShortcuts.length > 0) return followedShortcuts;
    return suggestedShortcuts.slice(0, 8);
  }, [followedShortcuts, suggestedShortcuts]);

  if (mode === 'drawer' && !isOpen) return null;

  const navigateAndClose = (tab: PortalTab) => {
    onSelectTab(tab);
    onClose?.();
  };

  const navigateRouteAndClose = (route: string) => {
    onClose?.();
    navigate(route);
  };

  const handleEnterBusiness = (entry: AccessibleBusinessEntry) => {
    onClose?.();
    if (entry.isOrg) {
      switchProfileMode(activeProfileMode === 'paikarmart' ? 'personal' : 'paikarmart');
      navigate(ROUTE_PATHS.PROFILE);
      return;
    }
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('paikarmart_active_vendor_id', entry.id);
      }
    } catch {
      // Ignore storage failures
    }
    if (entry.canEnterSeller) {
      navigate(ROUTE_PATHS.SELLER);
      return;
    }
    navigate(entry.storeRoute);
  };

  const openSettingsTarget = (section: SettingsSectionId = 'appearance') => {
    onClose?.();
    if (onOpenSettingsPortal) {
      onOpenSettingsPortal(section);
    } else {
      onSelectTab('settings');
    }
  };

  const openAccountTarget = (section: SettingsSectionId) => {
    if (!firebaseUser) {
      onClose?.();
      onOpenAuthModal?.('login');
      return;
    }
    openSettingsTarget(section);
  };

  const openAccountPageSection = (section?: string) => {
    onClose?.();
    if (!firebaseUser) {
      onOpenAuthModal?.('login');
      return;
    }
    const resolvedSection = resolveAccountSection(section);
    navigate(buildAccountSectionUrl(resolvedSection, ROUTE_PATHS.ACCOUNT));
  };

  const handleConfirmLogout = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      setIsLogoutDialogOpen(false);
      onClose?.();
    } finally {
      setIsSigningOut(false);
    }
  };

  const isSuperAdmin = currentUser.role === 'super_admin' || currentUser.role === 'admin';

  // App-related personal/utility pages only — zero portal entry buttons
  const utilityPages: {
    id: string;
    label: string;
    count?: string;
    icon: React.ComponentType<{ className?: string }>;
    iconTone: string;
    isActive: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'favourite',
      label: isBn ? 'পছন্দের তালিকা (Favourite)' : 'Favourite',
      count: wishlistCount > 0 ? wishlistCount.toLocaleString() : undefined,
      icon: Heart,
      iconTone: 'text-rose-500',
      isActive: currentTab === 'wishlist' && !search.includes('tab=saved'),
      onClick: () => navigateRouteAndClose(ROUTE_PATHS.WISHLIST),
    },
    {
      id: 'saved',
      label: isBn ? 'সংরক্ষিত পোস্ট (Saved)' : 'Saved',
      count: savedPostsCount > 0 ? savedPostsCount.toLocaleString() : undefined,
      icon: Bookmark,
      iconTone: 'text-[var(--pm-accent)]',
      isActive: currentTab === 'wishlist' && search.includes('tab=saved'),
      onClick: () => navigateRouteAndClose(`${ROUTE_PATHS.WISHLIST}?tab=saved`),
    },
    {
      id: 'orders',
      label: isBn ? 'আমার অর্ডার (Orders)' : 'Orders',
      count: ordersCount > 0 ? ordersCount.toLocaleString() : undefined,
      icon: Package,
      iconTone: 'text-amber-500',
      isActive: currentTab === 'orders',
      onClick: () => navigateAndClose('orders'),
    },
    {
      id: 'cart',
      label: isBn ? 'শপিং কার্ট (Cart)' : 'Cart',
      count: cartCount > 0 ? cartCount.toLocaleString() : undefined,
      icon: ShoppingCart,
      iconTone: 'text-emerald-500',
      isActive: false,
      onClick: () => {
        onClose?.();
        if (onOpenCart) {
          onOpenCart();
        } else {
          navigate(ROUTE_PATHS.UTILITY_HUB);
        }
      },
    },
    {
      id: 'wallet',
      label: isBn ? 'ওয়ালেট (Wallet)' : 'Wallet',
      count: firebaseUser ? `৳${currentUser.balance.toLocaleString()}` : undefined,
      icon: Wallet,
      iconTone: 'text-indigo-500',
      isActive: currentTab === 'wallet',
      onClick: () => {
        onClose?.();
        if (onOpenWallet) {
          onOpenWallet();
        } else {
          onSelectTab('wallet');
        }
      },
    },
    {
      id: 'notifications',
      label: isBn ? 'নোটিফিকেশন' : 'Notifications',
      count: unreadNotificationsCount > 0 ? unreadNotificationsCount.toLocaleString() : undefined,
      icon: Bell,
      iconTone: 'text-sky-500',
      isActive: currentTab === 'notifications',
      onClick: () => {
        onClose?.();
        if (onOpenNotifications) {
          onOpenNotifications();
        } else {
          onSelectTab('notifications');
        }
      },
    },
    {
      id: 'messages',
      label: isBn ? 'মেসেজ' : 'Messages',
      icon: MessageSquare,
      iconTone: 'text-violet-500',
      isActive: currentTab === 'messages',
      onClick: () => navigateAndClose('messages'),
    },
    {
      id: 'addresses',
      label: isBn ? 'সংরক্ষিত ঠিকানা' : 'Saved addresses',
      icon: MapPin,
      iconTone: 'text-teal-500',
      isActive: currentTab === 'account' && activeAccountSection === 'saved_addresses',
      onClick: () => openAccountPageSection('saved_addresses'),
    },
    {
      id: 'payments',
      label: isBn ? 'পেমেন্ট মাধ্যম' : 'Payment methods',
      icon: CreditCard,
      iconTone: 'text-blue-500',
      isActive: currentTab === 'account' && activeAccountSection === 'saved_payments',
      onClick: () => openAccountPageSection('saved_payments'),
    },
  ];

  const primaryUtilities = utilityPages.slice(0, 5);
  const extraUtilities = utilityPages.slice(5);
  const visibleUtilities = showAllUtilities ? utilityPages : primaryUtilities;

  const sectionHeaderClass =
    'w-full min-h-[46px] px-2.5 py-2.5 flex items-center justify-between text-[13px] font-bold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] rounded-xl transition-colors cursor-pointer pm-touch';

  const accordionWrapperClass = (open: boolean) =>
    `grid transition-all duration-200 ease-out ${
      open ? 'grid-rows-[1fr] opacity-100 pb-2' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
    }`;

  const renderShortcutBadgeIcon = (kind: QuickViewShortcutCandidate['kind']) => {
    switch (kind) {
      case 'service':
        return <Wrench className="w-3 h-3 text-emerald-500" />;
      case 'creator':
        return <Video className="w-3 h-3 text-purple-500" />;
      case 'subscription':
        return <BookmarkCheck className="w-3 h-3 text-amber-500" />;
      case 'shop':
      default:
        return <Store className="w-3 h-3 text-[var(--pm-accent)]" />;
    }
  };

  const innerContent = (
    <div className="flex flex-col h-full text-[var(--pm-text)] select-none">
      {/* Drawer Header */}
      {mode === 'drawer' && (
        <div className="px-4 sm:px-5 py-3 pm-safe-top border-b border-[var(--pm-border)] bg-[var(--pm-surface)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] flex items-center justify-center font-display font-black text-base shadow-sm shrink-0">
              P
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-[var(--pm-text)] tracking-tight leading-tight truncate">
                {isBn ? 'মেনু' : 'Menu'}
              </h3>
              <p className="text-[11px] text-[var(--pm-muted)] font-medium truncate">
                {isBn ? 'প্রোফাইল, স্টোর ও সেটিংস' : 'Profile, stores & preferences'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'মেনু বন্ধ করুন' : 'Close menu'}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-[var(--pm-border)] bg-[var(--pm-card)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] flex items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer pm-touch shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Scrollable Body */}
      <div
        className={`flex-1 overflow-y-auto no-scrollbar overscroll-contain space-y-4 ${
          mode === 'drawer' ? 'p-3.5 sm:p-4' : 'pr-2'
        }`}
      >
        {/* 1. TOP CARD: Profile + Accessible Shops / Service Stores with Logo Entry */}
        <section
          aria-label={isBn ? 'প্রোফাইল এবং বিজনেস অ্যাক্সেস' : 'Profile and business access'}
          className="rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] shadow-xs overflow-hidden"
        >
          {firebaseUser ? (
            <>
              <div className="p-3 flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => navigateAndClose('profile')}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-xl p-1 -m-1 hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer"
                >
                  <img
                    src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
                    alt={currentUser.name}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-[var(--pm-border)] bg-[var(--pm-surface)] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold text-[var(--pm-text)] truncate">
                        {currentUser.name}
                      </span>
                      {(currentUser.isVendor || currentUser.personalVerification?.status === 'verified') && (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <span className="text-[11px] text-[var(--pm-muted)] block truncate">
                      {currentUser.handle}
                    </span>
                  </div>
                </button>

                {/* Right-side compact business logo buttons + collapse toggle */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {accessibleBusinesses.slice(0, 2).map((biz) => {
                    const hasImage = Boolean(biz.logoUrl) && !brokenLogoMap[`hdr_${biz.id}`];
                    return (
                      <button
                        key={biz.id}
                        type="button"
                        onClick={() => handleEnterBusiness(biz)}
                        title={biz.name}
                        aria-label={`${biz.name} · ${isBn ? 'প্রবেশ করুন' : 'Enter'}`}
                        className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full border border-[var(--pm-border-strong)] bg-[var(--pm-surface)] hover:border-[var(--pm-accent)] overflow-hidden flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                      >
                        {hasImage ? (
                          <img
                            src={biz.logoUrl}
                            alt={biz.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenLogoMap((prev) => ({ ...prev, [`hdr_${biz.id}`]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : biz.isService ? (
                          <Wrench className="w-4 h-4 text-emerald-500" />
                        ) : biz.isOrg ? (
                          <Building2 className="w-4 h-4 text-[var(--pm-accent)]" />
                        ) : (
                          <Store className="w-4 h-4 text-[var(--pm-accent)]" />
                        )}
                      </button>
                    );
                  })}

                  {accessibleBusinesses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowBusinessAccessList((prev) => !prev)}
                      aria-expanded={showBusinessAccessList}
                      aria-label={
                        isBn ? 'বিজনেস স্টোর তালিকা দেখুন' : 'Toggle accessible stores'
                      }
                      className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-full bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] border border-[var(--pm-border)] flex items-center justify-center text-[var(--pm-muted)] hover:text-[var(--pm-text)] transition-colors cursor-pointer"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          showBusinessAccessList ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  )}
                </div>
              </div>

              {/* Accessible Shops & Service Stores with Logo + Entry Button */}
              {accessibleBusinesses.length > 0 && showBusinessAccessList && (
                <div className="border-t border-[var(--pm-border)] bg-[var(--pm-surface)]/75 px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold text-[var(--pm-muted)]">
                      {isBn ? 'আমার বিজনেস অ্যাক্সেস' : 'Your shops & service stores'}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[var(--pm-muted)]">
                      {accessibleBusinesses.length}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {accessibleBusinesses.map((biz) => {
                      const hasLogo = Boolean(biz.logoUrl) && !brokenLogoMap[biz.id];
                      return (
                        <button
                          key={biz.id}
                          type="button"
                          onClick={() => handleEnterBusiness(biz)}
                          className="w-full min-h-[44px] px-2.5 py-1.5 rounded-xl bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)] border border-[var(--pm-border)] flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full overflow-hidden border border-[var(--pm-border)] bg-[var(--pm-surface)] flex items-center justify-center shrink-0">
                              {hasLogo ? (
                                <img
                                  src={biz.logoUrl}
                                  alt={biz.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setBrokenLogoMap((prev) => ({ ...prev, [biz.id]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : biz.isService ? (
                                <Wrench className="w-3.5 h-3.5 text-emerald-500" />
                              ) : biz.isOrg ? (
                                <Building2 className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
                              ) : (
                                <Store className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-[var(--pm-text)] group-hover:text-[var(--pm-accent)] block truncate transition-colors">
                                {biz.name}
                              </span>
                              <span className="text-[11px] text-[var(--pm-muted)] block truncate">
                                {biz.kindLabel}
                              </span>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--pm-accent)] shrink-0 whitespace-nowrap">
                            <span>{isBn ? 'প্রবেশ' : 'Enter'}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {accessibleBusinesses.length === 0 && (
                <div className="border-t border-[var(--pm-border)] bg-[var(--pm-surface)]/75 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenVendorModal();
                    }}
                    className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)] border border-[var(--pm-border)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Store className="w-4 h-4 text-[var(--pm-accent)] shrink-0" />
                      <span className="text-xs font-semibold text-[var(--pm-text)] truncate">
                        {isBn ? 'শপ বা সার্ভিস স্টোর খুলুন' : 'Add shop or service store'}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--pm-muted)] shrink-0" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] flex items-center justify-center font-bold shrink-0">
                  <UserIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-[var(--pm-text)] truncate">
                    {isBn ? 'স্বাগতম গেস্ট!' : 'Welcome, Guest!'}
                  </h4>
                  <p className="text-[11px] text-[var(--pm-muted)] line-clamp-2">
                    {isBn ? 'অর্ডার, সেভড ও বিজনেস অ্যাক্সেসের জন্য সাইন ইন করুন' : 'Sign in for stores, saved items & orders'}
                  </p>
                </div>
              </div>
              {onOpenAuthModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenAuthModal('login');
                  }}
                  className="shrink-0 min-h-[38px] px-3.5 rounded-xl bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] text-xs font-bold hover:brightness-105 cursor-pointer whitespace-nowrap"
                >
                  {isBn ? 'সাইন ইন' : 'Sign in'}
                </button>
              )}
            </div>
          )}
        </section>

        {/* 2. FOLLOWED STORES, SHOPS, SERVICES, CREATORS & SUBSCRIPTIONS — QUICK VIEW LOGO COMPOSER */}
        <section
          aria-label={
            isBn
              ? 'ফলো করা স্টোর, সার্ভিস ও ক্রিয়েটর শর্টকাট'
              : 'Followed stores, services & creators shortcuts'
          }
          className="space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-[var(--pm-text)] truncate">
                {followedShortcuts.length > 0
                  ? isBn
                    ? 'আপনার শর্টকাট'
                    : 'Your shortcuts'
                  : isBn
                    ? 'স্টোর ও ক্রিয়েটর শর্টকাট'
                    : 'Stores & creator shortcuts'}
              </h4>
              {followedShortcuts.length === 0 && visibleShortcuts.length > 0 && (
                <p className="text-[11px] text-[var(--pm-muted)] truncate">
                  {isBn
                    ? 'সক্রিয় স্টোর ও ক্রিয়েটরদের দ্রুত দেখুন'
                    : 'Quick view active shops, services & creators'}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setQuickViewTarget(visibleShortcuts[0] || null);
                setIsQuickViewOpen(true);
              }}
              className="min-h-[32px] px-2 py-1 rounded-lg text-[11px] font-semibold text-[var(--pm-accent)] hover:bg-[var(--pm-accent-soft)] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>{isBn ? 'কুইক ভিউ' : 'Quick view'}</span>
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {visibleShortcuts.length > 0 ? (
            <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {visibleShortcuts.map((shortcut) => {
                const logoKey = `sc_${shortcut.id}`;
                const hasLogo = Boolean(shortcut.logoUrl) && !brokenLogoMap[logoKey];
                return (
                  <button
                    key={shortcut.id}
                    type="button"
                    onClick={() => {
                      setQuickViewTarget(shortcut);
                      setIsQuickViewOpen(true);
                    }}
                    className="w-[74px] shrink-0 text-left group cursor-pointer focus-visible:outline-none"
                  >
                    <div className="relative w-[74px] h-[74px] rounded-xl overflow-hidden bg-[var(--pm-card)] border border-[var(--pm-border)] group-hover:border-[var(--pm-accent)] transition-colors flex items-center justify-center">
                      {hasLogo ? (
                        <img
                          src={shortcut.logoUrl}
                          alt={shortcut.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenLogoMap((prev) => ({ ...prev, [logoKey]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <span className="text-base font-black text-[var(--pm-accent)]">
                          {shortcut.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}

                      <span
                        aria-hidden="true"
                        className="absolute bottom-1.5 left-1.5 w-5 h-5 rounded-md bg-[var(--pm-card)]/95 border border-[var(--pm-border)] shadow-xs flex items-center justify-center"
                      >
                        {renderShortcutBadgeIcon(shortcut.kind)}
                      </span>
                    </div>
                    <span className="mt-1.5 block text-[11px] font-medium text-[var(--pm-text)] group-hover:text-[var(--pm-accent)] truncate">
                      {shortcut.name}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setQuickViewTarget(null);
                setIsQuickViewOpen(true);
              }}
              className="w-full min-h-[54px] px-3.5 py-2.5 rounded-xl bg-[var(--pm-card)] border border-dashed border-[var(--pm-border)] hover:border-[var(--pm-accent)] text-xs font-medium text-[var(--pm-muted)] hover:text-[var(--pm-text)] flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span>
                {isBn
                  ? 'ফলো করা শপ, সার্ভিস বা ক্রিয়েটর যুক্ত করুন'
                  : 'Follow shops, service stores or creators for quick view'}
              </span>
              <Plus className="w-4 h-4 shrink-0 text-[var(--pm-accent)]" />
            </button>
          )}
        </section>

        {/* 3. APP UTILITY & PERSONAL PAGES (ZERO Portal Entry Buttons) */}
        <section
          aria-label={isBn ? 'অ্যাপের ব্যক্তিগত পেজসমূহ' : 'Personal app pages'}
          className="space-y-2"
        >
          {visibleUtilities.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={item.isActive ? 'page' : undefined}
                className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer active:scale-[0.99] ${
                  item.isActive
                    ? 'bg-[var(--pm-accent-soft)] border-[var(--pm-accent-border)] text-[var(--pm-accent)]'
                    : 'bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)] border-[var(--pm-border)] text-[var(--pm-text)]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-5 h-5 shrink-0 ${item.isActive ? 'text-[var(--pm-accent)]' : item.iconTone}`}
                  />
                  <span className="text-[13px] font-semibold truncate">{item.label}</span>
                </span>
                {item.count ? (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[var(--pm-muted)] shrink-0">
                    {item.count}
                  </span>
                ) : (
                  <ChevronRight className="w-4 h-4 text-[var(--pm-muted)] shrink-0" />
                )}
              </button>
            );
          })}

          {extraUtilities.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllUtilities((prev) => !prev)}
              aria-expanded={showAllUtilities}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] border border-[var(--pm-border)] text-xs font-bold text-[var(--pm-text)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>
                {showAllUtilities
                  ? isBn
                    ? 'কম দেখান'
                    : 'See less'
                  : isBn
                    ? 'আরও দেখুন'
                    : 'See more'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  showAllUtilities ? 'rotate-180' : ''
                }`}
              />
            </button>
          )}
        </section>

        {/* 4. EXPANDABLE FOOTER ACCORDIONS (Account & Settings, Business & Settings, Settings & Privacy, Help & Support) */}
        <div className="pt-1 border-t border-[var(--pm-border)] divide-y divide-[var(--pm-border)]">
          {/* Account & Settings (renamed from My Account) */}
          <div className="py-0.5">
            <button
              type="button"
              onClick={() => toggleSection('account')}
              aria-expanded={openSections.account}
              className={sectionHeaderClass}
            >
              <span className="flex items-center gap-2.5">
                <UserIcon className="w-4 h-4 text-sky-500 shrink-0" />
                <span>{isBn ? 'অ্যাকাউন্ট ও সেটিংস' : 'Account & Settings'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--pm-muted)] transition-transform duration-200 ${
                  openSections.account ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={accordionWrapperClass(openSections.account)}>
              <div className="overflow-hidden space-y-1 pl-2">
                {firebaseUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigateAndClose('profile')}
                      aria-current={currentTab === 'profile' ? 'page' : undefined}
                      className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        currentTab === 'profile'
                          ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                          : 'text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                      }`}
                    >
                      <span>{isBn ? 'প্রোফাইল দেখুন' : 'Profile overview'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--pm-muted)]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openAccountPageSection()}
                      aria-current={
                        currentTab === 'account' && activeAccountSection === 'overview'
                          ? 'page'
                          : undefined
                      }
                      className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        currentTab === 'account' && activeAccountSection === 'overview'
                          ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                          : 'text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                      }`}
                    >
                      <span>{isBn ? 'আমার অ্যাকাউন্ট সেটিংস' : 'My Account Settings'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--pm-muted)]" />
                    </button>
                    {[
                      { id: 'personal', label: isBn ? 'ব্যক্তিগত তথ্য' : 'Personal information' },
                      { id: 'security_password', label: isBn ? 'লগইন ও নিরাপত্তা' : 'Login & security' },
                      { id: 'saved_addresses', label: isBn ? 'সংরক্ষিত ঠিকানা' : 'Saved addresses' },
                      { id: 'saved_payments', label: isBn ? 'পেমেন্ট মাধ্যম' : 'Payment methods' },
                      {
                        id: 'pref_notifications',
                        label: isBn ? 'নোটিফিকেশন পছন্দ' : 'Notification preferences',
                      },
                    ].map((item) => {
                      const isActiveItem =
                        currentTab === 'account' && activeAccountSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openAccountPageSection(item.id)}
                          aria-current={isActiveItem ? 'page' : undefined}
                          className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                            isActiveItem
                              ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] font-semibold'
                              : 'font-medium text-[var(--pm-muted)] hover:bg-[var(--pm-card-hover)] hover:text-[var(--pm-text)]'
                          }`}
                        >
                          <span>{item.label}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => openSettingsTarget('account_profile')}
                      aria-current={currentTab === 'settings' ? 'page' : undefined}
                      className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        currentTab === 'settings'
                          ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                          : 'text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                      }`}
                    >
                      <span>{isBn ? 'সেটিংস সেন্টার' : 'Settings center'}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--pm-muted)]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsLogoutDialogOpen(true)}
                      className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <span>{isBn ? 'লগআউট / সাইন আউট' : 'Logout'}</span>
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <div className="rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] p-3.5 space-y-2.5">
                    <p className="text-xs text-[var(--pm-muted)]">
                      {isBn
                        ? 'অ্যাকাউন্ট তৈরি বা সেটিংস দেখতে সাইন ইন করুন।'
                        : 'Sign in or create an account to manage your details.'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          onOpenAuthModal?.('login');
                        }}
                        className="min-h-[38px] rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] px-2 py-2 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] cursor-pointer"
                      >
                        {isBn ? 'সাইন ইন' : 'Sign in'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          onOpenAuthModal?.('register');
                        }}
                        className="min-h-[38px] rounded-xl bg-[var(--pm-accent)] px-2 py-2 text-xs font-semibold text-[var(--pm-accent-fg)] hover:brightness-105 cursor-pointer"
                      >
                        {isBn ? 'অ্যাকাউন্ট খুলুন' : 'Create account'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Business & Settings (renamed from My Business) */}
          <div className="py-0.5">
            <button
              type="button"
              onClick={() => toggleSection('business')}
              aria-expanded={openSections.business}
              className={sectionHeaderClass}
            >
              <span className="flex items-center gap-2.5">
                <Store className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>{isBn ? 'বিজনেস ও সেটিংস' : 'Business & Settings'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--pm-muted)] transition-transform duration-200 ${
                  openSections.business ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={accordionWrapperClass(openSections.business)}>
              <div className="overflow-hidden space-y-1 pl-2">
                {firebaseUser ? (
                  currentUser.isVendor && currentUser.vendorProfile ? (
                    <>
                      <button
                        type="button"
                        onClick={() => navigateAndClose('vendor-dash')}
                        aria-current={currentTab === 'vendor-dash' ? 'page' : undefined}
                        className={`w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          currentTab === 'vendor-dash'
                            ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                            : 'text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                        }`}
                      >
                        <span className="truncate">{currentUser.vendorProfile.storeName}</span>
                        <span className="text-[11px] font-semibold text-[var(--pm-accent)]">
                          {isBn ? 'সেলার ড্যাশবোর্ড' : 'Seller'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          if (onOpenSellerInventory) {
                            onOpenSellerInventory();
                          } else {
                            navigateAndClose('vendor-dash');
                          }
                        }}
                        className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--pm-muted)] hover:bg-[var(--pm-card-hover)] hover:text-[var(--pm-text)] transition-colors cursor-pointer"
                      >
                        <span>{isBn ? 'পণ্য ও ইনভেন্টরি' : 'Products & inventory'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!onOpenSellerOrders) return;
                          onClose?.();
                          onOpenSellerOrders();
                        }}
                        disabled={!onOpenSellerOrders}
                        className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--pm-muted)] hover:bg-[var(--pm-card-hover)] hover:text-[var(--pm-text)] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent disabled:hover:text-[var(--pm-muted)]"
                      >
                        <span>{isBn ? 'বিক্রির অর্ডার' : 'Sales orders'}</span>
                        {onOpenSellerOrders ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <span className="text-[10px]">{isBn ? 'শীঘ্রই' : 'Soon'}</span>
                        )}
                      </button>
                      {[
                        { id: 'vendor_store' as const, label: isBn ? 'দোকানের পরিচিতি' : 'Store profile' },
                        { id: 'vendor_kyc' as const, label: isBn ? 'ব্যবসা যাচাই (KYC)' : 'Business verification' },
                        { id: 'vendor_payout' as const, label: isBn ? 'পেআউট ও ব্যাংক' : 'Payout & bank' },
                        { id: 'vendor_fulfillment' as const, label: isBn ? 'ডেলিভারি সেটিংস' : 'Delivery settings' },
                        { id: 'vendor_hours' as const, label: isBn ? 'দোকানের সময়' : 'Store hours' },
                        { id: 'team_access' as const, label: isBn ? 'টিম ও স্টোর অ্যাক্সেস' : 'Team & page access' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openAccountTarget(item.id)}
                          className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-[var(--pm-muted)] hover:bg-[var(--pm-card-hover)] hover:text-[var(--pm-text)] transition-colors cursor-pointer"
                        >
                          <span>{item.label}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </>
                  ) : currentUser.vendorProfile ? (
                    <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 px-3.5 py-3">
                      <p className="text-xs font-semibold text-[var(--pm-text)]">
                        {isBn ? 'সেলার আবেদন জমা হয়েছে' : 'Seller application received'}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--pm-muted)]">
                        {currentUser.vendorProfile.status === 'pending'
                          ? isBn
                            ? 'KYC যাচাই শেষ হলে জানানো হবে।'
                            : 'We’ll notify you when KYC review is complete.'
                          : isBn
                            ? 'আপনার সেলার অ্যাকাউন্ট বর্তমানে সক্রিয় নয়।'
                            : 'Your seller account is not currently active.'}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onOpenVendorModal();
                      }}
                      className="w-full flex items-center justify-between gap-3 rounded-2xl bg-[var(--pm-accent)] px-3.5 py-3 text-left text-xs font-bold text-[var(--pm-accent-fg)] hover:brightness-105 transition-all cursor-pointer"
                    >
                      <span>
                        <span className="block">
                          {isBn ? 'সেলার অ্যাকাউন্ট তৈরি করুন' : 'Create seller account'}
                        </span>
                        <span className="mt-0.5 block text-[10px] font-normal opacity-85">
                          {isBn ? '৫ ধাপের ব্যবসা যাচাই' : '5-step business verification'}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    </button>
                  )
                ) : (
                  <p className="rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] px-3.5 py-3 text-xs text-[var(--pm-muted)]">
                    {isBn
                      ? 'ব্যবসা পরিচালনার আগে অ্যাকাউন্ট ও সেটিংস থেকে সাইন ইন করুন।'
                      : 'Sign in from Account & Settings before managing a business.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Settings & Privacy */}
          <div className="py-0.5">
            <button
              type="button"
              onClick={() => toggleSection('preferences')}
              aria-expanded={openSections.preferences}
              className={sectionHeaderClass}
            >
              <span className="flex items-center gap-2.5">
                <SettingsIcon className="w-4 h-4 text-violet-500 shrink-0" />
                <span>{isBn ? 'সেটিংস ও প্রাইভেসি' : 'Settings & Privacy'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--pm-muted)] transition-transform duration-200 ${
                  openSections.preferences ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={accordionWrapperClass(openSections.preferences)}>
              <div className="overflow-hidden space-y-2.5 pl-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => openAccountPageSection('pref_privacy')}
                  className="w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-left transition-colors cursor-pointer hover:bg-[var(--pm-card-hover)] text-[var(--pm-text)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Lock className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>{isBn ? 'প্রাইভেসি ও ডেটা নিয়ন্ত্রণ' : 'Privacy & visibility'}</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--pm-muted)]" />
                </button>

                <button
                  type="button"
                  onClick={() => openSettingsTarget('ai_connect')}
                  className="w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-left transition-all cursor-pointer hover:bg-[var(--pm-card-hover)] text-[var(--pm-text)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="truncate">{isBn ? 'AI কানেকশন ও BYOK' : 'AI Connect & BYOK'}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-indigo-500 shrink-0">BYOK</span>
                </button>

                <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-xs font-semibold text-[var(--pm-text)]">
                        {isBn ? 'আপনার অবস্থান' : 'Your location'}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--pm-muted)]">
                        {locationSummary}
                      </span>
                    </div>
                    <MapPin className="h-4 w-4 shrink-0 text-[var(--pm-accent)]" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onOpenLocationModal?.();
                      }}
                      className="min-h-[40px] rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-2 py-2 text-[11px] font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] cursor-pointer"
                    >
                      {isBn ? 'অবস্থান বদলান' : 'Change location'}
                    </button>
                    <button
                      type="button"
                      onClick={() => detectLiveLocation()}
                      disabled={isLocating}
                      className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-2 py-2 text-[11px] font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] disabled:opacity-50 cursor-pointer"
                    >
                      {isLocating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Navigation className="h-3.5 w-3.5" />
                      )}
                      {isBn ? 'লাইভ লোকেশন' : 'Live location'}
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-3 space-y-2">
                  <span className="text-xs font-semibold text-[var(--pm-text)] block">
                    {isBn ? 'রঙের থিম' : 'Color theme'}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {presets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setThemeMode(preset.id)}
                        aria-label={isBn ? preset.nameBn : preset.nameEn}
                        aria-pressed={themeMode === preset.id}
                        title={isBn ? preset.nameBn : preset.nameEn}
                        className={`flex h-9 items-center justify-center rounded-xl border transition-all cursor-pointer ${
                          themeMode === preset.id
                            ? 'border-[var(--pm-accent)] ring-2 ring-[var(--pm-accent)]/25'
                            : 'border-[var(--pm-border)] hover:border-[var(--pm-border-strong)]'
                        }`}
                        style={{ backgroundColor: preset.bgHex }}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/10"
                          style={{ backgroundColor: preset.accentHex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setLanguage(language === 'bn' ? 'en' : 'bn')}
                  className="w-full min-h-[42px] flex items-center justify-between rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] px-3 py-2 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[var(--pm-accent)]" />
                    {isBn ? 'অ্যাপের ভাষা' : 'App language'}
                  </span>
                  <span className="text-[var(--pm-muted)]">{isBn ? 'বাংলা' : 'English'}</span>
                </button>

                {isSuperAdmin && onOpenSuperAdminModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenSuperAdminModal();
                    }}
                    className="w-full min-h-[42px] flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold text-purple-600 dark:text-purple-300 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/25 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldAlert className="w-4 h-4 text-purple-500 shrink-0" />
                      <span>{isBn ? 'সুপার অ্যাডমিন সেন্টার' : 'Super Admin Center'}</span>
                    </span>
                    <span className="text-[10px] font-bold">Admin</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Help & Support */}
          <div className="py-0.5">
            <button
              type="button"
              onClick={() => toggleSection('help')}
              aria-expanded={openSections.help}
              className={sectionHeaderClass}
            >
              <span className="flex items-center gap-2.5">
                <HelpCircle className="w-4 h-4 text-sky-500 shrink-0" />
                <span>{isBn ? 'সাহায্য ও সাপোর্ট' : 'Help & Support'}</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--pm-muted)] transition-transform duration-200 ${
                  openSections.help ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className={accordionWrapperClass(openSections.help)}>
              <div className="overflow-hidden space-y-1 pl-2">
                <button
                  type="button"
                  onClick={() => navigateAndClose('guide')}
                  className={`w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                    currentTab === 'guide'
                      ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                      : 'hover:bg-[var(--pm-card-hover)]'
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-sky-500 shrink-0" />
                  <span>{isBn ? 'ব্যবহারকারী ও সেলার গাইড' : 'User & seller guide'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAccountPageSection('report_problem')}
                  className="w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer"
                >
                  <Flag className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{isBn ? 'সমস্যা রিপোর্ট করুন' : 'Report a problem'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onOpenCloudGuide();
                  }}
                  className="w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-left hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer"
                >
                  <Cloud className="w-4 h-4 text-[var(--pm-accent)] shrink-0" />
                  <span>{isBn ? 'মাল্টি-ক্লাউড ডিপ্লয় গাইড' : 'Multi-cloud deploy guide'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAccountPageSection('terms')}
                  className="w-full min-h-[40px] flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-left text-[var(--pm-muted)] hover:bg-[var(--pm-card-hover)] hover:text-[var(--pm-text)] transition-colors cursor-pointer"
                >
                  <span>{isBn ? 'শর্তাবলী ও গোপনীয়তা নীতি' : 'Terms & privacy policy'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Footer */}
      <div
        className={`shrink-0 border-t border-[var(--pm-border)] bg-[var(--pm-surface)] ${
          mode === 'drawer' ? 'px-5 py-3 pm-safe-bottom' : 'p-3 mt-2 rounded-2xl border'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--pm-muted)]">
          <span>PaikarMart · Bangladesh</span>
          <span>{isBn ? 'সুরক্ষিত বাণিজ্য' : 'Trusted Trade'}</span>
        </div>
      </div>
    </div>
  );

  const quickViewModal = (
    <SidebarQuickViewModal
      isOpen={isQuickViewOpen}
      isBn={isBn}
      initialShortcut={quickViewTarget}
      followedShortcuts={followedShortcuts}
      suggestedShortcuts={suggestedShortcuts}
      commerceItems={commerceItems}
      posts={posts}
      isFollowed={isFollowed}
      onToggleFollow={toggleFollow}
      onOpenRoute={navigateRouteAndClose}
      onClose={() => setIsQuickViewOpen(false)}
    />
  );

  if (mode === 'drawer') {
    return (
      <>
        <div className="fixed inset-0 z-[60] flex justify-start bg-slate-950/60 backdrop-blur-md animate-fade-in transition-opacity duration-200">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isBn ? 'নেভিগেশন মেনু' : 'Navigation menu'}
            className="relative w-[86vw] max-w-[340px] h-full rounded-r-[26px] bg-[var(--pm-bg)] border-r border-[var(--pm-border)] shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {innerContent}
          </div>
          <div className="flex-1" onClick={onClose} aria-hidden="true" />
        </div>
        {quickViewModal}
        <LogoutConfirmDialog
          isOpen={isLogoutDialogOpen}
          isBusy={isSigningOut}
          onCancel={() => setIsLogoutDialogOpen(false)}
          onConfirm={handleConfirmLogout}
        />
      </>
    );
  }

  // Desktop left rail mode
  return (
    <>
      <aside
        aria-label={isBn ? 'প্রাথমিক নেভিগেশন' : 'Primary sidebar navigation'}
        className="hidden md:flex flex-col w-[264px] lg:w-[276px] shrink-0 sticky top-[76px] h-[calc(100vh-88px)]"
      >
        {innerContent}
      </aside>
      {quickViewModal}
      <LogoutConfirmDialog
        isOpen={isLogoutDialogOpen}
        isBusy={isSigningOut}
        onCancel={() => setIsLogoutDialogOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </>
  );
};
