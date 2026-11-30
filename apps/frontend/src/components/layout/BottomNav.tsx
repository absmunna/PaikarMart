import React, { useState, useEffect, useRef } from 'react';
import { Home, Compass, ShoppingBag, Wrench, Car } from 'lucide-react';
import { PortalTab, User } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';

interface BottomNavProps {
  currentTab: PortalTab;
  onSelectTab: (tab: PortalTab) => void;
  onOpenHub: () => void;
  onOpenCart: () => void;
  cartCount: number;
  currentUser?: User;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenHub,
}) => {
  const { t, language } = useLanguage();
  const isBn = language === 'bn';
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);

  // Ensure nav is visible whenever active tab changes
  useEffect(() => {
    setIsHidden(false);
  }, [currentTab]);

  // Smooth scroll-direction auto-hide only on sustained deep downward scrolls
  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY;
      if (currentY > 240 && currentY > lastScrollY.current + 32) {
        setIsHidden(true);
      } else if (currentY < lastScrollY.current - 6 || currentY <= 80) {
        setIsHidden(false);
      }
      lastScrollY.current = currentY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const renderTabButton = (
    tabId: PortalTab,
    isActive: boolean,
    label: string,
    Icon: React.ComponentType<{ className?: string }>,
    onClick: () => void
  ) => (
    <button
      key={tabId}
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-label={label}
      className={`relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[46px] h-[50px] rounded-full px-1 transition-all duration-200 active:scale-90 cursor-pointer pm-touch ${
        isActive
          ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] font-semibold'
          : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)] font-medium'
      }`}
    >
      <Icon
        className={`w-5 h-5 mb-0.5 transition-transform duration-200 ${
          isActive ? 'text-[var(--pm-accent)] scale-110' : 'text-[var(--pm-muted)]'
        }`}
      />
      <span
        className={`text-[10px] tracking-tight whitespace-nowrap leading-none truncate max-w-full ${
          isActive ? 'text-[var(--pm-accent)] font-semibold' : 'text-[var(--pm-muted)]'
        }`}
      >
        {label}
      </span>
      {isActive && (
        <span
          aria-hidden="true"
          className="mt-0.5 w-4 h-[2.5px] rounded-full bg-[var(--pm-accent)]"
        />
      )}
    </button>
  );

  const isExploreActive = currentTab === 'explore';

  return (
    <nav
      aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
      className={`md:hidden fixed bottom-0 left-0 right-0 z-50 pointer-events-none flex justify-center px-3 sm:px-4 pb-[calc(12px+env(safe-area-inset-bottom))] transition-transform duration-300 ease-out ${
        isHidden ? 'translate-y-[calc(100%+24px)]' : 'translate-y-0'
      }`}
    >
      <div
        className="
          pointer-events-auto
          relative
          flex
          items-center
          justify-between
          gap-0.5
          w-full
          max-w-[430px]
          h-[66px]
          px-2.5 sm:px-3
          rounded-full
          border border-[var(--pm-border-strong)]
          bg-[var(--pm-premium-glass)]
          backdrop-blur-2xl
          shadow-[0_14px_38px_rgba(0,0,0,0.18)]
        "
      >
        {/* 1. Social Feed (Home) */}
        {renderTabButton(
          'feed',
          currentTab === 'feed',
          t.nav.home,
          Home,
          () => onSelectTab('feed')
        )}

        {/* 2. Marketplace Hub (Market) */}
        {renderTabButton(
          'commerce',
          currentTab === 'commerce' || currentTab === 'wholesale',
          t.nav.shop,
          ShoppingBag,
          () => onSelectTab('commerce')
        )}

        {/* 3. Center Elevated Explore Action */}
        <div className="relative flex flex-col items-center justify-end flex-1 min-w-[58px] h-full pb-2 pointer-events-none">
          <button
            type="button"
            onClick={onOpenHub}
            aria-current={isExploreActive ? 'page' : undefined}
            aria-label={isBn ? 'এক্সপ্লোর খুলুন' : 'Open Explore'}
            className={`
              pointer-events-auto
              absolute
              -top-5
              left-1/2
              -translate-x-1/2
              w-[54px]
              h-[54px]
              rounded-full
              flex
              items-center
              justify-center
              text-white
              bg-gradient-to-br
              from-[#315CFF]
              to-[#7557F5]
              shadow-[0_8px_24px_rgba(80,90,255,0.45)]
              ring-4
              ring-[var(--pm-card)]
              transition-all
              duration-200
              active:scale-90
              cursor-pointer
              pm-touch
              ${isExploreActive ? 'scale-105 shadow-[0_10px_28px_rgba(117,87,245,0.6)]' : 'hover:brightness-110'}
            `}
          >
            <Compass className="w-6 h-6 text-white" />
          </button>
          <span
            className={`text-[10px] font-semibold tracking-tight whitespace-nowrap leading-none ${
              isExploreActive ? 'text-[var(--pm-accent)]' : 'text-[var(--pm-muted)]'
            }`}
          >
            {t.nav.explore}
          </span>
        </div>

        {/* 4. Services Hub */}
        {renderTabButton(
          'services',
          currentTab === 'services',
          t.nav.services,
          Wrench,
          () => onSelectTab('services')
        )}

        {/* 5. Transit & Logistics Hub */}
        {renderTabButton(
          'rides',
          currentTab === 'rides',
          t.nav.rides,
          Car,
          () => onSelectTab('rides')
        )}
      </div>
    </nav>
  );
};
