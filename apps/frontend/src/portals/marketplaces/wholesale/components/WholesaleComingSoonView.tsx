import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bell,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Factory,
  FileText,
  Layers,
  Lock,
  Package,
  RotateCcw,
  ShieldCheck,
  Ship,
  Store,
} from 'lucide-react';
import { CommerceItem, PortalTab, User } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { ROUTE_PATHS } from '@/shared/constants/routes';
import { DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { ContentCard, ContentCardMedia } from '@/components/shared/CardPrimitives';

type WholesaleTrackId = 'all' | 'factory' | 'importer' | 'exporter' | 'dealer' | 'stocklot';

interface WaitlistEntry {
  role: 'buyer' | 'supplier';
  businessName: string;
  contact: string;
  track: WholesaleTrackId;
  savedAt: string;
}

const WAITLIST_STORAGE_KEY = 'paikarmart_wholesale_waitlist_v1';

const WHOLESALE_TRACKS: {
  id: WholesaleTrackId;
  labelEn: string;
  labelBn: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'all', labelEn: 'All Tracks', labelBn: 'সব ট্র্যাক', icon: Layers },
  { id: 'factory', labelEn: 'Direct Factories', labelBn: 'সরাসরি ফ্যাক্টরি', icon: Factory },
  { id: 'importer', labelEn: 'Primary Importers', labelBn: 'ইম্পোর্টার', icon: Ship },
  { id: 'exporter', labelEn: 'Export Surplus', labelBn: 'এক্সপোর্ট লট', icon: Package },
  { id: 'dealer', labelEn: 'Authorized Dealers', labelBn: 'অনুমোদিত ডিলার', icon: Award },
  { id: 'stocklot', labelEn: 'Stock Lots', labelBn: 'স্টক লট', icon: Building2 },
];

interface WholesaleComingSoonViewProps {
  items: CommerceItem[];
  isLoading?: boolean;
  currentUser?: User;
  onSelectTab?: (tab: PortalTab) => void;
  externalSearchQuery?: string;
  externalSubCategory?: string;
  onResetChildPortal?: () => void;
}

export const WholesaleComingSoonView: React.FC<WholesaleComingSoonViewProps> = ({
  items,
  isLoading = false,
  currentUser,
  onSelectTab,
  externalSearchQuery = '',
  externalSubCategory,
  onResetChildPortal,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const waitlistRef = useRef<HTMLElement>(null);

  const [selectedTrack, setSelectedTrack] = useState<WholesaleTrackId>('all');
  const [role, setRole] = useState<'buyer' | 'supplier'>('buyer');
  const [businessName, setBusinessName] = useState('');
  const [contact, setContact] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedEntry, setSavedEntry] = useState<WaitlistEntry | null>(() => {
    try {
      const raw = localStorage.getItem(WAITLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as WaitlistEntry) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!externalSubCategory) return;
    const normalized = externalSubCategory === 'broker' ? 'stocklot' : externalSubCategory;
    if (WHOLESALE_TRACKS.some((t) => t.id === normalized)) {
      setSelectedTrack(normalized as WholesaleTrackId);
    }
  }, [externalSubCategory]);

  useEffect(() => {
    if (currentUser?.phone && !contact) {
      setContact(currentUser.phone);
    } else if (currentUser?.email && !contact) {
      setContact(currentUser.email);
    }
    if (currentUser?.name && !businessName) {
      setBusinessName(currentUser.name);
    }
  }, [currentUser, contact, businessName]);

  const wholesaleItems = useMemo(
    () => items.filter((item) => item.tradeMode === 'wholesale' || item.type === 'wholesale'),
    [items]
  );

  const previewItems = useMemo(() => {
    const q = externalSearchQuery.trim().toLowerCase();
    return wholesaleItems
      .filter((item) => {
        if (selectedTrack !== 'all') {
          const hay = `${item.subCategory || ''} ${item.badge || ''} ${item.storeName || ''}`.toLowerCase();
          if (!hay.includes(selectedTrack)) return false;
        }
        if (q) {
          const hay = `${item.title} ${item.storeName} ${item.description} ${item.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, 3);
  }, [wholesaleItems, selectedTrack, externalSearchQuery]);

  const handleOpenRetail = () => {
    if (onResetChildPortal) {
      onResetChildPortal();
      return;
    }
    if (onSelectTab) {
      onSelectTab('commerce');
      return;
    }
    navigate(ROUTE_PATHS.MARKETPLACE_HUB);
  };

  const handleOpenSellerCenter = () => {
    if (onSelectTab) {
      onSelectTab('vendor-dash');
      return;
    }
    navigate(ROUTE_PATHS.SELLER);
  };

  const handleSubmitWaitlist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContact = contact.trim();
    if (trimmedContact.length < 5) {
      setFormError(
        isBn
          ? 'অনুগ্রহ করে সঠিক মোবাইল নম্বর অথবা ইমেইল দিন।'
          : 'Please enter a valid phone number or email address.'
      );
      return;
    }

    setFormError(null);
    const entry: WaitlistEntry = {
      role,
      businessName: businessName.trim(),
      contact: trimmedContact,
      track: selectedTrack,
      savedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(entry));
    } catch {
      // ignore storage failure in restricted contexts
    }
    setSavedEntry(entry);
  };

  const handleClearWaitlist = () => {
    try {
      localStorage.removeItem(WAITLIST_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
    setSavedEntry(null);
  };

  const capabilities = [
    {
      icon: Factory,
      titleEn: 'Tiered MOQ & Mill Pricing',
      titleBn: 'MOQ ও মিল রেট স্ল্যাব',
      bodyEn:
        'Dynamic bulk volume slabs across direct factories, primary importers, and export-surplus lots.',
      bodyBn:
        'সরাসরি ফ্যাক্টরি, ইম্পোর্টার ও এক্সপোর্ট লটের জন্য পরিমাণভিত্তিক ডিসকাউন্ট স্ল্যাব।',
      metaEn: 'Factories · Importers · Stock Lots',
      metaBn: 'ফ্যাক্টরি · ইম্পোর্টার · স্টক লট',
    },
    {
      icon: FileText,
      titleEn: 'Instant RFQ & Proforma PO',
      titleBn: 'তাৎক্ষণিক RFQ ও প্রফর্মা PO',
      bodyEn:
        'Request custom unit pricing, compare verified mill offers, and generate AIT/VAT-ready purchase drafts.',
      bodyBn:
        'কাস্টম কোটেশন অনুরোধ, সাপ্লায়ার তুলনা ও AIT/VAT-সম্মত প্রফর্মা অর্ডার ড্রাফট।',
      metaEn: 'RFQ Workflow · Sample Inspection',
      metaBn: 'RFQ ফ্লো · স্যাম্পল ইন্সপেকশন',
    },
    {
      icon: ShieldCheck,
      titleEn: 'Escrow Trade Protection',
      titleBn: 'এসক্রো পেমেন্ট সুরক্ষা',
      bodyEn:
        'Lock bulk PO funds safely in PaikarMart Escrow until lot verification and confirmed delivery.',
      bodyBn:
        'লট যাচাই ও ডেলিভারি নিশ্চিত হওয়া পর্যন্ত পাইকারি তহবিল নিরাপদে এসক্রোতে সংরক্ষিত থাকবে।',
      metaEn: 'Protected Settlement · Verified KYC',
      metaBn: 'সুরক্ষিত লেনদেন · ভেরিফায়েড KYC',
    },
    {
      icon: Calculator,
      titleEn: 'Export Duty & Invoice Tools',
      titleBn: 'এক্সপোর্ট ডিউটি ও ইনভয়েস টুল',
      bodyEn:
        'Estimate HS-code tariffs, freight schedules, and commercial invoices for cross-border trade.',
      bodyBn:
        'HS-কোড শুল্ক, কার্গো সময়সূচি এবং কমার্শিয়াল ইনভয়েসের তাৎক্ষণিক হিসাব।',
      metaEn: 'HS Tariff · Freight Estimates',
      metaBn: 'HS ট্যারিফ · ফ্রেইট হিসাব',
    },
  ];

  return (
    <div className="space-y-6 pb-20 animate-fade-in">
      {/* 1. Hero — Wholesale B2B Coming Soon */}
      <section
        aria-labelledby="wholesale-coming-soon-title"
        className="rounded-3xl bg-gradient-to-r from-[#315CFF] via-[#5159F9] to-[#7557F5] p-5 sm:p-7 text-white shadow-lg overflow-hidden"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-[0.16em] text-white/80">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {isBn ? 'হোলসেল ও B2B পোর্টাল' : 'Wholesale & B2B Portal'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{isBn ? 'শীঘ্রই আসছে' : 'Coming Soon'}</span>
            </div>

            <h1
              id="wholesale-coming-soon-title"
              className="text-2xl sm:text-3xl font-black tracking-tight text-balance"
            >
              {isBn
                ? 'ফ্যাক্টরি সোর্সিং ও বাল্ক B2B বাণিজ্য শীঘ্রই চালু হচ্ছে'
                : 'Direct Factory Sourcing & Bulk B2B Trade Is Coming Soon'}
            </h1>

            <p className="text-xs sm:text-sm leading-relaxed text-white/90">
              {isBn
                ? 'PaikarMart ধাপে ধাপে চালু হচ্ছে। ক্যাশ অন ডেলিভারি-সহ রিটেইল মার্কেটপ্লেস এখন সম্পূর্ণ চালু রয়েছে; ভেরিফায়েড মিল, MOQ প্রাইসিং ও এসক্রো PO সুবিধা পরবর্তী ধাপে উন্মুক্ত হবে।'
                : 'PaikarMart is launching in stages. The Retail Marketplace with Cash on Delivery is live right now, while verified mills, MOQ tier pricing, and Escrow PO workflows open in our upcoming B2B phase.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenRetail}
              className="min-h-11 px-4 py-2.5 rounded-xl bg-white text-[#2343C7] font-bold text-xs shadow-sm hover:bg-white/95 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer pm-touch"
            >
              {onResetChildPortal ? (
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Store className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isBn ? 'রিটেইল মার্কেটপ্লেস খুলুন' : 'Open Retail Marketplace'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                waitlistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="min-h-11 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs backdrop-blur-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer pm-touch"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>{isBn ? 'চালু হলে জানুন' : 'Notify Me at Launch'}</span>
            </button>
          </div>
        </div>

        {/* Rollout Status Summary Strip */}
        <div className="mt-5 pt-4 border-t border-white/20 grid grid-cols-3 gap-3">
          <div>
            <span className="block text-[11px] text-white/75">
              {isBn ? 'বর্তমান অবস্থা' : 'Portal Status'}
            </span>
            <span className="text-sm sm:text-base font-extrabold">
              {isBn ? 'শীঘ্রই আসছে' : 'Coming Soon'}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-white/75">
              {isBn ? 'রিটেইল ও COD' : 'Retail & COD'}
            </span>
            <span className="text-sm sm:text-base font-extrabold">
              {isBn ? 'এখনই চালু' : 'Live Now'}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-white/75">
              {isBn ? 'প্রিভিউ লট' : 'Catalog Preview'}
            </span>
            <span className="text-sm sm:text-base font-extrabold font-mono tabular-nums">
              {isLoading ? '...' : `${wholesaleItems.length} ${isBn ? 'টি লট' : 'Lots'}`}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Upcoming B2B Capabilities */}
      <section aria-labelledby="wholesale-roadmap-title" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h2
            id="wholesale-roadmap-title"
            className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--pm-text)]"
          >
            {isBn ? 'হোলসেল B2B পোর্টালে যা থাকছে' : 'What Is Launching in Wholesale B2B'}
          </h2>
          <span className="text-xs text-[var(--pm-muted)]">
            {isBn ? 'ধাপ ২ রোলআউট রোডম্যাপ' : 'Phase 2 Rollout · Verified B2B'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <article
                key={cap.titleEn}
                className="rounded-[var(--pm-premium-card-radius,22px)] border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 space-y-2.5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-medium text-[var(--pm-muted)] inline-flex items-center gap-1">
                    <Lock className="w-3 h-3 shrink-0" />
                    {isBn ? 'শীঘ্রই আসছে' : 'Coming Soon'}
                  </span>
                </div>

                <h3 className="text-sm sm:text-base font-bold text-[var(--pm-text)]">
                  {isBn ? cap.titleBn : cap.titleEn}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--pm-muted)]">
                  {isBn ? cap.bodyBn : cap.bodyEn}
                </p>
                <p className="pt-1 text-[11px] font-medium text-[var(--pm-muted)]">
                  {isBn ? cap.metaBn : cap.metaEn}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Interactive Supplier Track & Lot Preview (Read-only Preview) */}
      <section aria-labelledby="wholesale-preview-title" className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h2
              id="wholesale-preview-title"
              className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--pm-text)]"
            >
              {isBn ? 'আসন্ন সাপ্লায়ার ট্র্যাক ও লট প্রিভিউ' : 'Upcoming Supplier Tracks & Lot Preview'}
            </h2>
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn
                ? 'প্রিভিউ মোড · লঞ্চের পর সরাসরি RFQ ও বাল্ক অর্ডার চালু হবে'
                : 'Preview only · Direct RFQ and bulk checkout open upon Phase 2 launch'}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[var(--pm-muted)]">
            {previewItems.length} / {wholesaleItems.length} {isBn ? 'প্রিভিউ' : 'previewed'}
          </span>
        </div>

        {/* Interactive Track Filter Buttons */}
        <div
          role="group"
          aria-label={isBn ? 'হোলসেল ট্র্যাক ফিল্টার' : 'Wholesale track selector'}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {WHOLESALE_TRACKS.map((track) => {
            const Icon = track.icon;
            const active = selectedTrack === track.id;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => setSelectedTrack(track.id)}
                aria-pressed={active}
                className={`flex min-h-11 items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border pm-touch ${
                  active
                    ? 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white border-transparent shadow-sm'
                    : 'bg-[var(--pm-card)] border-[var(--pm-border)] text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isBn ? track.labelBn : track.labelEn}</span>
              </button>
            );
          })}
        </div>

        {/* Read-only Wholesale Preview Cards */}
        {previewItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {previewItems.map((item) => {
              const moq = item.minWholesaleQty || 20;
              return (
                <ContentCard key={item.id} className="flex flex-col justify-between">
                  <ContentCardMedia className="aspect-[4/3]">
                    <img
                      src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px] font-semibold text-white">
                      <span className="truncate">{item.storeName}</span>
                      <span className="font-mono tabular-nums shrink-0">MOQ {moq}</span>
                    </div>
                  </ContentCardMedia>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-[var(--pm-muted)]">
                        <span>{item.subCategory || item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{isBn ? 'প্রিভিউ' : 'Preview'}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[var(--pm-text)] line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--pm-muted)] line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--pm-border)] flex items-center justify-between gap-2">
                      <div className="font-mono tabular-nums">
                        <span className="block text-[10px] text-[var(--pm-muted)]">
                          {isBn ? 'আনুমানিক ইউনিট রেট' : 'Est. Unit Rate'}
                        </span>
                        <span className="text-sm font-extrabold text-[var(--pm-text)]">
                          ৳{item.price.toLocaleString()}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          waitlistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }
                        className="min-h-11 px-3.5 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:border-[var(--pm-accent)] text-xs font-bold text-[var(--pm-text)] whitespace-nowrap shrink-0 cursor-pointer pm-touch"
                      >
                        {isBn ? 'লঞ্চ নোটিফাই নিন' : 'Notify When Live'}
                      </button>
                    </div>
                  </div>
                </ContentCard>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[var(--pm-premium-card-radius,22px)] border border-[var(--pm-border)] bg-[var(--pm-card)] p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[var(--pm-text)]">
              {isBn
                ? 'এই ট্র্যাকের সাপ্লায়ার লট অনবোর্ডিং চলছে'
                : 'Suppliers in this wholesale track are currently onboarding'}
            </p>
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn
                ? 'অন্য ট্র্যাক নির্বাচন করুন অথবা নিচের ওয়েটলিস্টে যুক্ত হন।'
                : 'Select another track above or join the early access list below.'}
            </p>
          </div>
        )}
      </section>

      {/* 4. Early Access / Launch Waitlist */}
      <section
        ref={waitlistRef}
        aria-labelledby="wholesale-waitlist-title"
        className="rounded-3xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 sm:p-6 space-y-4 shadow-xs scroll-mt-24"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="wholesale-waitlist-title"
              className="text-base sm:text-lg font-extrabold text-[var(--pm-text)] flex items-center gap-2"
            >
              <Bell className="w-4 h-4 text-[var(--pm-accent)] shrink-0" />
              <span>
                {isBn
                  ? 'হোলসেল B2B চালু হলে সবার আগে জানুন'
                  : 'Get Notified When Wholesale B2B Launches'}
              </span>
            </h2>
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn
                ? 'আপনি ক্রেতা বা কারখানা/ডিলার হিসেবে আগ্রহ জানালে আপনার প্রিফারেন্স সংরক্ষিত থাকবে।'
                : 'Save your bulk buying or factory supplier preference for Phase 2 onboarding.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenSellerCenter}
            className="min-h-11 px-4 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:border-[var(--pm-accent)] text-xs font-bold text-[var(--pm-text)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer pm-touch"
          >
            <span>{isBn ? 'সেলার KYC প্রস্তুত করুন' : 'Prepare Seller KYC'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {savedEntry ? (
          <div className="rounded-2xl border border-[var(--pm-success)]/30 bg-[var(--pm-success-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-[var(--pm-success)]">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  {isBn
                    ? 'আপনার আর্লি অ্যাক্সেস আগ্রহ সংরক্ষিত হয়েছে'
                    : 'Early access preference saved'}
                </p>
                <p className="text-[var(--pm-text)]">
                  {savedEntry.role === 'supplier'
                    ? isBn
                      ? 'ফ্যাক্টরি / সাপ্লায়ার'
                      : 'Factory / Supplier'
                    : isBn
                      ? 'বাল্ক ক্রেতা'
                      : 'Bulk Buyer'}
                  {' · '}
                  <span className="font-mono">{savedEntry.contact}</span>
                  {savedEntry.businessName ? ` · ${savedEntry.businessName}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleClearWaitlist}
                className="min-h-10 px-3 py-1.5 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-bold text-[var(--pm-text)] whitespace-nowrap cursor-pointer"
              >
                {isBn ? 'পরিবর্তন করুন' : 'Edit'}
              </button>
              <Link
                to={ROUTE_PATHS.MARKETPLACE_HUB}
                className="min-h-10 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-bold inline-flex items-center whitespace-nowrap"
              >
                {isBn ? 'রিটেইল দেখুন' : 'Browse Retail'}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitWaitlist} className="space-y-3.5">
            <div className="flex items-center gap-1.5 p-1 bg-[var(--pm-surface)] border border-[var(--pm-border)] rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setRole('buyer')}
                aria-pressed={role === 'buyer'}
                className={`min-h-10 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  role === 'buyer'
                    ? 'bg-[var(--pm-card)] text-[var(--pm-text)] shadow-xs border border-[var(--pm-border)]'
                    : 'text-[var(--pm-muted)]'
                }`}
              >
                {isBn ? 'বাল্ক ক্রেতা' : 'Bulk Buyer'}
              </button>
              <button
                type="button"
                onClick={() => setRole('supplier')}
                aria-pressed={role === 'supplier'}
                className={`min-h-10 px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  role === 'supplier'
                    ? 'bg-[var(--pm-card)] text-[var(--pm-text)] shadow-xs border border-[var(--pm-border)]'
                    : 'text-[var(--pm-muted)]'
                }`}
              >
                {isBn ? 'ফ্যাক্টরি / সাপ্লায়ার' : 'Factory / Supplier'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder={isBn ? 'প্রতিষ্ঠান বা দোকানের নাম (ঐচ্ছিক)' : 'Business or store name (optional)'}
                aria-label={isBn ? 'প্রতিষ্ঠানের নাম' : 'Business name'}
                className="min-h-11 px-3.5 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] text-xs sm:text-sm text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:outline-none focus:border-[var(--pm-accent)]"
              />
              <input
                type="text"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={isBn ? 'মোবাইল নম্বর অথবা ইমেইল *' : 'Phone number or email *'}
                aria-label={isBn ? 'যোগাযোগের নম্বর বা ইমেইল' : 'Phone or email'}
                className="min-h-11 px-3.5 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] text-xs sm:text-sm text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:outline-none focus:border-[var(--pm-accent)]"
              />
              <button
                type="submit"
                className="min-h-11 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#315CFF] to-[#7557F5] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer pm-touch"
              >
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span>{isBn ? 'আর্লি অ্যাক্সেস চান' : 'Notify Me at Launch'}</span>
              </button>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-semibold text-[var(--pm-danger)]">
                {formError}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
};
