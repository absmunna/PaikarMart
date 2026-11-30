import React from 'react';
import { WholesaleTier } from '@/types';
import { Check, TrendingDown } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface BulkTierPricingTableProps {
  basePrice: number;
  tiers?: WholesaleTier[];
  selectedQuantity: number;
  minWholesaleQty?: number;
  onSelectTier?: (qty: number) => void;
}

export const BulkTierPricingTable: React.FC<BulkTierPricingTableProps> = ({
  basePrice,
  tiers = [],
  selectedQuantity,
  minWholesaleQty = 20,
  onSelectTier,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const activeTiers: WholesaleTier[] =
    tiers.length > 0
      ? tiers
      : [
          { minQty: minWholesaleQty, pricePerUnit: Math.round(basePrice * 0.9) },
          { minQty: minWholesaleQty * 2, pricePerUnit: Math.round(basePrice * 0.8) },
          { minQty: minWholesaleQty * 5, pricePerUnit: Math.round(basePrice * 0.7) },
        ];

  return (
    <div className="bg-[var(--pm-surface)] rounded-2xl border border-[var(--pm-border)] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--pm-text)] flex items-center gap-1.5">
          <TrendingDown className="w-3.5 h-3.5 text-[var(--pm-success)] shrink-0" />
          <span>{isBn ? 'ভলিউম ডিসকাউন্ট স্ল্যাব' : 'Volume Discount Slabs'}</span>
        </span>
        <span className="text-[11px] text-[var(--pm-muted)] font-mono tabular-nums whitespace-nowrap">
          MOQ: {minWholesaleQty}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {activeTiers.map((tier, idx) => {
          const discountPct = basePrice > 0 ? Math.round(((basePrice - tier.pricePerUnit) / basePrice) * 100) : 0;
          const isCurrentTier =
            selectedQuantity >= tier.minQty &&
            (idx === activeTiers.length - 1 || selectedQuantity < activeTiers[idx + 1].minQty);

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectTier?.(tier.minQty)}
              aria-pressed={isCurrentTier}
              className={`min-h-11 p-2 rounded-xl text-left transition-all border cursor-pointer pm-touch ${
                isCurrentTier
                  ? 'bg-[var(--pm-success-soft)] border-[var(--pm-success)] ring-1 ring-[var(--pm-success)]/40'
                  : 'bg-[var(--pm-card)] border-[var(--pm-border)] hover:border-[var(--pm-border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <span className="text-[10px] font-semibold text-[var(--pm-muted)] font-mono tabular-nums whitespace-nowrap">
                  {tier.minQty}+
                </span>
                {isCurrentTier && <Check className="w-3 h-3 text-[var(--pm-success)] shrink-0" />}
              </div>
              <div className="text-xs font-bold text-[var(--pm-text)] font-mono tabular-nums">
                ৳{tier.pricePerUnit.toLocaleString()}
              </div>
              <div className="text-[10px] text-[var(--pm-success)] font-semibold whitespace-nowrap">
                {discountPct > 0
                  ? isBn
                    ? `${discountPct}% ছাড়`
                    : `Save ${discountPct}%`
                  : isBn
                    ? 'বেস রেট'
                    : 'Base tier'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
