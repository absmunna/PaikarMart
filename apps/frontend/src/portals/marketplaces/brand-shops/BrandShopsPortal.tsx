import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { CommerceItem, SellerListing } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  CommerceProductCard,
  OtherSellersModal,
  getSellerListingsForMasterProduct,
} from '@/features/marketplace';
import { MarketplaceGridSkeleton } from '@/design-system/components';
import { MarketplacePortalBaseProps } from '@/portals/marketplaces/shared/MarketplaceCategoryPortal';

type BrandCategory = 'All' | 'Electronics' | 'Fashion' | 'Grocery';

interface BrandMeta {
  id: string;
  name: string;
  category: Exclude<BrandCategory, 'All'>;
  logo: string;
  taglineEn: string;
  taglineBn: string;
  badge: string;
  keywords: string[];
}

const FEATURED_BRANDS: BrandMeta[] = [
  {
    id: 'apple',
    name: 'Apple',
    category: 'Electronics',
    logo: 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Official Apple Flagship Store · Authorised Warranty',
    taglineBn: 'অফিসিয়াল অ্যাপল ফ্ল্যাগশিপ স্টোর · অথরাইজড ওয়ারেন্টি',
    badge: 'Official Flagship',
    keywords: ['apple', 'iphone'],
  },
  {
    id: 'samsung',
    name: 'Samsung',
    category: 'Electronics',
    logo: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Galaxy AI, Smart TVs & Home Appliances',
    taglineBn: 'গ্যালাক্সি এআই, স্মার্ট টিভি ও হোম অ্যাপ্লায়েন্স',
    badge: 'Authorized Store',
    keywords: ['samsung'],
  },
  {
    id: 'walton',
    name: 'Walton',
    category: 'Electronics',
    logo: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Made in Bangladesh · Smart Refrigerators & ACs',
    taglineBn: 'মেইড ইন বাংলাদেশ · স্মার্ট রেফ্রিজারেটর ও এসি',
    badge: 'National Brand',
    keywords: ['walton'],
  },
  {
    id: 'vision',
    name: 'Vision',
    category: 'Electronics',
    logo: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Pran-RFL Electronics & Smart Entertainment',
    taglineBn: 'প্রাণ-আরএফএল ইলেকট্রনিক্স ও স্মার্ট এন্টারটেইনমেন্ট',
    badge: 'Verified Brand',
    keywords: ['vision', 'rfl'],
  },
  {
    id: 'bata',
    name: 'Bata',
    category: 'Fashion',
    logo: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Executive Footwear & Genuine Leather Comfort',
    taglineBn: 'এক্সিকিউটিভ জুতো ও জেনুইন লেদার কমফোর্ট',
    badge: 'Official Store',
    keywords: ['bata'],
  },
  {
    id: 'apex',
    name: 'Apex',
    category: 'Fashion',
    logo: 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Venturini Italian Styling & Casual Loafers',
    taglineBn: 'ভেন্তুরিনি ইতালিয়ান স্টাইল ও ক্যাজুয়াল লোফার্স',
    badge: 'Flagship Partner',
    keywords: ['apex', 'venturini'],
  },
  {
    id: 'pran',
    name: 'Pran',
    category: 'Grocery',
    logo: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Pure Foods, Juices & Household Essentials',
    taglineBn: 'পিউর ফুডস, জুস ও নিত্যপ্রয়োজনীয় সামগ্রী',
    badge: 'Top Grocery Brand',
    keywords: ['pran', 'frutika'],
  },
  {
    id: 'akij',
    name: 'Akij',
    category: 'Grocery',
    logo: 'https://images.unsplash.com/photo-1584727638096-042c45049ebe?auto=format&fit=crop&w=160&h=160&q=80',
    taglineEn: 'Akij Ventures Premium Atta, Flour & Commodities',
    taglineBn: 'আকিজ ভেঞ্চারস প্রিমিয়াম আটা, ময়দা ও কমোডিটিস',
    badge: 'Verified Supplier',
    keywords: ['akij'],
  },
];

const CATEGORY_LABELS: Record<BrandCategory, { en: string; bn: string }> = {
  All: { en: 'All Categories', bn: 'সকল ক্যাটাগরি' },
  Electronics: { en: 'Electronics & Appliances', bn: 'ইলেকট্রনিক্স ও অ্যাপ্লায়েন্স' },
  Fashion: { en: 'Fashion & Footwear', bn: 'ফ্যাশন ও ফুটওয়্যার' },
  Grocery: { en: 'Grocery & Daily Needs', bn: 'গ্রোসারি ও নিত্যপণ্য' },
};

function matchesBrand(item: CommerceItem, brand: BrandMeta): boolean {
  const haystack = `${item.brand || ''} ${item.storeName || ''} ${item.title || ''} ${item.description || ''}`.toLowerCase();
  return brand.keywords.some((kw) => haystack.includes(kw));
}

function resolveBuyBoxListing(item: CommerceItem, overrideOffer?: SellerListing): {
  offers: SellerListing[];
  winner: SellerListing | null;
} {
  const offers = item.masterProductId
    ? getSellerListingsForMasterProduct(item.masterProductId)
    : [];

  if (offers.length === 0) {
    return { offers: [], winner: overrideOffer || null };
  }

  if (overrideOffer) {
    return { offers, winner: overrideOffer };
  }

  const flaggedWinner = offers.find((offer) => offer.isBuyBoxWinner);
  if (flaggedWinner) {
    return { offers, winner: flaggedWinner };
  }

  const sortedByLanded = [...offers].sort(
    (a, b) =>
      Number(a.price || 0) + Number(a.shippingFee ?? 0) -
      (Number(b.price || 0) + Number(b.shippingFee ?? 0))
  );
  return { offers, winner: sortedByLanded[0] || null };
}

export const BrandShopsPortal: React.FC<MarketplacePortalBaseProps> = ({
  items,
  isLoading = false,
  onAddToCart,
  onBuyNow,
  onSelectTab,
  externalSearchQuery = '',
  onResetChildPortal,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [selectedCategory, setSelectedCategory] = useState<BrandCategory>('All');
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [wholesaleQtyMap, setWholesaleQtyMap] = useState<Record<string, number>>({});
  const [addedNoticeMap, setAddedNoticeMap] = useState<Record<string, boolean>>({});
  const [selectedOffersByProduct, setSelectedOffersByProduct] = useState<Record<string, SellerListing>>({});
  const [compareModalState, setCompareModalState] = useState<{
    product: CommerceItem;
    offers: SellerListing[];
    currentSellerId?: string;
  } | null>(null);

  const activeBrand = useMemo(
    () => FEATURED_BRANDS.find((b) => b.id === selectedBrandId) || null,
    [selectedBrandId]
  );

  const visibleBrands = useMemo(() => {
    if (selectedCategory === 'All') return FEATURED_BRANDS;
    return FEATURED_BRANDS.filter((b) => b.category === selectedCategory);
  }, [selectedCategory]);

  const brandsGroupedByCategory = useMemo(() => {
    const groups: { category: Exclude<BrandCategory, 'All'>; brands: BrandMeta[] }[] = [];
    const order: Exclude<BrandCategory, 'All'>[] = ['Electronics', 'Fashion', 'Grocery'];
    for (const cat of order) {
      const matched = visibleBrands.filter((b) => b.category === cat);
      if (matched.length > 0) {
        groups.push({ category: cat, brands: matched });
      }
    }
    return groups;
  }, [visibleBrands]);

  const storeProducts = useMemo(() => {
    const query = externalSearchQuery.trim().toLowerCase();
    return items
      .filter((item) => {
        if (activeBrand) {
          if (!matchesBrand(item, activeBrand)) return false;
        } else {
          const matchesVisibleBrand = visibleBrands.some((b) => matchesBrand(item, b));
          if (!matchesVisibleBrand) return false;
        }
        if (query) {
          const text = `${item.title} ${item.brand || ''} ${item.storeName} ${item.description || ''}`.toLowerCase();
          if (!text.includes(query)) return false;
        }
        return true;
      })
      .map((item) => {
        const { offers, winner } = resolveBuyBoxListing(item, selectedOffersByProduct[item.id]);
        const effectiveItem: CommerceItem = winner
          ? {
              ...item,
              price: winner.price,
              shippingFee: winner.shippingFee ?? item.shippingFee,
              storeId: winner.sellerId,
              storeName: winner.sellerName,
              deliveryEta: winner.deliveryEta || item.deliveryEta,
              masterOfferCount: offers.length,
            }
          : item;
        return { item: effectiveItem, rawItem: item, offers, winner };
      });
  }, [items, activeBrand, visibleBrands, externalSearchQuery, selectedOffersByProduct]);

  const handleQtyChange = (itemId: string, nextQty: number, minQty: number) => {
    setWholesaleQtyMap((prev) => ({
      ...prev,
      [itemId]: Math.max(minQty, nextQty),
    }));
  };

  const handleAddWithFeedback = (item: CommerceItem, isWholesale: boolean) => {
    const qty = wholesaleQtyMap[item.id] || (isWholesale ? item.minWholesaleQty || 25 : 1);
    onAddToCart(item, qty, isWholesale);
    setAddedNoticeMap((prev) => ({ ...prev, [item.id]: true }));
    window.setTimeout(() => {
      setAddedNoticeMap((prev) => ({ ...prev, [item.id]: false }));
    }, 1500);
  };

  const handleBuyNow = (item: CommerceItem, isWholesale: boolean) => {
    const qty = wholesaleQtyMap[item.id] || (isWholesale ? item.minWholesaleQty || 25 : 1);
    if (onBuyNow) {
      onBuyNow(item, qty, isWholesale);
      return;
    }
    handleAddWithFeedback(item, isWholesale);
  };

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-600 via-rose-600 to-indigo-700 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[10px] font-black uppercase tracking-[0.16em]">
              <Award className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {isBn
                  ? 'মার্কেটপ্লেস হাব · অফিসিয়াল ব্র্যান্ড শপ ও বাইবক্স'
                  : 'Marketplace Hub · Official Brand Shops & Buybox'}
              </span>
            </div>

            {activeBrand ? (
              <div className="flex items-center gap-3.5 pt-1">
                <img
                  src={activeBrand.logo}
                  alt={activeBrand.name}
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-white/40 bg-white shrink-0"
                />
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
                    <span>
                      {isBn ? `${activeBrand.name} অফিসিয়াল শপ` : `${activeBrand.name} Flagship Store`}
                    </span>
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  </h1>
                  <p className="text-xs sm:text-sm text-white/90">
                    {isBn ? activeBrand.taglineBn : activeBrand.taglineEn}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {isBn ? 'অফিসিয়াল ব্র্যান্ড শপ ও বাইবক্স স্টোর' : 'Official Brand Shops & Buybox Stores'}
                </h1>
                <p className="text-xs sm:text-sm text-white/90">
                  {isBn
                    ? 'ক্যাটাগরি অনুযায়ী ব্র্যান্ড সিলেক্ট করুন এবং প্রতিটি পণ্যে সেরা সেলারের বাইবক্স মূল্যে কিনুন।'
                    : 'Browse brands by category, tap any brand to enter its store, and shop at the winning seller Buybox price.'}
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeBrand ? (
              <button
                type="button"
                onClick={() => setSelectedBrandId(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-gray-900 font-bold text-xs shadow-sm hover:bg-white/95 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isBn ? 'সব ব্র্যান্ড শপ' : 'All Brand Shops'}</span>
              </button>
            ) : (
              onResetChildPortal && (
                <button
                  type="button"
                  onClick={onResetChildPortal}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs backdrop-blur-sm transition cursor-pointer"
                >
                  {isBn ? 'সব মার্কেট ফিড' : 'All Mixed Feed'}
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Category Switcher (when browsing directory) */}
      {!activeBrand && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[var(--pm-border)]">
            <span className="text-xs font-bold text-[var(--pm-muted)] uppercase tracking-wider mr-1">
              {isBn ? 'ক্যাটাগরি:' : 'Category:'}
            </span>
            {(['All', 'Electronics', 'Fashion', 'Grocery'] as BrandCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-2xl text-xs font-bold transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[var(--pm-accent)] text-white shadow-sm'
                    : 'bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-text)] hover:border-[var(--pm-accent)]/50'
                }`}
              >
                {isBn ? CATEGORY_LABELS[cat].bn : CATEGORY_LABELS[cat].en}
              </button>
            ))}
          </div>

          {/* Brands Grouped by Category */}
          <div className="space-y-6">
            {brandsGroupedByCategory.map((group) => (
              <section key={group.category} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-black text-[var(--pm-text)] flex items-center gap-2">
                    <Store className="w-4 h-4 text-[var(--pm-accent)]" />
                    <span>
                      {isBn ? CATEGORY_LABELS[group.category].bn : CATEGORY_LABELS[group.category].en}
                    </span>
                  </h2>
                  <span className="text-[11px] font-bold text-[var(--pm-muted)]">
                    {group.brands.length} {isBn ? 'টি ব্র্যান্ড' : 'Brands'}
                  </span>
                </div>

                <div className="grid grid-cols-1 min-[350px]:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {group.brands.map((brand) => {
                    const count = items.filter((item) => matchesBrand(item, brand)).length;
                    return (
                      <button
                        key={brand.id}
                        type="button"
                        onClick={() => setSelectedBrandId(brand.id)}
                        className="group p-4 rounded-3xl bg-[var(--pm-card)] border border-[var(--pm-border)] hover:border-[var(--pm-accent)] hover:shadow-lg transition-all text-left flex flex-col justify-between space-y-3 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[var(--pm-border)] bg-[var(--pm-surface)] shrink-0">
                            <img
                              src={brand.logo}
                              alt={brand.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            {brand.badge}
                          </span>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <h3 className="text-base font-black text-[var(--pm-text)] group-hover:text-[var(--pm-accent)] transition-colors">
                              {brand.name}
                            </h3>
                            <span className="text-[10px] font-bold text-[var(--pm-muted)]">
                              {count} {isBn ? 'পণ্য' : 'items'}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--pm-muted)] line-clamp-2">
                            {isBn ? brand.taglineBn : brand.taglineEn}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-[var(--pm-border)] flex items-center justify-between text-xs font-bold text-[var(--pm-accent)]">
                          <span>{isBn ? 'ব্র্যান্ড স্টোরে প্রবেশ করুন' : 'Enter Brand Store'}</span>
                          <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Brand Store / Buybox Products Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1">
          <div>
            <h2 className="text-lg font-black text-[var(--pm-text)]">
              {activeBrand
                ? isBn
                  ? `${activeBrand.name} স্টোরের পণ্য ও বাইবক্স অফার`
                  : `${activeBrand.name} Store Catalog & Buybox Pricing`
                : isBn
                ? 'ব্র্যান্ড শপ ও বাইবক্স প্রাইসিং'
                : 'Featured Brand Products & Buybox Pricing'}
            </h2>
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn
                ? 'প্রতিটি পণ্যে একাধিক ভেরিফাইড সেলারের মধ্যে সেরা বাইবক্স মূল্য প্রদর্শিত হচ্ছে।'
                : 'Each product shows the active Buybox winner price across verified sellers.'}
            </p>
          </div>
          <span className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-bold text-[var(--pm-text)]">
            {storeProducts.length} {isBn ? 'টি পণ্য' : 'Products'}
          </span>
        </div>

        {isLoading ? (
          <MarketplaceGridSkeleton count={6} />
        ) : storeProducts.length === 0 ? (
          <div className="rounded-3xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-10 text-center space-y-3">
            <ShoppingBag className="w-10 h-10 text-[var(--pm-muted)] mx-auto opacity-60" />
            <p className="text-sm font-bold text-[var(--pm-text)]">
              {isBn ? 'এই ব্র্যান্ড স্টোরে এখনো কোনো পণ্য পাওয়া যায়নি' : 'No products available in this brand store yet'}
            </p>
            {activeBrand && (
              <button
                type="button"
                onClick={() => setSelectedBrandId(null)}
                className="px-4 py-2 rounded-xl bg-[var(--pm-accent)] text-white text-xs font-bold cursor-pointer"
              >
                {isBn ? 'অন্য ব্র্যান্ড দেখুন' : 'Browse Other Brands'}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[350px]:grid-cols-2 lg:grid-cols-3 gap-4">
            {storeProducts.map(({ item, offers, winner }) => {
              const currentQty = wholesaleQtyMap[item.id] || 1;
              const unitPrice = item.price;
              const totalPrice = unitPrice * currentQty;
              const isAddedNotice = Boolean(addedNoticeMap[item.id]);

              return (
                <div key={item.id} className="flex flex-col space-y-2">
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
                  />

                  {winner && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="font-bold text-[var(--pm-text)] truncate">
                          {isBn ? 'বাইবক্স:' : 'Buybox:'} {winner.sellerName}
                        </span>
                        <span className="font-mono font-black text-[var(--pm-accent)] shrink-0">
                          ৳{winner.price.toLocaleString()}
                        </span>
                      </div>

                      {offers.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setCompareModalState({
                              product: item,
                              offers,
                              currentSellerId: winner.sellerId,
                            })
                          }
                          className="inline-flex items-center gap-1 font-bold text-[var(--pm-accent)] hover:underline shrink-0 cursor-pointer"
                        >
                          <Users className="w-3 h-3" />
                          <span>
                            {isBn ? `${offers.length} সেলার` : `${offers.length} sellers`}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {compareModalState && (
        <OtherSellersModal
          productTitle={compareModalState.product.title}
          pmin={compareModalState.product.pmin}
          masterProductId={compareModalState.product.masterProductId}
          sellerListings={compareModalState.offers}
          currentSellerId={compareModalState.currentSellerId}
          isOpen={true}
          onClose={() => setCompareModalState(null)}
          onSelectSellerListing={(listing) => {
            setSelectedOffersByProduct((prev) => ({
              ...prev,
              [compareModalState.product.id]: listing,
            }));
            setCompareModalState(null);
          }}
        />
      )}
    </div>
  );
};
