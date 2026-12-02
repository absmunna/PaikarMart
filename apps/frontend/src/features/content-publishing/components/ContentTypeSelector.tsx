import React, { useMemo, useState } from 'react';
import {
  FileText,
  Image,
  Images,
  Clock,
  Video,
  Film,
  BarChart2,
  Sparkles,
  Megaphone,
  ShoppingBag,
  Tag,
  Percent,
  Boxes,
  Layers,
  Store,
  Star,
  CheckCircle2,
  Wrench,
  MapPin,
  CalendarCheck,
  HelpCircle,
  Calendar,
  ClipboardList,
  Search,
  Factory,
  Home,
  Briefcase,
  Users,
  MessageCircleQuestion,
  BookOpen,
  Newspaper,
  GraduationCap,
  Youtube,
  PlaySquare,
  Compass,
  FileSpreadsheet,
  CalendarDays,
  BellRing,
  Vote,
  X,
} from 'lucide-react';
import type { ContentCategory, ContentTypeDefinition, ContentTypeId } from '@paikarmart/shared';
import { useLanguage } from '@/contexts/LanguageContext';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  FileText,
  Image,
  Images,
  Clock,
  Video,
  Film,
  BarChart2,
  Sparkles,
  Megaphone,
  ShoppingBag,
  Tag,
  Percent,
  Boxes,
  Layers,
  Store,
  Star,
  CheckCircle2,
  Wrench,
  MapPin,
  CalendarCheck,
  HelpCircle,
  Calendar,
  ClipboardList,
  Search,
  Factory,
  Home,
  Briefcase,
  Users,
  MessageCircleQuestion,
  BookOpen,
  Newspaper,
  GraduationCap,
  Youtube,
  PlaySquare,
  Compass,
  FileSpreadsheet,
  CalendarDays,
  BellRing,
  Vote,
};

interface ContentTypeSelectorProps {
  contentTypes: ContentTypeDefinition[];
  selectedTypeId: ContentTypeId;
  onSelectType: (def: ContentTypeDefinition) => void;
  compactQuickStripOnly?: boolean;
}

export const ContentTypeSelector: React.FC<ContentTypeSelectorProps> = ({
  contentTypes,
  selectedTypeId,
  onSelectType,
  compactQuickStripOnly = false,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [activeCategory, setActiveCategory] = useState<ContentCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const categories: Array<{ id: ContentCategory | 'all'; labelEn: string; labelBn: string }> = [
    { id: 'all', labelEn: 'All Types', labelBn: 'সকল ক্যাটাগরি' },
    { id: 'social', labelEn: 'Social', labelBn: 'সামাজিক' },
    { id: 'commerce', labelEn: 'Commerce', labelBn: 'পণ্য ও অফার' },
    { id: 'services', labelEn: 'Services', labelBn: 'সার্ভিস' },
    { id: 'demand', labelEn: 'Demands', labelBn: 'চাহিদা' },
    { id: 'media', labelEn: 'Media & YT', labelBn: 'মিডিয়া ও ইউটিউব' },
    { id: 'other', labelEn: 'Jobs & More', labelBn: 'চাকরি ও অন্যান্য' },
  ];

  const quickStripItems = useMemo(() => {
    return contentTypes.filter(
      (item) =>
        item.featuredInQuickStrip ||
        item.id === 'text_post' ||
        item.id === 'photo_post' ||
        item.id === 'product_listing' ||
        item.id === 'special_offer' ||
        item.id === 'product_demand' ||
        item.id === 'service_listing' ||
        item.id === 'youtube_review' ||
        item.id === 'temporary_photo'
    );
  }, [contentTypes]);

  const filteredItems = useMemo(() => {
    return contentTypes.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.labelEn.toLowerCase().includes(q) || item.labelBn.toLowerCase().includes(q);
        const matchesDesc =
          item.descriptionEn.toLowerCase().includes(q) || item.descriptionBn.toLowerCase().includes(q);
        return matchesName || matchesDesc;
      }
      return true;
    });
  }, [contentTypes, activeCategory, searchQuery]);

  const renderIcon = (iconName: string, className = 'w-4 h-4') => {
    const Component = ICON_MAP[iconName] || FileText;
    return <Component className={className} />;
  };

  if (compactQuickStripOnly) {
    return (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {quickStripItems.map((item) => {
          const isSelected = item.id === selectedTypeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectType(item)}
              style={isSelected ? { borderColor: item.accentColor } : undefined}
              className={`min-h-9 px-3 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[var(--pm-surface)] text-[var(--pm-text)] ring-2 shadow-xs'
                  : 'bg-[var(--pm-surface)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] border border-[var(--pm-border)]'
              }`}
            >
              <span style={{ color: item.accentColor }}>{renderIcon(item.iconName, 'w-3.5 h-3.5')}</span>
              <span>{isBn ? item.labelBn : item.labelEn}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Category Pills & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {categories.map((cat) => {
            const isSelected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`min-h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-xs'
                    : 'bg-[var(--pm-surface)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] border border-[var(--pm-border)]'
                }`}
              >
                {isBn ? cat.labelBn : cat.labelEn}
              </button>
            );
          })}
        </div>

        <div className="relative shrink-0 sm:w-48">
          <Search className="w-3.5 h-3.5 text-[var(--pm-muted)] absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isBn ? 'ক্যাটাগরি বা ধরন খুঁজুন...' : 'Search content type...'}
            className="w-full h-8 pl-8 pr-7 text-xs bg-[var(--pm-surface)] border border-[var(--pm-border)] rounded-full outline-none text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[var(--pm-accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-2 text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grid of Content Types */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-56 overflow-y-auto no-scrollbar p-0.5">
        {filteredItems.map((item) => {
          const isSelected = item.id === selectedTypeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectType(item)}
              style={isSelected ? { borderColor: item.accentColor } : undefined}
              className={`p-2.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[var(--pm-card)] ring-2 shadow-sm'
                  : 'bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] border-[var(--pm-border)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className="w-7 h-7 rounded-xl flex items-center justify-center shadow-xs"
                  style={{ backgroundColor: `${item.accentColor}18`, color: item.accentColor }}
                >
                  {renderIcon(item.iconName, 'w-4 h-4')}
                </span>
                {item.defaultDurationHours === 24 && (
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-400">
                    24h
                  </span>
                )}
                {item.id === 'youtube_review' && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-600">
                    YT
                  </span>
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--pm-text)] truncate">
                  {isBn ? item.labelBn : item.labelEn}
                </p>
                <p className="text-[10px] text-[var(--pm-muted)] line-clamp-1">
                  {isBn ? item.descriptionBn : item.descriptionEn}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
