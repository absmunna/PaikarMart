import React from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeHandle } from '@paikarmart/shared';
import { MapPin, Star, ShieldCheck, Minus, Plus, MessageSquare, Wrench, ShoppingBag, Check, Scale } from 'lucide-react';
import { CommerceItem, PortalTab } from '@/types';
import { DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { useProductComparison } from '@/features/marketplace/hooks/useProductComparison';
import { formatAdministrativeArea } from '@/utils/administrativeArea';
import { ContentCard, ContentCardMedia } from '@/components/shared/CardPrimitives';
import { ProductCardActionRow } from '@/features/marketplace/components/ProductCardActionRow';

interface CommerceProductCardProps {
  item: any;
  isBn: boolean;
  currentQty: number;
  unitPrice: number;
  totalPrice: number;
  isAddedNotice: boolean;
  onQtyChange: (itemId: string, qty: number, minQty: number) => void;
  onAddToCart: (item: CommerceItem, isWholesale: boolean) => void;
  onBuyNow: (item: CommerceItem, isWholesale: boolean) => void;
  onSelectTab?: (tab: PortalTab) => void;
  showServiceArea?: boolean;
}

export const CommerceProductCard: React.FC<CommerceProductCardProps> = ({
  item,
  isBn,
  currentQty,
  unitPrice,
  totalPrice,
  isAddedNotice,
  onQtyChange,
  onAddToCart,
  onBuyNow,
  onSelectTab,
  showServiceArea = false,
}) => {
  const navigate = useNavigate();
  const { isCompared, toggleCompare } = useProductComparison();
  const compared = isCompared(item.id);
  const isWholesale = item.tradeMode === 'wholesale';
  const isDemand = item.isDemandRequest || item.badge?.includes('Demand');
  const isUsed = item.isUsedItem || item.badge?.includes('Used');
  const isService = item.type === 'service';
  const locationLabel = showServiceArea
    ? formatAdministrativeArea(item.serviceArea) || item.storeAddress
    : item.proximityDistance;

  const hasDiscount = Boolean(item.originalPrice && item.originalPrice > unitPrice);
  const discountPct =
    hasDiscount && item.originalPrice
      ? Math.round(((item.originalPrice - unitPrice) / item.originalPrice) * 100)
      : 0;

  const handleViewDetails = () => {
    navigate(`/hub/marketplace/product/${item.id}`);
  };

  return (
    <ContentCard
      onClick={handleViewDetails}
      className={`p-2 sm:p-2.5 transition-all shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:-translate-y-0.5 hover:shadow-md flex flex-col justify-between space-y-2 sm:space-y-2.5 group cursor-pointer ${
        isDemand
          ? 'border-orange-500/30 hover:border-orange-500/60'
          : isUsed
            ? 'border-teal-500/30 hover:border-teal-500/60'
            : isWholesale
              ? 'border-amber-500/30 hover:border-amber-500/60'
              : 'border-[var(--pm-border)] hover:border-[var(--pm-accent-border)]'
      }`}
    >
      <div className="space-y-2">
        <ContentCardMedia className="group aspect-square sm:aspect-[4/3] rounded-2xl bg-[var(--pm-surface)]">
          <img
            src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
            alt={item.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
            }}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />

          {(item.galleryImages?.length || item.sellerRealPhotos?.length) ? (
            <span className="hidden sm:inline-block absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-md">
              {(item.galleryImages?.length || 0) + (item.sellerRealPhotos?.length || 0) + 1}{' '}
              {isBn ? 'টি ছবি' : 'photos'}
            </span>
          ) : null}

          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {hasDiscount && discountPct > 0 ? (
              <span className="rounded-full bg-[#FF4747] px-2 py-0.5 text-[9px] font-extrabold text-white shadow-sm font-mono tabular-nums">
                -{discountPct}%
              </span>
            ) : isDemand ? (
              <span className="bg-black/65 backdrop-blur-md border border-orange-500/30 px-2 py-0.5 rounded-full text-orange-400 text-[9px] font-extrabold uppercase tracking-wider">
                {isBn ? 'চাহিদা' : 'RFQ'}
              </span>
            ) : isUsed ? (
              <span className="bg-black/65 backdrop-blur-md border border-teal-500/30 px-2 py-0.5 rounded-full text-teal-300 text-[9px] font-extrabold uppercase tracking-wider">
                {isBn ? 'ব্যবহৃত' : 'Used'}
              </span>
            ) : isWholesale ? (
              <span className="bg-black/65 backdrop-blur-md border border-amber-500/30 px-2 py-0.5 rounded-full text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                {isBn ? 'পাইকারি' : 'Wholesale'}
              </span>
            ) : isService ? (
              <span className="bg-black/65 backdrop-blur-md border border-purple-500/30 px-2 py-0.5 rounded-full text-purple-300 text-[9px] font-extrabold uppercase tracking-wider">
                {isBn ? 'সার্ভিস' : 'Service'}
              </span>
            ) : (
              <span className="bg-black/65 backdrop-blur-md border border-white/20 px-2 py-0.5 rounded-full text-white text-[9px] font-extrabold uppercase tracking-wider">
                {isBn ? 'রিটেইল' : 'Retail'}
              </span>
            )}
          </div>

          {typeof item.rating === 'number' && (
            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/10 text-amber-400 text-[9px] font-bold flex items-center gap-0.5 font-mono tabular-nums">
              <Star className="w-2.5 h-2.5 fill-amber-400" />
              <span>{item.rating.toFixed(1)}</span>
              {typeof item.reviewsCount === 'number' && item.reviewsCount > 0 && (
                <span className="text-white/75">({item.reviewsCount})</span>
              )}
            </div>
          )}
        </ContentCardMedia>

        <ProductCardActionRow
          item={item}
          isBn={isBn}
          onAddToCart={onAddToCart}
          className="-mx-2 sm:-mx-2.5 -mt-2"
        />

        <div className="space-y-1 px-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/u/${normalizeHandle(item.storeHandle || item.storeName)}`);
              }}
              className="text-[10px] font-bold text-[var(--pm-muted)] hover:text-[var(--pm-accent)] truncate flex items-center gap-1 cursor-pointer min-w-0"
            >
              <span className="hover:underline truncate">{item.storeName}</span>
              <ShieldCheck className="w-2.5 h-2.5 text-[var(--pm-accent)] shrink-0" />
            </button>
            {locationLabel && !isWholesale && (
              <div className="hidden sm:flex items-center gap-0.5 text-[8px] font-bold text-[var(--pm-muted)] shrink-0">
                <MapPin className="w-2 h-2" />
                <span>{locationLabel}</span>
              </div>
            )}
          </div>

          <h4 className="text-xs sm:text-[13px] font-black text-[var(--pm-text)] line-clamp-1 group-hover:text-[var(--pm-accent)] transition-colors leading-tight">
            {item.title}
          </h4>

          <p className="hidden sm:line-clamp-2 text-[10px] leading-4 text-[var(--pm-muted)]">
            {item.description}
          </p>

          <div className="flex items-center justify-between gap-1.5 text-[9px] font-semibold text-[var(--pm-muted)]">
            <span className="truncate">
              {item.brand || item.category}
              {item.pmin ? <span className="hidden sm:inline font-mono"> · {item.pmin}</span> : null}
            </span>
            <span className={item.inStock ? 'text-[var(--pm-success)] shrink-0' : 'text-rose-500 shrink-0'}>
              {item.inStock ? (isBn ? 'স্টকে' : 'In stock') : isBn ? 'স্টক শেষ' : 'Out'}
            </span>
          </div>

          {!isWholesale && Array.isArray(item.variantOptions) && item.variantOptions.length > 0 && (
            <p className="text-[10px] text-[var(--pm-muted)] truncate">
              {item.variantOptions
                .slice(0, 2)
                .map((opt: any) => `${opt.label}: ${opt.values?.slice(0, 2).join(', ')}`)
                .join(' · ')}
            </p>
          )}

          {isWholesale && item.wholesaleTiers && item.wholesaleTiers.length > 0 && (
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              {item.wholesaleTiers.slice(0, 3).map((t: any, idx: number) => (
                <div key={idx} className="bg-[var(--pm-surface)] p-0.5 rounded-lg text-center border border-[var(--pm-border)]">
                  <span className="block text-[7px] font-bold text-[var(--pm-muted)] uppercase tracking-tighter tabular-nums">{t.minQty}+</span>
                  <span className="text-[8px] text-amber-500 font-black font-mono tabular-nums">৳{t.pricePerUnit}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-[var(--pm-border)] px-0.5">
        <div className="flex items-end justify-between gap-1.5">
          <div className="min-w-0">
            <span className="text-[8px] text-[var(--pm-muted)] font-bold uppercase block leading-none mb-0.5">
              {isDemand ? (isBn ? 'বাজেট' : 'Budget') : isBn ? 'মূল্য' : 'Price'}
            </span>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <p className="text-sm sm:text-base font-mono tabular-nums font-black text-[var(--pm-text)] leading-none">
                ৳{unitPrice.toLocaleString()}
              </p>
              {hasDiscount && item.originalPrice && (
                <span className="text-[10px] font-mono tabular-nums text-[var(--pm-muted)] line-through leading-none">
                  ৳{item.originalPrice.toLocaleString()}
                </span>
              )}
            </div>
            {typeof item.masterOfferCount === 'number' && item.masterOfferCount > 1 && (
              <span className="text-[9px] font-semibold text-[var(--pm-accent)] block mt-0.5">
                {isBn ? `${item.masterOfferCount} জন সেলার` : `${item.masterOfferCount} sellers`}
              </span>
            )}
          </div>

          {isWholesale && (
            <div className="text-right shrink-0">
              <span className="text-[8px] text-[var(--pm-muted)] font-bold uppercase block leading-none mb-0.5">
                {isBn ? 'মোট' : 'Total'}
              </span>
              <p className="text-[11px] font-mono tabular-nums font-black text-amber-500 leading-none">
                ৳{totalPrice.toLocaleString()}
              </p>
            </div>
          )}
        </div>

        {isWholesale && (
          <div className="flex items-center justify-between bg-[var(--pm-surface)] px-2.5 py-1 rounded-full border border-[var(--pm-border)]">
            <span className="text-[9px] font-bold text-[var(--pm-muted)] uppercase tracking-tight tabular-nums">
              {isBn ? `মিনিমাম: ${item.minWholesaleQty || 25}` : `Min: ${item.minWholesaleQty || 25}`}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={isBn ? 'পরিমাণ কমান' : 'Decrease quantity'}
                onClick={(e) => {
                  e.stopPropagation();
                  onQtyChange(item.id, currentQty - 5, item.minWholesaleQty || 25);
                }}
                className="w-6 h-6 rounded-full bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-text)] flex items-center justify-center cursor-pointer hover:bg-[var(--pm-card-hover)] active:scale-90"
              >
                <Minus className="w-2.5 h-2.5" />
              </button>
              <span className="text-xs font-mono tabular-nums font-black min-w-[20px] text-center">{currentQty}</span>
              <button
                type="button"
                aria-label={isBn ? 'পরিমাণ বাড়ান' : 'Increase quantity'}
                onClick={(e) => {
                  e.stopPropagation();
                  onQtyChange(item.id, currentQty + 5, item.minWholesaleQty || 25);
                }}
                className="w-6 h-6 rounded-full bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-text)] flex items-center justify-center cursor-pointer hover:bg-[var(--pm-card-hover)] active:scale-90"
              >
                <Plus className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        )}

        <div className="relative">
          {isAddedNotice && (
            <div className="absolute inset-x-0 -top-9 z-10 flex justify-center animate-slide-up">
              <div className="bg-[var(--pm-success)] text-white text-[9px] font-black uppercase py-1 px-2.5 rounded-full shadow-xl flex items-center gap-1">
                <Check className="w-2.5 h-2.5" />
                <span>{isBn ? 'কার্টে যুক্ত' : 'Added'}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                toggleCompare(item);
              }}
              aria-pressed={compared}
              aria-label={
                compared
                  ? isBn
                    ? 'তুলনা থেকে সরান'
                    : 'Remove from compare'
                  : isBn
                    ? 'তুলনায় যোগ করুন'
                    : 'Add to compare'
              }
              title={
                compared
                  ? isBn
                    ? 'তুলনা থেকে সরান'
                    : 'Remove from compare'
                  : isBn
                    ? 'তুলনায় যোগ করুন'
                    : 'Add to compare'
              }
              className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--pm-accent)] ${
                compared
                  ? 'border-transparent bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-xs'
                  : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-muted)] hover:text-[var(--pm-accent)] hover:border-[var(--pm-accent-border)]'
              }`}
            >
              {compared ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Scale className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            </button>
            <div className="min-w-0 flex-1">
              {isDemand ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/portal/demand');
                  }}
                  className="w-full min-h-9 sm:min-h-10 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold text-[10px] uppercase tracking-wide shadow-xs transition-all active:scale-[0.98] flex items-center justify-center gap-1 cursor-pointer pm-touch px-2"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isBn ? 'প্রস্তাব পাঠান' : 'Send Quote'}</span>
                </button>
              ) : isUsed ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/portal/messages');
                  }}
                  className="w-full min-h-9 sm:min-h-10 rounded-full bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white font-bold text-[10px] uppercase tracking-wide shadow-xs transition-all active:scale-[0.98] flex items-center justify-center gap-1 cursor-pointer pm-touch px-2"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isBn ? 'মেসেজ দিন' : 'Message'}</span>
                </button>
              ) : isService ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectTab) {
                      onSelectTab('services');
                    } else {
                      navigate('/hub/services');
                    }
                  }}
                  className="w-full min-h-9 sm:min-h-10 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-[10px] uppercase tracking-wide shadow-xs transition-all active:scale-[0.98] flex items-center justify-center gap-1 cursor-pointer pm-touch px-2"
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isBn ? 'বুকিং দিন' : 'Book Now'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBuyNow(item, isWholesale);
                  }}
                  aria-label={isBn ? 'এখনই কিনুন' : 'Buy product now'}
                  className={`w-full min-h-9 sm:min-h-10 rounded-full font-bold text-[10px] sm:text-[11px] uppercase tracking-wide shadow-xs transition-all active:scale-[0.98] flex items-center justify-center gap-1 cursor-pointer pm-touch px-2 ${
                    isWholesale
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950'
                      : 'bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)]'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{isBn ? 'কিনুন' : 'Buy Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </ContentCard>
  );
};
