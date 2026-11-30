import React from 'react';
import { Sparkles, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { SponsoredFeedCard } from '@/components/shared/SponsoredFeedCard';
import { Button } from '@/components/shared/Button';
import { DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';

export interface AdCardData {
  id: string;
  tagEn: string;
  tagBn: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  ctaEn: string;
  ctaBn: string;
  bgGradient: string;
  discountBadge?: string;
  imageUrl?: string;
}

const SAMPLE_AD_CARDS: AdCardData[] = [
  {
    id: 'ad_1',
    tagEn: 'Sponsored Mega Deal',
    tagBn: 'স্পন্সরড মেগা অফার',
    titleEn: 'Factory Direct Retail Deals — Up to 45% Off',
    titleBn: 'ফ্যাক্টরি রেটে খুচরা কেনাকাটা — ৪৫% পর্যন্ত ছাড়',
    descEn: 'Verified authentic brands with 24-hour hyperlocal delivery across Bangladesh.',
    descBn: 'সারাদেশে ২৪ ঘণ্টার মধ্যে হাইপারলোকাল হোম ডেলিভারি ও অরিজিনাল ব্র্যান্ড গ্যারান্টি।',
    ctaEn: 'Grab Offer',
    ctaBn: 'অফার নিন',
    bgGradient: 'from-blue-600 via-indigo-600 to-purple-700',
    discountBadge: '45% OFF',
    imageUrl: '/assets/images/paikarmart_samsung_phone_1794489802379.jpg',
  },
  {
    id: 'ad_2',
    tagEn: '24/7 Pharmacy & Rx',
    tagBn: '২৪/৭ ফার্মেসি ও ওষুধ',
    titleEn: 'Instant Prescription Upload & Verified Drugs',
    titleBn: 'প্রেসক্রিপশন আপলোড করুন ও দ্রুত ওষুধ পান',
    descEn: 'Get authentic medicines delivered within 30 minutes from nearby licensed pharmacies.',
    descBn: 'নিকটস্থ লাইসেন্সপ্রাপ্ত ফার্মেসি থেকে ৩০ মিনিটে খাঁটি ওষুধ ডেলিভারি।',
    ctaEn: 'Upload Rx',
    ctaBn: 'প্রেসক্রিপশন দিন',
    bgGradient: 'from-teal-600 via-emerald-600 to-cyan-700',
    discountBadge: '30 MIN',
    imageUrl: '/assets/images/pharmacy_interior_clean_1794253691558.jpg',
  },
  {
    id: 'ad_3',
    tagEn: 'Escrow Protection',
    tagBn: 'এসক্রো ক্যাশব্যাক',
    titleEn: 'Save 5% Instantly Paying via Escrow Wallet',
    titleBn: 'এসক্রো ওয়ালেটে পেমেন্ট করলে ৫% ইনস্ট্যান্ট সাশ্রয়',
    descEn: 'Secure milestone bookings with zero cancellation fee and verified tracking.',
    descBn: 'জিরো ক্যান্সেলেশন ফি এবং ভেরিফাইড ট্র্যাকিং সহ নিরাপদ সার্ভিস বুকিং।',
    ctaEn: 'Add Funds',
    ctaBn: 'ওয়ালেট',
    bgGradient: 'from-amber-600 via-orange-600 to-red-700',
    discountBadge: '5% CASHBACK',
    imageUrl: '/assets/images/paikarmart_electronics_wholesale_1794489877741.jpg',
  },
  {
    id: 'ad_4',
    tagEn: 'Demand & Sourcing RFQ',
    tagBn: 'ডিমান্ড বোর্ড RFQ',
    titleEn: 'Post Your Product Requirement & Get Bids',
    titleBn: 'আপনার প্রয়োজনীয় পণ্যের রিকোয়েস্ট পোস্ট করুন',
    descEn: 'Let verified suppliers and merchants compete to give you the lowest quote.',
    descBn: 'ভেরিফায়েড সাপ্লায়ার ও বিক্রেতাদের কাছ থেকে সেরা মূল্যের কোটেশন সংগ্রহ করুন।',
    ctaEn: 'Post RFQ',
    ctaBn: 'পোস্ট করুন',
    bgGradient: 'from-purple-700 via-pink-700 to-slate-900',
    discountBadge: 'BEST BIDS',
    imageUrl: '/assets/images/garment_factory_floor_1794253693154.jpg',
  },
];

interface PromotionalAdCardProps {
  index: number;
  isBn: boolean;
  onCtaClick?: (adId: string) => void;
  className?: string;
}

export const PromotionalAdCard: React.FC<PromotionalAdCardProps> = ({
  index,
  isBn,
  onCtaClick,
  className = '',
}) => {
  const ad = SAMPLE_AD_CARDS[index % SAMPLE_AD_CARDS.length];

  return (
    <SponsoredFeedCard
      label={isBn ? ad.tagBn : ad.tagEn}
      className={className}
    >
      <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${ad.bgGradient} p-4 sm:p-5 text-white`}>
        {ad.imageUrl && (
          <img
            src={safeMediaSrc(ad.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
            }}
            className="absolute inset-0 h-full w-full object-cover opacity-30"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/40 to-slate-950/30" />
        <div className="relative z-10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/85">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>{isBn ? ad.tagBn : ad.tagEn}</span>
            </span>
            {ad.discountBadge && (
              <span className="font-mono tabular-nums text-amber-300">
                {ad.discountBadge}
              </span>
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-black leading-tight sm:text-lg text-balance">
              {isBn ? ad.titleBn : ad.titleEn}
            </h3>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-white/90">
              {isBn ? ad.descBn : ad.descEn}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--pm-muted)]">
          <ShieldCheck className="h-4 w-4 text-[var(--pm-accent)] shrink-0" />
          <span>{isBn ? 'স্পন্সরড অফার' : 'Sponsored offer'}</span>
          <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
        </span>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => onCtaClick?.(ad.id)}
          className="min-h-11 text-xs font-bold whitespace-nowrap"
        >
          <span>{isBn ? ad.ctaBn : ad.ctaEn}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </SponsoredFeedCard>
  );
};
