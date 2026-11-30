import React from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeHandle } from '@paikarmart/shared';
import { MapPin, Star, ShieldCheck, Minus, Plus, MessageSquare, Wrench, ShoppingBag, Check, Scale } from 'lucide-react';
import { CommerceItem, PortalTab } from '@/types';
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
  showServiceArea = false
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

  const handleViewDetails = () => {
    navigate(`/hub/marketplace/product/${item.id}`);
  };

  return (
    <ContentCard
      onClick={handleViewDetails}
      className={`p-2.5 transition-all duration-300 hover:shadow-xl hover:-translate-y-1 flex flex-col justify-between space-y-2.5 group cursor-pointer premium-shadow active-scale ${
        isDemand
          ? 'border-orange-500/30 hover:border-orange-500/60'
          : isUsed
          ? 'border-teal-500/30 hover:border-teal-500/60'
          : isWholesale
          ? 'border-amber-500/30 hover:border-amber-500/60'
          : 'border-[var(--pm-border)] hover:border-[var(--pm-accent)]'
      }`}
    >
      <div className="space-y-2.5">
        <ContentCardMedia className="group aspect-[4/3] rounded-[1.5rem]">
          <img
            src={item.imageUrl || 'https://images.unsplash.com/photo-1585478259715-876a6a81fc08?auto=format&fit=crop&w=600&h=450&q=80'}
            alt={item.title}
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.src = '/assets/images/paikarmart_fresh_grocery_1794489814176.jpg';
            }}
            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
          />

          {(item.galleryImages?.length || item.sellerRealPhotos?.length) && (
            <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[9px] font-bold text-white backdrop-blur-md">
              {(item.galleryImages?.length || 0) + (item.sellerRealPhotos?.length || 0) + 1} photos
            </span>
          )}

          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {isDemand ? (
              <span className="bg-black/60 backdrop-blur-md border border-orange-500/30 px-2.5 py-0.5 rounded-full text-orange-400 text-[9px] font-extrabold uppercase tracking-wider">
                RFQ
              </span>
            ) : isUsed ? (
              <span className="bg-black/60 backdrop-blur-md border border-teal-500/30 px-2.5 py-0.5 rounded-full text-teal-300 text-[9px] font-extrabold uppercase tracking-wider">
                Used
              </span>
            ) : isWholesale ? (
              <span className="bg-black/60 backdrop-blur-md border border-amber-500/30 px-2.5 py-0.5 rounded-full text-amber-300 text-[9px] font-extrabold uppercase tracking-wider">
                Wholesale
              </span>
            ) : isService ? (
              <span className="bg-black/60 backdrop-blur-md border border-purple-500/30 px-2.5 py-0.5 rounded-full text-purple-300 text-[9px] font-extrabold uppercase tracking-wider">
                Service
              </span>
            ) : (
              <span className="bg-black/60 backdrop-blur-md border border-white/20 px-2.5 py-0.5 rounded-full text-white text-[9px] font-extrabold uppercase tracking-wider">
                Retail
              </span>
            )}
          </div>

          {item.rating && (
            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-amber-400 text-[9px] font-bold flex items-center gap-0.5">
              <Star className="w-2.5 h-2.5 fill-amber-400" />
              <span>{item.rating.toFixed(1)}</span>
            </div>
          )}
        </ContentCardMedia>

        <ProductCardActionRow
          item={item}
          isBn={isBn}
          onAddToCart={onAddToCart}
          className="-mx-2.5 -mt-2.5"
        />

        <div className="space-y-1 px-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/u/${normalizeHandle(item.storeHandle || item.storeName)}`);
              }}
              className="text-[10px] font-bold text-[var(--pm-muted)] hover:text-[var(--pm-accent)] truncate flex items-center gap-1 cursor-pointer"
            >
              <span className="hover:underline truncate">{item.storeName}</span>
              <ShieldCheck className="w-2.5 h-2.5 text-[var(--pm-accent)] shrink-0" />
            </button>
            {locationLabel && !isWholesale && (
              <div className="flex items-center gap-0.5 text-[8px] font-bold text-[var(--pm-muted)]">
                <MapPin className="w-2 h-2" />
                <span>{locationLabel}</span>
              </div>
            )}
          </div>

          <h4 className="text-[13px] font-black text-[var(--pm-text)] line-clamp-1 group-hover:text-[var(--pm-accent)] transition-colors leading-tight">
            {item.title}
          </h4>

          <p className="text-[10px] leading-4 text-[var(--pm-muted)] line-clamp-2">
            {item.description}
          </p>

          <div className="flex items-center justify-between gap-2 text-[9px] font-semibold text-[var(--pm-muted)]">
            <span className="truncate">
              {item.brand || item.category}
              {item.pmin ? <span className="font-mono"> · {item.pmin}</span> : null}
            </span>
            <span className={item.inStock ? 'text-[var(--pm-success)] shrink-0' : 'text-rose-500 shrink-0'}>
              {item.inStock ? (isBn ? 'স্টকে আছে' : 'In stock') : (isBn ? 'স্টক শেষ' : 'Out of stock')}
            </span>
          </div>

          {isWholesale && item.wholesaleTiers && item.wholesaleTiers.length > 0 && (
            <div className="grid grid-cols-3 gap-1 pt-0.5">
              {item.wholesaleTiers.slice(0, 3).map((t: any, idx: number) => (
                <div key={idx} className="bg-[var(--pm-surface)] p-0.5 rounded-lg text-center border border-[var(--pm-border)]">
                  <span className="block text-[7px] font-bold text-[var(--pm-muted)] uppercase tracking-tighter">{t.minQty}+</span>
                  <span className="text-[8px] text-amber-500 font-black">৳{t.pricePerUnit}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2.5 pt-2.5 border-t border-[var(--pm-border)] px-0.5">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[8px] text-[var(--pm-muted)] font-bold uppercase block leading-none mb-1">
              {isDemand ? (isBn ? 'বাজেট' : 'Budget') : (isBn ? 'মূল্য' : 'Price')}
            </span>
            <p className="text-base font-mono font-black text-[var(--pm-text)] leading-none">
              ৳{unitPrice.toLocaleString()}
            </p>
            {typeof item.masterOfferCount === 'number' && item.masterOfferCount > 1 && (
              <span className="text-[9px] font-semibold text-[var(--pm-accent)] block mt-1">
                {isBn ? `${item.masterOfferCount} জন সেলার` : `${item.masterOfferCount} sellers available`}
              </span>
            )}
          </div>

          {isWholesale && (
            <div className="text-right">
              <span className="text-[8px] text-[var(--pm-muted)] font-bold uppercase block leading-none mb-1">
                {isBn ? 'মোট' : 'Total'}
              </span>
              <p className="text-[11px] font-mono font-black text-amber-500 leading-none">
                ৳{totalPrice.toLocaleString()}
              </p>
            </div>
          )}
        </div>

        {isWholesale && (
          <div className="flex items-center justify-between bg-[var(--pm-surface)] px-3 py-1.5 rounded-full border border-[var(--pm-border)]">
            <span className="text-[9px] font-bold text-[var(--pm-muted)] uppercase tracking-tight">
              {isBn ? `মিনিমাম: ${item.minWholesaleQty || 25}` : `Min: ${item.minWholesaleQty || 25}`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQtyChange(item.id, currentQty - 5, item.minWholesaleQty || 25);
                }}
                className="w-6 h-6 rounded-full bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-text)] flex items-center justify-center cursor-pointer hover:bg-[var(--pm-card-hover)] active:scale-90"
              >
                <Minus className="w-2.5 h-2.5" />
              </button>
              <span className="text-xs font-mono font-black min-w-[22px] text-center">{currentQty}</span>
              <button
                type="button"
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
            <div className="absolute inset-x-0 -top-10 flex justify-center animate-slide-up">
              <div className="bg-[var(--pm-success)] text-white text-[9px] font-black uppercase py-1 px-2.5 rounded-full shadow-xl flex items-center gap-1">
                <Check className="w-2.5 h-2.5" />
                <span>{isBn ? 'কার্টে যুক্ত হয়েছে' : 'Added to Cart'}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                toggleCompare(item);
              }}
              aria-pressed={compared}
              aria-label={compared ? (isBn ? 'তুলনা থেকে সরান' : 'Remove from compare') : (isBn ? 'তুলনায় যোগ করুন' : 'Add to compare')}
              title={compared ? (isBn ? 'তুলনা থেকে সরান' : 'Remove from compare') : (isBn ? 'তুলনায় যোগ করুন' : 'Add to compare')}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--pm-accent)] ${
                compared
                  ? 'border-transparent bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white shadow-sm'
                  : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-muted)] hover:text-[#315CFF]'
              }`}
            >
              {compared ? <Check className="h-4 w-4" /> : <Scale className="h-4 w-4" />}
            </button>
            <div className="min-w-0 flex-1">
              {isDemand ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); }}
                  className="w-full min-h-10 rounded-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold text-[10px] uppercase tracking-wide shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer pm-touch"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isBn ? 'প্রস্তাব পাঠান' : 'Send Quote'}</span>
                </button>
              ) : isUsed ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); }}
                  className="w-full min-h-10 rounded-full bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-600 hover:to-teal-700 text-white font-bold text-[10px] uppercase tracking-wide shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer pm-touch"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isBn ? 'মেসেজ দিন' : 'Message'}</span>
                </button>
              ) : isService ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectTab) onSelectTab('services');
                  }}
                  className="w-full min-h-10 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-[10px] uppercase tracking-wide shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer pm-touch"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{isBn ? 'বুকিং দিন' : 'Book Now'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBuyNow(item, isWholesale);
                  }}
                  aria-label={isBn ? 'এখনই কিনুন' : 'Buy product now'}
                  className={`w-full min-h-10 rounded-full font-bold text-[11px] uppercase tracking-wide shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer pm-touch ${
                    isWholesale
                      ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 shadow-amber-500/25'
                      : 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] hover:opacity-95 text-white shadow-[#315CFF]/25'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isBn ? 'এখনই কিনুন' : 'Buy Now'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </ContentCard>
  );
};
