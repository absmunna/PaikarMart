import React from 'react';
import {
  Search,
  ShoppingCart,
  Menu,
  Bell,
  X,
  ArrowLeft,
  LogIn,
  Heart,
  Mic,
} from 'lucide-react';
import { PortalTab, User } from '@/types';
import { TopNavLocationMenu } from '@/components/layout/TopNavLocationMenu';
import { Button, IconButton } from '@/components/shared/Button';

export type MobileHeaderConfig =
  | { mode: 'hidden' }
  | { mode: 'feed' }
  | { mode: 'commerce'; placeholder: string; showBack?: boolean }
  | {
      mode: 'detail';
      title: string;
      subtitle: string;
      action: 'cart' | 'notifications' | 'close' | 'location' | 'none';
      showBack?: boolean;
    };

interface TopNavMobileBarProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isBn: boolean;
  mobileConfig: MobileHeaderConfig;
  searchQuery: string;
  isMobileSearchOpen: boolean;
  wishlistCount: number;
  cartCount: number;
  unreadNotificationsCount: number;
  currentUser: User;
  hasFirebaseUser: boolean;
  onOpenSidebar: () => void;
  onSelectTab: (tab: PortalTab) => void;
  onOpenCart: () => void;
  onOpenNotifications: () => void;
  onOpenAuthModal?: (tab?: 'login' | 'register') => void;
  onOpenLocationModal?: () => void;
  onUpdateLocation?: (newLocation: string, coordinates?: { lat: number; lng: number }) => void;
  onOpenVoiceSearch?: () => void;
  onSearchChange: (q: string) => void;
  onToggleMobileSearch: () => void;
  onCloseMobileSearch: () => void;
  onFocusSearch: () => void;
  onSearchKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onMobileBack: () => void;
  renderDropdown: (customTopClass?: string) => React.ReactNode;
}

export const TopNavMobileBar: React.FC<TopNavMobileBarProps> = ({
  containerRef,
  isBn,
  mobileConfig,
  searchQuery,
  isMobileSearchOpen,
  wishlistCount,
  cartCount,
  unreadNotificationsCount,
  currentUser,
  hasFirebaseUser,
  onOpenSidebar,
  onSelectTab,
  onOpenCart,
  onOpenNotifications,
  onOpenAuthModal,
  onOpenLocationModal,
  onUpdateLocation,
  onOpenVoiceSearch,
  onSearchChange,
  onToggleMobileSearch,
  onCloseMobileSearch,
  onFocusSearch,
  onSearchKeyDown,
  onMobileBack,
  renderDropdown,
}) => {
  if (mobileConfig.mode === 'hidden') {
    return null;
  }

  const showBackButton = mobileConfig.mode !== 'feed' && mobileConfig.showBack !== false;

  const glassIconClass =
    'rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)]/85 backdrop-blur-xl active:scale-95 pm-touch relative before:absolute before:-inset-1 before:content-[""]';

  return (
    <div ref={containerRef} className="flex md:hidden flex-col w-full relative pm-safe-top">
      {/* MODE 1: FEED / HOME */}
      {mobileConfig.mode === 'feed' && (
        <>
          <div className="h-14 px-3 flex items-center justify-between gap-1.5 w-full">
            <div className="flex items-center gap-2 min-w-0">
              <IconButton
                label={isBn ? 'মেনু খুলুন' : 'Open menu'}
                size="icon-sm"
                variant="secondary"
                onClick={onOpenSidebar}
                className={`${glassIconClass} shrink-0`}
              >
                <Menu className="w-[18px] h-[18px]" />
              </IconButton>
              <button
                type="button"
                onClick={() => onSelectTab('feed')}
                className="flex items-center gap-2 active:scale-95 transition-transform min-w-0 cursor-pointer pm-touch"
                aria-label="PaikarMart Home"
              >
                <div className="w-8 h-8 rounded-xl bg-[var(--pm-accent)] flex items-center justify-center text-[var(--pm-accent-fg)] font-display font-black text-sm shadow-sm shrink-0">
                  P
                </div>
                <span
                  className={`${
                    hasFirebaseUser ? 'hidden min-[340px]:inline' : 'hidden min-[390px]:inline'
                  } font-display font-extrabold text-[15px] tracking-tight text-[var(--pm-text)] truncate`}
                >
                  PaikarMart
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <IconButton
                label="Search"
                title={isBn ? 'সার্চ করুন' : 'Search'}
                size="icon-sm"
                variant={isMobileSearchOpen || searchQuery ? 'primary' : 'secondary'}
                onClick={onToggleMobileSearch}
                className={
                  isMobileSearchOpen || searchQuery
                    ? 'rounded-full border-0 bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-sm active:scale-95 pm-touch relative before:absolute before:-inset-1 before:content-[""]'
                    : glassIconClass
                }
              >
                <Search className="w-4 h-4" />
              </IconButton>

              <IconButton
                label="Wishlist"
                title={isBn ? 'উইশলিস্ট' : 'Wishlist'}
                size="icon-sm"
                variant="secondary"
                onClick={() => onSelectTab('wishlist')}
                className={glassIconClass}
              >
                <Heart className={`w-4 h-4 ${wishlistCount > 0 ? 'text-rose-500 fill-rose-500' : ''}`} />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                    {wishlistCount > 99 ? '99+' : wishlistCount}
                  </span>
                )}
              </IconButton>

              <IconButton
                label="Cart"
                title={isBn ? 'কার্ট' : 'Cart'}
                size="icon-sm"
                variant="secondary"
                onClick={onOpenCart}
                className={glassIconClass}
              >
                <ShoppingCart className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--pm-danger)] text-white text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </IconButton>

              <IconButton
                label="Notifications"
                title={isBn ? 'নোটিফিকেশন' : 'Notifications'}
                size="icon-sm"
                variant="secondary"
                onClick={onOpenNotifications}
                className={glassIconClass}
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </IconButton>

              {!hasFirebaseUser && onOpenAuthModal ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => onOpenAuthModal('login')}
                  className="h-9 rounded-full border-0 bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] px-3 gap-1 font-bold text-[11px] shadow-sm active:scale-95 pm-touch whitespace-nowrap"
                  title={isBn ? 'লগইন' : 'Login'}
                  aria-label="Login"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden min-[360px]:inline">{isBn ? 'লগইন' : 'Login'}</span>
                </Button>
              ) : null}
            </div>
          </div>

          {(isMobileSearchOpen || Boolean(searchQuery)) && (
            <div className="px-3 pb-2.5 pt-0.5 animate-fade-in">
              <div className="relative flex items-center w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--pm-accent)] pointer-events-none" />
                <input
                  type="text"
                  autoFocus={isMobileSearchOpen && !searchQuery}
                  value={searchQuery}
                  onFocus={onFocusSearch}
                  onKeyDown={onSearchKeyDown}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    onFocusSearch();
                  }}
                  placeholder={isBn ? 'পণ্য, ক্যাটাগরি বা সেবা খুঁজুন...' : 'Search PaikarMart...'}
                  className="w-full h-10 pl-10 pr-24 rounded-full bg-[var(--pm-surface)]/95 border border-[var(--pm-border)] focus:border-[var(--pm-accent)] focus:bg-[var(--pm-card)] text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] outline-none transition-colors"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchChange('')}
                      className="p-1 text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {onOpenVoiceSearch && (
                    <button
                      type="button"
                      onClick={onOpenVoiceSearch}
                      className="p-1.5 text-[var(--pm-accent)] cursor-pointer"
                      title="Voice Search"
                      aria-label="Voice Search"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCloseMobileSearch}
                    className="text-[11px] font-bold text-[var(--pm-muted)] hover:text-[var(--pm-text)] px-1.5 cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* MODE 2: MARKETPLACES & COMMERCE */}
      {mobileConfig.mode === 'commerce' && (
        <div className="h-14 px-3 flex items-center justify-between gap-2 w-full">
          {showBackButton ? (
            <IconButton
              label={isBn ? 'আগের পৃষ্ঠায় ফিরুন' : 'Back to previous page'}
              title={isBn ? 'আগের পৃষ্ঠায় ফিরুন' : 'Back to previous page'}
              size="icon-sm"
              variant="secondary"
              onClick={onMobileBack}
              className={`${glassIconClass} shrink-0`}
            >
              <ArrowLeft className="w-[18px] h-[18px]" />
            </IconButton>
          ) : (
            <IconButton
              label={isBn ? 'মেনু খুলুন' : 'Open menu'}
              title={isBn ? 'মেনু খুলুন' : 'Open menu'}
              size="icon-sm"
              variant="secondary"
              onClick={onOpenSidebar}
              className={`${glassIconClass} shrink-0`}
            >
              <Menu className="w-[18px] h-[18px]" />
            </IconButton>
          )}

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--pm-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={onFocusSearch}
              onKeyDown={onSearchKeyDown}
              onChange={(e) => {
                onSearchChange(e.target.value);
                onFocusSearch();
              }}
              placeholder={mobileConfig.placeholder}
              className="w-full h-10 pl-10 pr-14 rounded-full bg-[var(--pm-surface)]/90 border border-[var(--pm-border)] focus:border-[var(--pm-accent)] focus:bg-[var(--pm-card)] text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] outline-none transition-colors"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="p-1 text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              {onOpenVoiceSearch && (
                <button
                  type="button"
                  onClick={onOpenVoiceSearch}
                  className="p-1 text-[var(--pm-accent)] cursor-pointer"
                  title="Voice Search"
                  aria-label="Voice Search"
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <IconButton
              label="Wishlist"
              title={isBn ? 'উইশলিস্ট' : 'Wishlist'}
              size="icon-sm"
              variant="secondary"
              onClick={() => onSelectTab('wishlist')}
              className={glassIconClass}
            >
              <Heart className={`w-4 h-4 ${wishlistCount > 0 ? 'text-rose-500 fill-rose-500' : ''}`} />
                {wishlistCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                  {wishlistCount > 99 ? '99+' : wishlistCount}
                </span>
              )}
            </IconButton>

            <IconButton
              label="Cart"
              title={isBn ? 'কার্ট' : 'Cart'}
              size="icon-sm"
              variant="secondary"
              onClick={onOpenCart}
              className={glassIconClass}
            >
              <ShoppingCart className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--pm-danger)] text-white text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </IconButton>
          </div>
        </div>
      )}

      {/* MODE 3: DETAIL, SUB-PAGE & UTILITY PORTALS */}
      {mobileConfig.mode === 'detail' && (
        <div className="h-14 px-3 flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {showBackButton && (
              <IconButton
                label={isBn ? 'আগের পৃষ্ঠায় ফিরুন' : 'Back to previous page'}
                title={isBn ? 'আগের পৃষ্ঠায় ফিরুন' : 'Back to previous page'}
                size="icon-sm"
                variant="secondary"
                onClick={onMobileBack}
                className={`${glassIconClass} shrink-0`}
              >
                <ArrowLeft className="w-[18px] h-[18px]" />
              </IconButton>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="text-[15px] sm:text-base font-bold tracking-tight text-[var(--pm-text)] leading-tight truncate">
                {mobileConfig.title}
              </h1>
              <p className="text-[11px] sm:text-xs text-[var(--pm-muted)] leading-4 truncate">
                {mobileConfig.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mobileConfig.action === 'cart' && (
              <IconButton
                label="Cart"
                title={isBn ? 'কার্ট' : 'Cart'}
                size="icon-sm"
                variant="secondary"
                onClick={onOpenCart}
                className={glassIconClass}
              >
                <ShoppingCart className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--pm-danger)] text-white text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </IconButton>
            )}

            {mobileConfig.action === 'notifications' && (
              <IconButton
                label="Notifications"
                title={isBn ? 'নোটিফিকেশন' : 'Notifications'}
                size="icon-sm"
                variant="secondary"
                onClick={onOpenNotifications}
                className={glassIconClass}
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] text-[9px] font-mono font-black tabular-nums flex items-center justify-center ring-2 ring-[var(--pm-card)]">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </IconButton>
            )}

            {mobileConfig.action === 'close' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onMobileBack}
                className="h-9 rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)]/85 backdrop-blur-xl px-3 text-xs font-bold active:scale-95 pm-touch"
                aria-label="Close"
              >
                <X className="w-4 h-4 mr-1" />
                <span>{isBn ? 'বন্ধ' : 'Close'}</span>
              </Button>
            )}

            {mobileConfig.action === 'location' && (
              <TopNavLocationMenu
                currentUser={currentUser}
                onUpdateLocation={onUpdateLocation}
                onOpenLocationModal={onOpenLocationModal}
              />
            )}
          </div>
        </div>
      )}

      {/* Mobile Autocomplete Dropdown */}
      {renderDropdown(mobileConfig.mode === 'feed' && isMobileSearchOpen ? 'top-28' : 'top-16')}
    </div>
  );
};
