import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { normalizeHandle } from '@paikarmart/shared';
import {
  Building2,
  Truck,
  ShieldCheck,
  FileText,
  PackageCheck,
  ShoppingCart,
  Plus,
  Minus,
  Layers,
  ChevronDown,
  ChevronUp,
  Scale,
  Check,
  Heart,
} from 'lucide-react';
import { CommerceItem } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { BulkTierPricingTable } from '@/features/b2b';
import { useProductComparison } from '@/features/marketplace/hooks/useProductComparison';
import { useWishlist } from '@/features/marketplace/hooks/useWishlist';
import { CardActionBar, CardActionButton, ContentCard, ContentCardMedia } from '@/components/shared/CardPrimitives';

interface WholesaleProductCardProps {
  product: CommerceItem;
  onAddToCart: (item: CommerceItem, quantity: number, isWholesale: boolean) => void;
  onBuyNow?: (item: CommerceItem, quantity: number, isWholesale: boolean) => void;
  onRequestRFQ: (item: CommerceItem) => void;
  onRequestSample: (item: CommerceItem) => void;
}

export const WholesaleProductCard: React.FC<WholesaleProductCardProps> = ({
  product,
  onAddToCart,
  onBuyNow,
  onRequestRFQ,
  onRequestSample,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const moq = product.minWholesaleQty || 20;
  const [quantity, setQuantity] = useState(moq);
  const [showTiers, setShowTiers] = useState(false);
  const [addedNotice, setAddedNotice] = useState(false);

  const { isCompared, toggleCompare } = useProductComparison();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const compared = isCompared(product.id);
  const wishlisted = isWishlisted(product.id);

  const stepSize = moq >= 50 ? 10 : 5;

  const currentUnitPrice = React.useMemo(() => {
    if (product.wholesaleTiers && product.wholesaleTiers.length > 0) {
      const matchedTier = [...product.wholesaleTiers]
        .sort((a, b) => b.minQty - a.minQty)
        .find((t) => quantity >= t.minQty);
      if (matchedTier) return matchedTier.pricePerUnit;
    }
    if (quantity >= moq * 5) return Math.round(product.price * 0.7);
    if (quantity >= moq * 2) return Math.round(product.price * 0.8);
    return product.price;
  }, [product, quantity, moq]);

  const totalLotPrice = currentUnitPrice * quantity;
  const storeSlug = normalizeHandle(product.storeHandle || product.storeName || 'paikarmart-mill');

  const handleOpenProduct = () => {
    navigate(`/hub/marketplace/product/${product.id}`);
  };

  const handleOpenStore = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/u/${encodeURIComponent(storeSlug)}`);
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuantity((prev) => prev + stepSize);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuantity((prev) => Math.max(moq, prev - stepSize));
  };

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddToCart(product, quantity, true);
    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 1800);
  };

  const handleBuy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onBuyNow) {
      onBuyNow(product, quantity, true);
      return;
    }
    handleAdd(e);
  };

  return (
    <ContentCard className="transition-all flex flex-col hover:border-amber-500/40 hover:shadow-lg">
      {/* Product Image & Supplier Header */}
      <ContentCardMedia
        onClick={handleOpenProduct}
        className="group aspect-[4/3] cursor-pointer"
      >
        <img
          src={safeMediaSrc(product.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
          alt={product.title}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={(e) => {
            e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
          }}
        />

        {/* B2B Overlay Strip */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleOpenStore}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-md text-[11px] font-semibold text-white shadow-xs transition-colors cursor-pointer min-w-0"
          >
            <Building2 className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="truncate max-w-[130px]">{product.storeName}</span>
          </button>

          <span className="px-2.5 py-1 rounded-full bg-amber-500 text-[11px] font-extrabold text-slate-950 shadow-xs font-mono tabular-nums shrink-0">
            MOQ {moq}
          </span>
        </div>
      </ContentCardMedia>

      <CardActionBar label={isBn ? 'হোলসেল পণ্য অ্যাকশন' : 'Wholesale product actions'}>
        <CardActionButton
          icon={Heart}
          label={
            wishlisted
              ? isBn
                ? 'উইশলিস্ট থেকে সরান'
                : 'Remove from wishlist'
              : isBn
                ? 'উইশলিস্টে রাখুন'
                : 'Save to wishlist'
          }
          active={wishlisted}
          activeTone="danger"
          onClick={() => toggleWishlist(product)}
        />
        <CardActionButton
          icon={compared ? Check : Scale}
          label={
            compared
              ? isBn
                ? 'তুলনা থেকে সরান'
                : 'Remove from compare'
              : isBn
                ? 'তুলনায় যোগ করুন'
                : 'Add to compare'
          }
          active={compared}
          onClick={() => toggleCompare(product)}
        />
        <CardActionButton
          icon={PackageCheck}
          label={isBn ? 'স্যাম্পল অর্ডার করুন' : 'Request a sample'}
          onClick={() => onRequestSample(product)}
        />
      </CardActionBar>

      {/* Content Area */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div className="cursor-pointer" onClick={handleOpenProduct}>
          {/* Unboxed Metadata with Separators */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--pm-muted)] mb-1">
            <span className="font-semibold text-[var(--pm-text)]">
              {product.subCategory ? product.subCategory.charAt(0).toUpperCase() + product.subCategory.slice(1) : 'Factory Direct'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Truck className="w-3 h-3 text-[var(--pm-muted)]" />
              {product.deliveryEta}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[var(--pm-success)] font-semibold">
              <ShieldCheck className="w-3 h-3" />
              {isBn ? 'ভেরিফায়েড মিল' : 'Verified Mill'}
            </span>
          </div>

          <h3 className="text-sm sm:text-[15px] font-bold text-[var(--pm-text)] hover:text-[var(--pm-accent)] transition-colors line-clamp-1">
            {product.title}
          </h3>
          <p className="text-xs text-[var(--pm-muted)] line-clamp-2 mt-1 leading-relaxed">
            {product.description}
          </p>
        </div>

        {/* Price & MOQ Matrix */}
        <div className="pt-2.5 border-t border-[var(--pm-border)] space-y-2.5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <span className="text-[11px] text-[var(--pm-muted)] block">
                {isBn ? 'হোলসেল রেট' : 'Wholesale Rate'}
              </span>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="text-base sm:text-lg font-extrabold text-[var(--pm-text)]">
                  ৳{currentUnitPrice.toLocaleString()}
                </span>
                <span className="text-[11px] text-[var(--pm-muted)]">
                  / {isBn ? 'পিস' : 'unit'}
                </span>
                {product.originalPrice && product.originalPrice > currentUnitPrice && (
                  <span className="text-xs text-[var(--pm-muted)] line-through ml-1">
                    ৳{product.originalPrice.toLocaleString()}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowTiers((prev) => !prev)}
              aria-expanded={showTiers}
              className="min-h-10 px-2.5 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[11px] font-semibold text-[var(--pm-accent)] hover:border-[var(--pm-accent)]/40 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer pm-touch"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{showTiers ? (isBn ? 'লুকান' : 'Hide Slabs') : (isBn ? 'দাম স্ল্যাব' : 'Price Slabs')}</span>
              {showTiers ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showTiers && (
            <div className="animate-fade-in">
              <BulkTierPricingTable
                basePrice={product.price}
                tiers={product.wholesaleTiers}
                selectedQuantity={quantity}
                minWholesaleQty={moq}
                onSelectTier={(qty) => setQuantity(qty)}
              />
            </div>
          )}

          {/* Quantity Selector & Order Subtotal */}
          <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={quantity <= moq}
                aria-label={isBn ? 'পরিমাণ কমান' : 'Decrease quantity'}
                className="w-10 h-10 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] flex items-center justify-center text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] disabled:opacity-40 transition-colors cursor-pointer pm-touch"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <span className="px-2.5 text-xs font-bold text-[var(--pm-text)] font-mono tabular-nums whitespace-nowrap">
                {quantity} {isBn ? 'পিস' : 'pcs'}
              </span>

              <button
                type="button"
                onClick={handleIncrement}
                aria-label={isBn ? 'পরিমাণ বাড়ান' : 'Increase quantity'}
                className="w-10 h-10 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] flex items-center justify-center text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer pm-touch"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="text-right pr-1">
              <span className="text-[10px] text-[var(--pm-muted)] block">
                {isBn ? 'মোট লট মূল্য' : 'Lot Total'}
              </span>
              <span className="text-sm font-extrabold text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                ৳{totalLotPrice.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Dual Primary Actions: RFQ & Bulk Order / Buy */}
          <div className="relative grid grid-cols-2 gap-2 pt-0.5">
            {addedNotice && (
              <div className="absolute inset-x-0 -top-8 z-10 flex justify-center pointer-events-none animate-fade-in">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pm-success)] px-3 py-1 text-[11px] font-bold text-white shadow-md">
                  <Check className="w-3 h-3" />
                  {isBn ? 'কার্টে যুক্ত হয়েছে' : 'Added to cart'}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onRequestRFQ(product)}
              className="min-h-11 px-3 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:border-[var(--pm-success)] text-[var(--pm-text)] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer pm-touch"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--pm-success)] shrink-0" />
              <span>{isBn ? 'কোটেশন চান' : 'Get Quote'}</span>
            </button>

            <button
              type="button"
              onClick={onBuyNow ? handleBuy : handleAdd}
              className="min-h-11 px-3 py-2 rounded-xl bg-gradient-to-r from-[#315CFF] to-[#7557F5] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-opacity shadow-sm whitespace-nowrap cursor-pointer pm-touch"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span>{onBuyNow ? (isBn ? 'বাল্ক অর্ডার' : 'Bulk Order') : (isBn ? 'কার্টে যোগ' : 'Bulk Order')}</span>
            </button>
          </div>
        </div>
      </div>
    </ContentCard>
  );
};
