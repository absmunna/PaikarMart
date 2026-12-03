import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  HelpCircle,
  Play,
  ShoppingBag,
  Sparkles,
  Tag,
  Youtube,
} from 'lucide-react';
import type { CommerceItem, ContentTypeDefinition } from '@paikarmart/shared';
import type { YouTubePreviewResponse } from '../services/contentPublishingApiClient';
import { useLanguage } from '@/contexts/LanguageContext';
import { previewYouTubeUrlApi } from '../services/contentPublishingApiClient';

interface DynamicContentFormFieldsProps {
  contentType: ContentTypeDefinition;
  title: string;
  onChangeTitle: (title: string) => void;
  summary: string;
  onChangeSummary: (summary: string) => void;
  structuredPayload: Record<string, unknown>;
  onChangeStructuredPayload: (payload: Record<string, unknown>) => void;
  startsAt: string;
  onChangeStartsAt: (val: string) => void;
  expiresAt: string;
  onChangeExpiresAt: (val: string) => void;
  externalUrl: string;
  onChangeExternalUrl: (val: string) => void;
  taggedProduct: CommerceItem | null;
  onOpenProductPicker: () => void;
  onClearTaggedProduct: () => void;
}

export const DynamicContentFormFields: React.FC<DynamicContentFormFieldsProps> = ({
  contentType,
  title,
  onChangeTitle,
  summary,
  onChangeSummary,
  structuredPayload,
  onChangeStructuredPayload,
  startsAt,
  onChangeStartsAt,
  expiresAt,
  onChangeExpiresAt,
  externalUrl,
  onChangeExternalUrl,
  taggedProduct,
  onOpenProductPicker,
  onClearTaggedProduct,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [ytPreview, setYtPreview] = useState<YouTubePreviewResponse | null>(null);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);

  const updateField = (key: string, value: unknown) => {
    onChangeStructuredPayload({
      ...structuredPayload,
      [key]: value,
    });
  };

  // Instant YouTube validation & oEmbed preview fetching with debounce
  useEffect(() => {
    if (!contentType.supportsYoutubeUrl || !externalUrl.trim()) {
      setYtPreview(null);
      setYtError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setYtLoading(true);
      setYtError(null);
      try {
        const preview = await previewYouTubeUrlApi(externalUrl.trim(), taggedProduct?.id);
        if (preview.valid) {
          setYtPreview(preview);
          if (!title.trim() && preview.title) {
            onChangeTitle(preview.title);
          }
        } else {
          setYtError(preview.error || (isBn ? 'ইউটিউব লিঙ্কটি সঠিক নয়।' : 'Invalid YouTube URL.'));
          setYtPreview(null);
        }
      } catch (err: any) {
        setYtError(err?.message || (isBn ? 'প্রিভিউ লোড করা যায়নি।' : 'Could not fetch preview.'));
        setYtPreview(null);
      } finally {
        setYtLoading(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [externalUrl, contentType.supportsYoutubeUrl, taggedProduct?.id]);

  const isArticleKind =
    contentType.id === 'blog_article' ||
    contentType.id === 'news_article' ||
    contentType.id === 'educational_article' ||
    contentType.id === 'tutorial';

  const isOfferKind =
    contentType.id === 'special_offer' ||
    contentType.id === 'discount_campaign' ||
    contentType.id === 'service_promotion' ||
    contentType.id === 'wholesale_offer';

  const isProductKind =
    contentType.id === 'product_listing' ||
    contentType.id === 'wholesale_offer' ||
    contentType.id === 'product_collection';

  const isServiceKind =
    contentType.id === 'service_listing' ||
    contentType.id === 'local_service' ||
    contentType.id === 'booking_service';

  const isDemandKind = contentType.category === 'demand';

  const isPollKind = contentType.id === 'poll' || contentType.id === 'community_poll';

  return (
    <div className="space-y-3.5">
      {/* 1. Structured Heading & Short Details across all content types */}
      <div className="space-y-2.5 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)]/50 p-3">
        <div>
          <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
            {isBn ? 'শিরোনাম (Heading)' : 'Heading / Title'}
            {isArticleKind && <span className="text-red-500 ml-1">*</span>}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder={
              isArticleKind
                ? isBn
                  ? 'যেমন: ঢাকার সেরা ৫টি পাইকারি কাপড়ের বাজার গাইড...'
                  : 'e.g. Complete Guide to Dhaka Wholesale Apparel Markets...'
                : isBn
                  ? 'আকর্ষণীয় বোল্ড শিরোনাম লিখুন...'
                  : 'Write a clear bold headline...'
            }
            className="w-full px-3.5 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-bold text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)] transition-all"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
            {isBn ? 'সংক্ষিপ্ত বিবরণ (Short Details)' : 'Short Details'}
          </label>
          <textarea
            rows={2}
            maxLength={320}
            value={summary}
            onChange={(e) => onChangeSummary(e.target.value)}
            placeholder={
              isBn
                ? '১–২ লাইনের সংক্ষিপ্ত সারসংক্ষেপ লিখুন (কার্ডে ক্লিক করলে খুলবে)...'
                : '1–2 line quick summary (expands inline on card tap)...'
            }
            className="w-full resize-none px-3.5 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)] transition-all"
          />
        </div>
      </div>

      {/* 2. YouTube Link Input & Preview Card */}
      {contentType.supportsYoutubeUrl && (
        <div className="p-3.5 rounded-2xl border border-red-500/20 bg-red-500/5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5">
              <Youtube className="w-4 h-4" />
              <span>{isBn ? 'ইউটিউব ভিডিও / রিভিউ লিঙ্ক' : 'YouTube Video / Review Link'}</span>
            </span>
            <span className="text-[10px] text-[var(--pm-muted)]">
              {isBn ? 'অফিসিয়াল ইউটিউব প্লেয়ার' : 'youtube-nocookie embed'}
            </span>
          </div>

          <div className="relative">
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => onChangeExternalUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="w-full px-3.5 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-red-500"
            />
            {ytLoading && (
              <span className="absolute right-3 top-2.5 text-[10px] font-bold text-red-500 animate-pulse">
                {isBn ? 'যাচাই হচ্ছে...' : 'Validating...'}
              </span>
            )}
          </div>

          {ytError && (
            <p className="text-[11px] font-semibold text-red-500 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{ytError}</span>
            </p>
          )}

          {ytPreview && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] shadow-xs">
              {ytPreview.thumbnailUrl && (
                <div className="relative w-24 h-16 rounded-lg overflow-hidden shrink-0 bg-black">
                  <img
                    src={ytPreview.thumbnailUrl}
                    alt={ytPreview.title || 'YouTube thumbnail'}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Play className="w-5 h-5 text-white fill-current" />
                  </div>
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-bold text-[var(--pm-text)] line-clamp-1">
                  {ytPreview.title || 'YouTube Video'}
                </p>
                {ytPreview.authorName && (
                  <p className="text-[11px] text-[var(--pm-muted)] truncate">
                    {isBn ? 'চ্যানেল:' : 'Channel:'} {ytPreview.authorName}
                  </p>
                )}
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full font-bold">
                    ✓ {isBn ? 'এমবেড অনুমোদিত' : 'Verified Embed'}
                  </span>
                  {ytPreview.verifiedPurchase && (
                    <span className="text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded-full">
                      ★ {isBn ? 'যাচাইকৃত ক্রেতা' : 'Verified Buyer'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Product Fields (Price, Condition, Category, Stock Qty) */}
      {isProductKind && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)]">
          <div>
            <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
              {isBn ? 'মূল্য (৳ BDT) *' : 'Price (৳ BDT) *'}
            </label>
            <input
              type="number"
              min="0"
              required
              value={String(structuredPayload.priceBdt || '')}
              onChange={(e) => updateField('priceBdt', e.target.value ? Number(e.target.value) : '')}
              placeholder="e.g. 1450"
              className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono font-bold text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
              {isBn ? 'পণ্যের অবস্থা' : 'Condition'}
            </label>
            <select
              value={String(structuredPayload.condition || 'new')}
              onChange={(e) => updateField('condition', e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-semibold text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)] cursor-pointer"
            >
              <option value="new">{isBn ? 'সম্পূর্ণ নতুন (Brand New)' : 'Brand New'}</option>
              <option value="homemade">{isBn ? 'হোমমেড / হস্তশিল্প' : 'Homemade / Craft'}</option>
              <option value="used_like_new">{isBn ? 'ব্যবহৃত - নতুনের মতো' : 'Used - Like New'}</option>
              <option value="used_good">{isBn ? 'ব্যবহৃত - ভালো অবস্থা' : 'Used - Good'}</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
              {isBn ? 'ক্যাটাগরি' : 'Category'}
            </label>
            <input
              type="text"
              value={String(structuredPayload.category || '')}
              onChange={(e) => updateField('category', e.target.value)}
              placeholder={isBn ? 'যেমন: ইলেকট্রনিক্স, ফ্যাশন, গ্রোসারি' : 'e.g. Electronics, Fashion, Grocery'}
              className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
              {isBn ? 'মজুদ পরিমাণ (Stock)' : 'Available Quantity'}
            </label>
            <input
              type="number"
              min="1"
              value={String(structuredPayload.stockQty || '')}
              onChange={(e) => updateField('stockQty', e.target.value ? Number(e.target.value) : '')}
              placeholder="1"
              className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
            />
          </div>
        </div>
      )}

      {/* 4. Offer / Campaign Fields (Discount, Promo Code, Starts & Expiry) */}
      {isOfferKind && (
        <div className="p-3.5 rounded-2xl bg-purple-500/5 border border-purple-500/20 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-purple-600 dark:text-purple-400">
            <Tag className="w-4 h-4" />
            <span>{isBn ? 'ছাড় ও প্রমোশনাল সেটিংস' : 'Discount & Promo Campaign Details'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'ছাড়ের ধরন' : 'Discount Type'}
              </label>
              <select
                value={String(structuredPayload.discountType || 'percent')}
                onChange={(e) => updateField('discountType', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-semibold text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)] cursor-pointer"
              >
                <option value="percent">{isBn ? 'শতাংশ (% Percent)' : 'Percentage (%)'}</option>
                <option value="flat">{isBn ? 'নির্দিষ্ট টাকা (৳ Flat)' : 'Flat Amount (BDT)'}</option>
                <option value="free_shipping">{isBn ? 'ফ্রি ডেলিভারি' : 'Free Shipping'}</option>
                <option value="bundle">{isBn ? 'বান্ডেল ডিল' : 'Bundle Deal'}</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'ছাড়ের পরিমাণ *' : 'Discount Value *'}
              </label>
              <input
                type="number"
                min="1"
                value={String(structuredPayload.discountValue || '')}
                onChange={(e) => updateField('discountValue', e.target.value ? Number(e.target.value) : '')}
                placeholder="e.g. 15"
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono font-bold text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'প্রমো কোড (ঐচ্ছিক)' : 'Promo Code'}
              </label>
              <input
                type="text"
                value={String(structuredPayload.promoCode || '')}
                onChange={(e) => updateField('promoCode', e.target.value.toUpperCase())}
                placeholder="e.g. EID15"
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono font-bold uppercase text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-purple-500" />
                <span>{isBn ? 'অফার শুরু (Starts At)' : 'Campaign Starts At'}</span>
              </label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => onChangeStartsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-purple-500" />
                <span>{isBn ? 'মেয়াদ শেষ (Expires At) *' : 'Campaign Ends At *'}</span>
              </label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => onChangeExpiresAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* 5. Service Fields */}
      {isServiceKind && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)]">
          <div>
            <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
              {isBn ? 'শুরুর ফি (Starting Rate BDT) *' : 'Starting Rate (BDT) *'}
            </label>
            <input
              type="number"
              min="0"
              value={String(structuredPayload.baseRateBdt || '')}
              onChange={(e) => updateField('baseRateBdt', e.target.value ? Number(e.target.value) : '')}
              placeholder="e.g. 800"
              className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono font-bold text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
              {isBn ? 'সার্ভিস কভারেজ এলাকা *' : 'Coverage Area *'}
            </label>
            <input
              type="text"
              value={String(structuredPayload.serviceArea || '')}
              onChange={(e) => updateField('serviceArea', e.target.value)}
              placeholder={isBn ? 'যেমন: ধানমন্ডি, মিরপুর, গুলশান' : 'e.g. Mirpur, Dhanmondi, Gulshan'}
              className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
            />
          </div>
        </div>
      )}

      {/* 6. Demand Fields (Quantity, Min/Max Budget, Location, Urgency) */}
      {isDemandKind && (
        <div className="p-3.5 rounded-2xl bg-orange-500/5 border border-orange-500/20 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400">
            <Sparkles className="w-4 h-4" />
            <span>{isBn ? 'চাহিদা ও বাজেটের বিবরণ' : 'Requirement & Target Budget'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'প্রয়োজনীয় পরিমাণ' : 'Quantity Needed'}
              </label>
              <input
                type="text"
                value={String(structuredPayload.quantity || '')}
                onChange={(e) => updateField('quantity', e.target.value)}
                placeholder={isBn ? 'যেমন: ৫০ পিস / ১টি' : 'e.g. 50 pcs / 1 unit'}
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'সর্বনিম্ন বাজেট (৳)' : 'Min Budget (BDT)'}
              </label>
              <input
                type="number"
                min="0"
                value={String(structuredPayload.budgetMinBdt || '')}
                onChange={(e) => updateField('budgetMinBdt', e.target.value ? Number(e.target.value) : '')}
                placeholder="1000"
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono font-bold text-[var(--pm-text)] outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'সর্বোচ্চ বাজেট (৳)' : 'Max Budget (BDT)'}
              </label>
              <input
                type="number"
                min="0"
                value={String(structuredPayload.budgetMaxBdt || '')}
                onChange={(e) => updateField('budgetMaxBdt', e.target.value ? Number(e.target.value) : '')}
                placeholder="5000"
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-mono font-bold text-[var(--pm-text)] outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'পছন্দের এলাকা / অবস্থান *' : 'Target Location / City *'}
              </label>
              <input
                type="text"
                value={String(structuredPayload.locationArea || '')}
                onChange={(e) => updateField('locationArea', e.target.value)}
                placeholder={isBn ? 'যেমন: মিরপুর ১০, ঢাকা' : 'e.g. Mirpur 10, Dhaka'}
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[var(--pm-text)] mb-1 block">
                {isBn ? 'জরুরিত্ব (Urgency)' : 'Urgency'}
              </label>
              <select
                value={String(structuredPayload.urgency || 'normal')}
                onChange={(e) => updateField('urgency', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs font-semibold text-[var(--pm-text)] outline-none focus:border-orange-500 cursor-pointer"
              >
                <option value="normal">{isBn ? 'সাধারণ (Standard)' : 'Standard'}</option>
                <option value="urgent">{isBn ? 'জরুরি (Urgent - 24h response)' : 'Urgent (24h response)'}</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* 7. Poll Options */}
      {isPollKind && (
        <div className="p-3.5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-2.5">
          <label className="text-xs font-bold text-[var(--pm-text)] block">
            {isBn ? 'ভোটের অপশনসমূহ *' : 'Poll Choices *'}
          </label>
          <input
            type="text"
            value={String(structuredPayload.optionA || '')}
            onChange={(e) => updateField('optionA', e.target.value)}
            placeholder={isBn ? 'অপশন ১ (আবশ্যক)' : 'Option 1 (Required)'}
            className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
          />
          <input
            type="text"
            value={String(structuredPayload.optionB || '')}
            onChange={(e) => updateField('optionB', e.target.value)}
            placeholder={isBn ? 'অপশন ২ (আবশ্যক)' : 'Option 2 (Required)'}
            className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
          />
          <input
            type="text"
            value={String(structuredPayload.optionC || '')}
            onChange={(e) => updateField('optionC', e.target.value)}
            placeholder={isBn ? 'অপশন ৩ (ঐচ্ছিক)' : 'Option 3 (Optional)'}
            className="w-full px-3 py-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
          />
        </div>
      )}

      {/* 8. Temporary 24h Notice */}
      {contentType.id === 'temporary_photo' && (
        <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-700 dark:text-purple-300 text-xs font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 shrink-0 text-purple-500" />
          <span>
            {isBn
              ? 'এটি একটি ২৪ ঘণ্টার স্টোরি। প্রকাশের ২৪ ঘণ্টা পর এটি স্বয়ংক্রিয়ভাবে মেয়াদোত্তীর্ণ ও আর্কাইভ হবে, কিন্তু আপনার প্রোফাইল বা মূল ফিড ব্যাহত হবে না।'
              : 'This is a 24-hour story. It will auto-expire and archive in 24 hours without affecting your permanent feed or profile.'}
          </span>
        </div>
      )}
    </div>
  );
};
