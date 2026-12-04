import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { normalizeHandle } from '@paikarmart/shared';
import { AlertCircle, MapPin, Package, RotateCcw, ShieldCheck, SlidersHorizontal, Store, Wrench, Zap } from 'lucide-react';
import { CommerceItem, Order, PortalTab, User } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLocationSettings } from '@/contexts';
import { DEFAULT_AVATAR_URL } from '@/shared/utils';
import { getListingAdministrativeArea, matchesAdministrativeArea } from '@/utils/administrativeArea';
import {
  CommerceProductCard,
  FlashDealsSection,
  PrescriptionUploadModal,
  VoucherDealsStrip,
  type PortalFilterType,
} from '@/features/marketplace';
import {
  MarketplaceCardSkeleton,
  MarketplaceGridSkeleton,
  PromotionalAdCard,
} from '@/design-system/components';

export interface MarketplacePortalBaseProps {
  items: CommerceItem[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onAddToCart: (item: CommerceItem, quantity: number, isWholesale: boolean) => void;
  onBuyNow?: (item: CommerceItem, quantity: number, isWholesale: boolean) => void;
  onSelectTab?: (tab: PortalTab) => void;
  currentUser?: User;
  appliedVoucherCode?: string;
  onSelectVoucher?: (code: string) => void;
  onOrderPlaced?: (order: Order) => void;
  externalSearchQuery?: string;
  externalActivePortal?: PortalFilterType;
  externalSubCategory?: string;
  onResetChildPortal?: () => void;
}

interface MarketplaceCategoryPortalConfig {
  portalId: string;
  badgeEn: string;
  badgeBn: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  accentGradient: string;
  showVouchers?: boolean;
  showFlashDeals?: boolean;
  showRxUploadCta?: boolean;
  topSlot?: React.ReactNode;
  itemMatcher?: (item: CommerceItem) => boolean;
}

interface MarketplaceCategoryPortalProps extends MarketplacePortalBaseProps {
  config: MarketplaceCategoryPortalConfig;
}

export const MarketplaceCategoryPortal: React.FC<MarketplaceCategoryPortalProps> = ({
  config,
  items,
  isLoading = false,
  error = null,
  onRetry,
  onAddToCart,
  onBuyNow,
  onSelectTab,
  currentUser,
  appliedVoucherCode,
  onSelectVoucher,
  onOrderPlaced,
  externalSearchQuery = '',
  externalActivePortal = 'all',
  externalSubCategory = 'all',
  onResetChildPortal,
}) => {
  const { language } = useLanguage();
  const { activeLocation, activeArea } = useLocationSettings();
  const isBn = language === 'bn';

  const [sortBy, setSortBy] = useState<'recommended' | 'price_low' | 'price_high' | 'rating'>('recommended');
  const [selectedLocalCategory, setSelectedLocalCategory] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const [wholesaleQtyMap, setWholesaleQtyMap] = useState<Record<string, number>>({});
  const [addedNoticeMap, setAddedNoticeMap] = useState<Record<string, boolean>>({});
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisibleCount(12);
  }, [config.portalId, externalActivePortal, externalSubCategory, externalSearchQuery, sortBy, selectedLocalCategory]);

  useEffect(() => {
    setSelectedLocalCategory('all');
  }, [config.portalId]);

  const filteredItems = useMemo(() => {
    const normalizedSub = (externalSubCategory || 'all').trim().toLowerCase();
    const normalizedQuery = externalSearchQuery.trim().toLowerCase();

    return items
      .filter((item: any) => {
        if (config.itemMatcher && !config.itemMatcher(item)) return false;

        if (externalActivePortal === 'retail' && item.tradeMode !== 'retail') return false;
        if (externalActivePortal === 'wholesale' && item.tradeMode !== 'wholesale') return false;
        if (
          externalActivePortal === 'nearby' &&
          !matchesAdministrativeArea(activeArea, getListingAdministrativeArea(item))
        ) return false;
        if (externalActivePortal === 'services' && item.type !== 'service') return false;
        if (externalActivePortal === 'demand' && !item.isDemandRequest && !item.badge?.includes('Demand')) return false;
        if (externalActivePortal === 'used' && !item.isUsedItem && !item.badge?.includes('Used')) return false;

        if (normalizedSub && normalizedSub !== 'all') {
          const haystack = `${item.title} ${item.description || ''} ${item.category || ''} ${item.badge || ''} ${item.storeName || ''}`.toLowerCase();
          if (!haystack.includes(normalizedSub)) return false;
        }

        if (selectedLocalCategory !== 'all' && item.category !== selectedLocalCategory) {
          return false;
        }

        if (normalizedQuery) {
          const haystack = `${item.title} ${item.description || ''} ${item.category || ''} ${item.badge || ''} ${item.storeName || ''}`.toLowerCase();
          if (!haystack.includes(normalizedQuery)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (externalActivePortal === 'nearby') {
          return (b.rating || 0) - (a.rating || 0);
        }
        if (sortBy === 'price_low') return a.price - b.price;
        if (sortBy === 'price_high') return b.price - a.price;
        if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
        return 0;
      });
  }, [items, activeArea, config, externalActivePortal, externalSubCategory, externalSearchQuery, sortBy, selectedLocalCategory]);

  const visibleItems = filteredItems.slice(0, visibleCount);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((item) => {
      if (config.itemMatcher && !config.itemMatcher(item)) return;
      const cat = item.category?.trim();
      if (!cat) return;
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [items, config]);

  const featuredStores = useMemo(() => {
    if (config.portalId !== 'mixed-feed' || externalSearchQuery.trim()) return [];
    const storeMap = new Map<string, { name: string; handle: string; count: number; category: string }>();
    items.forEach((item) => {
      if (!item.storeName) return;
      const slug = normalizeHandle(item.storeHandle || item.storeName);
      if (!slug) return;
      const existing = storeMap.get(slug);
      if (existing) {
        existing.count += 1;
      } else {
        storeMap.set(slug, {
          name: item.storeName,
          handle: slug,
          count: 1,
          category: item.category || 'Store',
        });
      }
    });
    return Array.from(storeMap.values()).slice(0, 8);
  }, [config.portalId, externalSearchQuery, items]);

  const discoveryCounts = useMemo(() => {
    let nearbyCount = 0;
    let wholesaleCount = 0;
    let digitalOrServiceCount = 0;
    items.forEach((item) => {
      if (matchesAdministrativeArea(activeArea, getListingAdministrativeArea(item))) nearbyCount += 1;
      if (item.tradeMode === 'wholesale' || item.type === 'wholesale') wholesaleCount += 1;
      if (item.type === 'service' || /digital|software/i.test(`${item.category} ${item.subCategory || ''}`)) {
        digitalOrServiceCount += 1;
      }
    });
    return { nearbyCount, wholesaleCount, digitalOrServiceCount };
  }, [items, activeArea]);

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || visibleCount >= filteredItems.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisibleCount((count) => Math.min(count + 12, filteredItems.length));
      },
      { rootMargin: '360px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredItems.length, visibleCount]);

  const getDynamicTierPrice = (item: CommerceItem, qty: number): number => {
    if (!item.wholesaleTiers || item.wholesaleTiers.length === 0) return item.price;
    let unitPrice = item.price;
    for (const tier of item.wholesaleTiers) {
      if (qty >= tier.minQty) unitPrice = tier.pricePerUnit;
    }
    return unitPrice;
  };

  const handleQtyChange = (itemId: string, qty: number, minQty = 1) => {
    setWholesaleQtyMap((prev) => ({ ...prev, [itemId]: Math.max(minQty, qty) }));
  };

  const handleAddWithFeedback = (item: CommerceItem, isWholesale: boolean) => {
    const qty = wholesaleQtyMap[item.id] || (isWholesale ? item.minWholesaleQty || 25 : 1);
    onAddToCart(item, qty, isWholesale);
    setAddedNoticeMap((prev) => ({ ...prev, [item.id]: true }));
    setTimeout(() => {
      setAddedNoticeMap((prev) => ({ ...prev, [item.id]: false }));
    }, 2000);
  };

  const handleBuyNow = (item: CommerceItem, isWholesale: boolean) => {
    const qty = wholesaleQtyMap[item.id] || (isWholesale ? item.minWholesaleQty || 25 : 1);
    if (onBuyNow) {
      onBuyNow(item, qty, isWholesale);
      return;
    }
    onAddToCart(item, qty, isWholesale);
  };

  return (
    <div className="space-y-5 pb-20 animate-fade-in">
      <section className={`rounded-3xl border border-white/15 bg-gradient-to-r ${config.accentGradient} p-5 sm:p-6 text-white shadow-[0_10px_28px_-12px_rgba(6,78,59,0.45)] overflow-hidden`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/75">
              {isBn ? config.badgeBn : config.badgeEn}
            </p>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              {isBn ? config.titleBn : config.titleEn}
            </h1>
            <p className="text-xs sm:text-sm text-white/85">
              {isBn ? config.subtitleBn : config.subtitleEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {config.showRxUploadCta && (
              <button
                type="button"
                onClick={() => setIsPrescriptionModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-white text-teal-700 font-bold text-xs shadow-sm hover:bg-white/95 transition-colors cursor-pointer"
              >
                {isBn ? 'Rx প্রেসক্রিপশন আপলোড' : 'Upload Rx Prescription'}
              </button>
            )}
            {onResetChildPortal && (
              <button
                type="button"
                onClick={onResetChildPortal}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs backdrop-blur-sm transition-colors cursor-pointer"
              >
                {isBn ? 'সব মার্কেট ফিড' : 'All Mixed Feed'}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="px-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-black tracking-tight tabular-nums text-[var(--pm-text)]">
            {isLoading
              ? isBn
                ? 'পণ্য লোড হচ্ছে...'
                : 'Loading Catalog...'
              : isBn
              ? `${filteredItems.length}টি পণ্য পাওয়া গেছে`
              : `${filteredItems.length} Products Found`}
          </h2>
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] text-[10px] font-bold">
            <Zap className="w-3 h-3" />
            <span>{isBn ? 'লাইভ' : 'Live'}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-semibold text-[var(--pm-text)]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--pm-muted)]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort products"
              className="bg-transparent focus:outline-none text-xs font-bold cursor-pointer"
            >
              <option value="recommended">{isBn ? 'সাজেস্টেড' : 'Recommended'}</option>
              <option value="price_low">{isBn ? 'কম দাম আগে' : 'Price: Low to High'}</option>
              <option value="price_high">{isBn ? 'বেশি দাম আগে' : 'Price: High to Low'}</option>
              <option value="rating">{isBn ? 'সেরা রেটিং' : 'Top Rated'}</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab?.('wholesale')}
            className="min-h-10 px-3.5 py-1.5 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-text)] text-xs font-bold hover:border-[var(--pm-accent)] hover:text-[var(--pm-accent)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Package className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
            <span>{isBn ? 'পাইকারি' : 'Wholesale'}</span>
          </button>
        </div>
      </div>

      {availableCategories.length > 1 && !isLoading && (
        <div
          role="group"
          aria-label={isBn ? 'ক্যাটাগরি শর্টকাট' : 'Category shortcuts'}
          className="flex items-center gap-2 overflow-x-auto no-scrollbar px-0.5 py-0.5"
        >
          <button
            type="button"
            onClick={() => setSelectedLocalCategory('all')}
            aria-pressed={selectedLocalCategory === 'all'}
            className={`min-h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer pm-touch ${
              selectedLocalCategory === 'all'
                ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-xs'
                : 'border border-[var(--pm-border)] bg-[var(--pm-card)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:border-[var(--pm-accent-border)]'
            }`}
          >
            {isBn ? 'সব ক্যাটাগরি' : 'All'}
          </button>
          {availableCategories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => setSelectedLocalCategory((prev) => (prev === cat.name ? 'all' : cat.name))}
              aria-pressed={selectedLocalCategory === cat.name}
              className={`min-h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer pm-touch ${
                selectedLocalCategory === cat.name
                  ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-xs'
                  : 'border border-[var(--pm-border)] bg-[var(--pm-card)] text-[var(--pm-text)] hover:border-[var(--pm-accent-border)]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      )}

      {config.showFlashDeals && !isLoading && (
        <FlashDealsSection
          items={items}
          isBn={isBn}
          onAddToCart={onAddToCart}
        />
      )}

      {featuredStores.length > 0 && !isLoading && (
        <section aria-label={isBn ? 'নির্বাচিত স্টোরসমূহ' : 'Featured stores'} className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-[var(--pm-text)] flex items-center gap-1.5">
              <Store className="h-4 w-4 text-[var(--pm-accent)]" />
              <span>{isBn ? 'জনপ্রিয় স্টোরসমূহ' : 'Featured Stores'}</span>
            </h3>
            <span className="text-[11px] font-mono tabular-nums text-[var(--pm-muted)]">
              {featuredStores.length}
            </span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {featuredStores.map((store) => (
              <Link
                key={store.handle}
                to={`/u/${encodeURIComponent(store.handle)}`}
                className="shrink-0 w-44 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3 hover:border-[var(--pm-accent-border)] hover:bg-[var(--pm-card-hover)] transition-all flex items-center gap-2.5 pm-touch"
              >
                <div className="w-9 h-9 rounded-full bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] font-black text-xs flex items-center justify-center shrink-0">
                  {store.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-bold text-[var(--pm-text)] truncate">{store.name}</span>
                    <ShieldCheck className="h-3 w-3 text-[var(--pm-accent)] shrink-0" />
                  </div>
                  <span className="block text-[10px] text-[var(--pm-muted)] truncate font-mono tabular-nums">
                    {store.category} · {store.count}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {config.portalId === 'mixed-feed' && !externalSearchQuery.trim() && !isLoading && (
        <section aria-label={isBn ? 'বিভাগ অনুযায়ী খুঁজুন' : 'Discovery shortcuts'} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => onSelectTab?.('nearby')}
            className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3.5 text-left hover:border-[var(--pm-accent-border)] hover:bg-[var(--pm-card-hover)] transition-all flex items-center gap-3 cursor-pointer pm-touch"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--pm-text)] truncate">{isBn ? 'কাছাকাছি পণ্য' : 'Nearby Products'}</p>
              <p className="text-[11px] text-[var(--pm-muted)] font-mono tabular-nums truncate">
                {discoveryCounts.nearbyCount} {isBn ? 'টি তালিকা' : 'available'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab?.('wholesale')}
            className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3.5 text-left hover:border-[var(--pm-accent-border)] hover:bg-[var(--pm-card-hover)] transition-all flex items-center gap-3 cursor-pointer pm-touch"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--pm-text)] truncate">{isBn ? 'হোলসেল B2B' : 'Wholesale B2B'}</p>
              <p className="text-[11px] text-[var(--pm-muted)] truncate">
                {discoveryCounts.wholesaleCount} {isBn ? 'টি লট · শীঘ্রই আসছে' : 'lots · Coming Soon'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab?.('services')}
            className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3.5 text-left hover:border-[var(--pm-accent-border)] hover:bg-[var(--pm-card-hover)] transition-all flex items-center gap-3 cursor-pointer pm-touch"
          >
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--pm-text)] truncate">{isBn ? 'ডিজিটাল ও সার্ভিস' : 'Digital & Services'}</p>
              <p className="text-[11px] text-[var(--pm-muted)] font-mono tabular-nums truncate">
                {discoveryCounts.digitalOrServiceCount} {isBn ? 'টি সেবা' : 'listings'}
              </p>
            </div>
          </button>
        </section>
      )}

      {config.topSlot}

      {isLoading ? (
        <MarketplaceGridSkeleton count={6} />
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-8 text-center space-y-3">
          <AlertCircle className="w-9 h-9 text-[var(--pm-danger)] mx-auto" />
          <p className="text-sm font-bold text-[var(--pm-text)]">
            {isBn ? 'পণ্য লোড করতে সমস্যা হয়েছে' : 'Unable to load products'}
          </p>
          <p className="text-xs text-[var(--pm-muted)]">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-11 items-center gap-1.5 px-5 rounded-full bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'আবার চেষ্টা করুন' : 'Try again'}</span>
            </button>
          )}
        </div>
      ) : visibleItems.length > 0 ? (
        <div className="grid grid-cols-1 min-[350px]:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {visibleItems.map((item: any, idx: number) => {
            const isWholesale = item.tradeMode === 'wholesale';
            const currentQty = wholesaleQtyMap[item.id] || (isWholesale ? item.minWholesaleQty || 25 : 1);
            const unitPrice = isWholesale ? getDynamicTierPrice(item, currentQty) : item.price;
            const totalPrice = unitPrice * currentQty;
            const isAddedNotice = addedNoticeMap[item.id];
            const showAdAfter = (idx + 1) % 4 === 0;

            return (
              <React.Fragment key={item.id}>
                <CommerceProductCard
                  item={item}
                  isBn={isBn}
                  currentQty={currentQty}
                  unitPrice={unitPrice}
                  totalPrice={totalPrice}
                  isAddedNotice={isAddedNotice}
                  onQtyChange={handleQtyChange}
                  onAddToCart={handleAddWithFeedback}
                  onBuyNow={handleBuyNow}
                  onSelectTab={onSelectTab}
                  showServiceArea={externalActivePortal === 'nearby'}
                />
                {config.showVouchers !== false && (idx === 1 || (visibleItems.length === 1 && idx === 0)) && (
                  <VoucherDealsStrip
                    key={`voucher_${config.portalId}`}
                    isBn={isBn}
                    appliedVoucherCode={appliedVoucherCode}
                    onSelectVoucher={(code) => onSelectVoucher?.(code)}
                    onOpenPrescriptionModal={() => setIsPrescriptionModalOpen(true)}
                    className="col-span-full"
                  />
                )}
                {showAdAfter && (
                  <PromotionalAdCard
                    key={`ad_card_${config.portalId}_${idx}`}
                    index={Math.floor((idx + 1) / 4) - 1}
                    isBn={isBn}
                    onCtaClick={(adId) => {
                      if (adId === 'ad_2') {
                        setIsPrescriptionModalOpen(true);
                      } else if (adId === 'ad_3') {
                        onSelectTab?.('wallet');
                      } else if (adId === 'ad_4') {
                        onSelectTab?.('demand');
                      } else {
                        setSelectedLocalCategory('all');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="col-span-full"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[var(--pm-text)]">
            {isBn ? 'এই ক্যাটাগরিতে কোনো পণ্য পাওয়া যায়নি' : 'No matching products in this category'}
          </p>
          <p className="text-xs text-[var(--pm-muted)]">
            {isBn ? 'অন্য ফিল্টার বা সব মার্কেটপ্লেস ফিড দেখুন।' : 'Try another filter or return to the full mixed feed.'}
          </p>
          {onResetChildPortal && (
            <button
              type="button"
              onClick={onResetChildPortal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'সব মার্কেট ফিড দেখুন' : 'View All Marketplace'}</span>
            </button>
          )}
        </div>
      )}

      {!isLoading && visibleCount < filteredItems.length && (
        <div
          ref={loadMoreRef}
          aria-label={isBn ? 'আরও পণ্য লোড হচ্ছে' : 'Loading more products'}
          className="grid grid-cols-1 min-[350px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 pt-1"
        >
          <MarketplaceCardSkeleton />
          <div className="hidden min-[350px]:block">
            <MarketplaceCardSkeleton />
          </div>
          <div className="hidden lg:block">
            <MarketplaceCardSkeleton />
          </div>
        </div>
      )}

      <PrescriptionUploadModal
        isOpen={isPrescriptionModalOpen}
        onClose={() => setIsPrescriptionModalOpen(false)}
        isBn={isBn}
        currentUser={
          currentUser || {
            id: 'guest_buyer',
            name: 'Guest Buyer',
            handle: '@guest',
            avatar: DEFAULT_AVATAR_URL,
            role: 'consumer',
            isVendor: false,
            location: activeLocation || 'Dhaka, Bangladesh',
            balance: 0,
          }
        }
        onOrderCreated={(order) => {
          onOrderPlaced?.(order);
        }}
      />
    </div>
  );
};
