import React from 'react';
import {
  Search,
  Building2,
  SlidersHorizontal,
  Factory,
  Ship,
  Award,
  Package,
  Layers,
  X,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

export type WholesaleSupplierFilter = 'all' | 'factory' | 'importer' | 'exporter' | 'dealer' | 'stocklot';
export type MOQFilter = 'all' | 'low' | 'medium' | 'high';

interface WholesaleFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: WholesaleSupplierFilter;
  onSelectCategory: (cat: WholesaleSupplierFilter) => void;
  selectedMOQ: MOQFilter;
  onSelectMOQ: (moq: MOQFilter) => void;
  totalItemsCount: number;
}

export const WholesaleFilterBar: React.FC<WholesaleFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  selectedMOQ,
  onSelectMOQ,
  totalItemsCount,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const categories: {
    id: WholesaleSupplierFilter;
    labelEn: string;
    labelBn: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'all', labelEn: 'All Wholesale', labelBn: 'সব পাইকারি', icon: Layers },
    { id: 'factory', labelEn: 'Direct Factories', labelBn: 'সরাসরি ফ্যাক্টরি', icon: Factory },
    { id: 'importer', labelEn: 'Primary Importers', labelBn: 'ইম্পোর্টার', icon: Ship },
    { id: 'exporter', labelEn: 'Export Surplus', labelBn: 'এক্সপোর্ট লট', icon: Package },
    { id: 'dealer', labelEn: 'Authorized Dealers', labelBn: 'অনুমোদিত ডিলার', icon: Award },
    { id: 'stocklot', labelEn: 'Stock Lots', labelBn: 'স্টক লট', icon: Building2 },
  ];

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3 sm:p-4 shadow-xs">
      {/* Search & MOQ Row */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--pm-muted)]" />
          <input
            type="text"
            placeholder={
              isBn
                ? 'পাইকারি পণ্য, ফ্যাক্টরি, মিল রেট বা বাল্ক SKU খুঁজুন...'
                : 'Search wholesale products, factories, mill rates, or bulk SKUs...'
            }
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={isBn ? 'পাইকারি পণ্য খুঁজুন' : 'Search wholesale products'}
            className="w-full min-h-11 pl-10 pr-10 py-2 text-xs sm:text-sm rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:outline-none focus:border-[var(--pm-accent)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label={isBn ? 'খোঁজা মুছুন' : 'Clear search'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--pm-muted)] hover:bg-[var(--pm-surface)] hover:text-[var(--pm-text)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* MOQ Segmented filter */}
        <div className="flex items-center gap-1 p-1 bg-[var(--pm-surface)] rounded-xl border border-[var(--pm-border)] overflow-x-auto no-scrollbar shrink-0">
          <span className="text-[11px] font-semibold text-[var(--pm-muted)] px-2 flex items-center gap-1 whitespace-nowrap shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{isBn ? 'MOQ:' : 'MOQ:'}</span>
          </span>
          {(['all', 'low', 'medium', 'high'] as MOQFilter[]).map((moq) => (
            <button
              key={moq}
              type="button"
              onClick={() => onSelectMOQ(moq)}
              aria-pressed={selectedMOQ === moq}
              className={`min-h-10 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer pm-touch ${
                selectedMOQ === moq
                  ? 'bg-[var(--pm-card)] text-[var(--pm-text)] shadow-xs border border-[var(--pm-border)]'
                  : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)] border border-transparent'
              }`}
            >
              {moq === 'all' && (isBn ? 'সব' : 'All')}
              {moq === 'low' && (isBn ? '< ৫০' : '< 50 pcs')}
              {moq === 'medium' && (isBn ? '৫০–২০০' : '50–200')}
              {moq === 'high' && (isBn ? '২০০+' : '200+')}
            </button>
          ))}
        </div>
      </div>

      {/* Supplier Category Tabs */}
      <div className="flex items-center justify-between gap-3 pt-1 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isActive = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                aria-pressed={isActive}
                className={`flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border pm-touch ${
                  isActive
                    ? 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white border-transparent shadow-sm'
                    : 'bg-[var(--pm-surface)] border-[var(--pm-border)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:border-[var(--pm-border-strong)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isBn ? cat.labelBn : cat.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="text-xs text-[var(--pm-muted)] font-mono tabular-nums whitespace-nowrap shrink-0 hidden md:block">
          {isBn ? `${totalItemsCount}টি B2B লট` : `${totalItemsCount} B2B Listings`}
        </div>
      </div>
    </div>
  );
};
