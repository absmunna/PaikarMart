import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  X,
  Image,
  Video,
  Tag,
  Wrench,
  ShoppingBag,
  Send,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  Utensils,
  Gavel,
  Home,
  Package,
  Zap,
  Globe,
  Plus,
  Clock,
} from 'lucide-react';
import { User, CommerceItem, TaggedProduct, PostType, CitizenPostCategory } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { DEFAULT_AVATAR_URL, DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { UniversalComposerModal } from '@/features/content-publishing';
import type { UniversalContentType } from '@paikarmart/shared';

interface UnifiedPostComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  commerceItems: CommerceItem[];
  initialPostType?: PostType;
  onCreatePost: (
    content: string,
    taggedProduct?: TaggedProduct,
    mediaUrl?: string,
    postType?: PostType,
    citizenCategory?: CitizenPostCategory,
    aiSafetyVerified?: boolean,
    aiRiskAssessment?: 'safe' | 'low_risk' | 'high_risk_flagged',
    scheduledAt?: string,
    title?: string,
    summary?: string
  ) => void;
  onOpenVerificationModal?: () => void;
  onUniversalContentCreated?: (created: unknown) => void;
}

const isVideoPreviewUrl = (url: string) =>
  /\.(mp4|webm|mov)(\?|$)/i.test(url) || /^data:video\//i.test(url) || url.startsWith('blob:');

export const UnifiedPostComposerModal: React.FC<UnifiedPostComposerModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  commerceItems,
  initialPostType = 'regular',
  onCreatePost,
  onOpenVerificationModal,
  onUniversalContentCreated,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [postTitle, setPostTitle] = useState('');
  const [postSummary, setPostSummary] = useState('');
  const [content, setContent] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<CommerceItem | null>(null);
  const [pickerMode, setPickerMode] = useState<'none' | 'product' | 'service'>('none');
  const [pickerSearch, setPickerSearch] = useState('');
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'image' | 'video' | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [postType, setPostType] = useState<PostType>(initialPostType);
  const [citizenCategory, setCitizenCategory] = useState<CitizenPostCategory>('general');
  const [isUniversalModalOpen, setIsUniversalModalOpen] = useState(false);
  const [universalModalType, setUniversalModalType] = useState<UniversalContentType>('text_post');
  const [isScheduledMode, setIsScheduledMode] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync initial post type when modal opens
  useEffect(() => {
    if (isOpen) {
      setPostType(initialPostType);
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    } else {
      setIsScheduledMode(false);
      setScheduledDate('');
      setPostTitle('');
      setPostSummary('');
      setContent('');
      setSelectedProduct(null);
      setPickerMode('none');
      setMediaPreview(null);
      setMediaKind(null);
      setMediaError(null);
      setCitizenCategory('general');
    }
  }, [isOpen, initialPostType]);

  // Lock background scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && !isUniversalModalOpen) {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, isUniversalModalOpen, onClose]);

  const handlePhotoSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setMediaError(isBn ? 'অনুগ্রহ করে একটি ছবির ফাইল নির্বাচন করুন।' : 'Please select an image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setMediaError(isBn ? 'ছবির আকার ৪ MB-এর কম হতে হবে।' : 'Image size must be under 4 MB.');
      return;
    }

    setMediaError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaPreview(reader.result);
        setMediaKind('image');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleVideoSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setMediaError(isBn ? 'অনুগ্রহ করে একটি ভিডিও ফাইল নির্বাচন করুন।' : 'Please select a video file.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setMediaError(isBn ? 'ভিডিওর আকার ১৫ MB-এর কম হতে হবে।' : 'Video size must be under 15 MB.');
      return;
    }

    setMediaError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaPreview(reader.result);
        setMediaKind('video');
      }
    };
    reader.readAsDataURL(file);
  };

  // Real-time AI Safety & Moderation Analysis
  const aiRiskAssessment = useMemo<'safe' | 'low_risk' | 'high_risk_flagged'>(() => {
    const combined = `${postTitle} ${postSummary} ${content}`.trim();
    if (!combined) return 'safe';
    const lower = combined.toLowerCase();
    const highRiskKeywords = [
      'অস্ত্র', 'পিস্তল', 'বন্দুক', 'weapon', 'gun', 'explosive',
      'মাদক', 'হেরোইন', 'ড্রাগ', 'drug', 'ইয়াবা', 'গাঁজা',
      'সুদ', 'বেটিং', 'gambling', 'ক্যাসিনো', 'casino', 'পনজি স্ক্যাম', 'pyramid scheme',
      'জাল টাকা', 'হুমকি', 'fake passport', 'জাল এনআইডি',
    ];
    const hasHighRisk = highRiskKeywords.some((keyword) => lower.includes(keyword));
    return hasHighRisk ? 'high_risk_flagged' : 'safe';
  }, [postTitle, postSummary, content]);

  const pickerItems = useMemo(() => {
    const base = pickerMode === 'service'
      ? commerceItems.filter((item) => item.type === 'service')
      : commerceItems.filter((item) => item.type !== 'service');

    if (!pickerSearch.trim()) return base;
    const q = pickerSearch.toLowerCase().trim();
    return base.filter((item) =>
      item.title.toLowerCase().includes(q) ||
      item.category?.toLowerCase().includes(q) ||
      item.storeName?.toLowerCase().includes(q)
    );
  }, [commerceItems, pickerMode, pickerSearch]);

  const isCitizenVerified = currentUser.personalVerification?.status === 'verified';
  const requiresCitizenVerification = citizenCategory !== 'general';
  const hasAnyContent = Boolean(
    postTitle.trim() || postSummary.trim() || content.trim() || selectedProduct || mediaPreview
  );

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!hasAnyContent) return;

    if (requiresCitizenVerification && !isCitizenVerified && onOpenVerificationModal) {
      onOpenVerificationModal();
      return;
    }

    const tagged: TaggedProduct | undefined = selectedProduct
      ? {
          id: selectedProduct.id,
          title: selectedProduct.title,
          price: selectedProduct.price,
          image: selectedProduct.imageUrl,
          category: selectedProduct.category,
          storeName: selectedProduct.storeName,
          storeHandle: selectedProduct.storeHandle,
          type: selectedProduct.type,
        }
      : undefined;

    const cleanTitle = postTitle.trim() || undefined;
    const cleanSummary = postSummary.trim() || undefined;
    const finalContent = content.trim() || cleanSummary || cleanTitle || '';

    onCreatePost(
      finalContent,
      tagged,
      mediaPreview || undefined,
      postType,
      citizenCategory,
      aiRiskAssessment === 'safe',
      aiRiskAssessment,
      isScheduledMode && scheduledDate ? scheduledDate : undefined,
      cleanTitle,
      cleanSummary
    );

    onClose();
  };

  const handleOpenStudio = (type: UniversalContentType) => {
    setUniversalModalType(type);
    setIsUniversalModalOpen(true);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? 'নতুন পোস্ট বা স্টোরি কম্পোজার' : 'Create Post or Story'}
      className="fixed inset-0 z-[150] isolate flex items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-2xl bg-[var(--pm-card)] sm:rounded-3xl border-0 sm:border border-[var(--pm-border)] shadow-2xl flex flex-col overflow-hidden text-[var(--pm-text)] relative z-[151]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Bar */}
        <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[var(--pm-border)] bg-[var(--pm-card)]/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label={isBn ? 'ফিরে যান' : 'Go back'}
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:bg-[var(--pm-surface)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5 sm:hidden" />
              <X className="w-5 h-5 hidden sm:block" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                {isBn ? 'পোস্ট ও স্টোরি কম্পোজার' : 'Unified Post & Story Composer'}
              </h2>
              <p className="text-[11px] text-[var(--pm-muted)] font-medium">
                {postType === 'story'
                  ? (isBn ? '⚡ ২৪ ঘণ্টার লাইভ স্টোরি' : '⚡ 24h Expiring Story')
                  : postType === 'demand'
                  ? (isBn ? '🛒 ক্রেতার চাহিদা / RFQ' : '🛒 Buyer RFQ / Sourcing')
                  : postType === 'sale'
                  ? (isBn ? '🏷️ সরাসরি বিক্রয় বিজ্ঞাপন' : '🏷️ Direct Marketplace Sale')
                  : postType === 'offer_promo'
                  ? (isBn ? '🎁 ক্যাম্পেইন অফার' : '🎁 Promotional Campaign')
                  : (isBn ? '💬 সাধারণ সোশ্যাল পোস্ট' : '💬 Public Community Post')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenStudio('text_post')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--pm-surface)] hover:bg-[var(--pm-surface)]/80 text-[var(--pm-text)] border border-[var(--pm-border)] text-xs font-bold transition-colors cursor-pointer"
              title={isBn ? 'ফুল ফিচারড স্টুডিও খুলুন' : 'Open Universal Studio'}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>{isBn ? 'AI স্টুডিও' : 'AI Studio'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!hasAnyContent}
              className="inline-flex min-h-10 items-center gap-1.5 px-5 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white font-bold text-xs shadow-md shadow-[#315CFF]/20 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer active:scale-95"
            >
              <span>{isBn ? 'শেয়ার করুন' : 'Publish'}</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Post Type Selector Tabs */}
          <div
            role="tablist"
            aria-label={isBn ? 'পোস্টের ধরন' : 'Post type selection'}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)]"
          >
            {[
              { id: 'regular', labelBn: 'পোস্ট', labelEn: 'Post', icon: '📝' },
              { id: 'story', labelBn: 'স্টোরি (২৪ ঘণ্টা)', labelEn: 'Story (24h)', icon: '⚡' },
              { id: 'demand', labelBn: 'ডিমান্ড / চাই', labelEn: 'Demand', icon: '🛒' },
              { id: 'sale', labelBn: 'বিক্রি', labelEn: 'Sell', icon: '🏷️' },
              { id: 'offer_promo', labelBn: 'অফার / প্রোমো', labelEn: 'Offer', icon: '🎁' },
            ].map((tab) => {
              const active = postType === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setPostType(tab.id as PostType)}
                  className={`flex-1 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    active
                      ? tab.id === 'story'
                        ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white shadow-sm'
                        : tab.id === 'demand'
                        ? 'bg-orange-600 text-white shadow-sm'
                        : tab.id === 'sale'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white shadow-sm'
                      : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:bg-[var(--pm-card)]/60'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{isBn ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>

          {/* Mode Context Helper Box */}
          <div
            className={`p-3 rounded-2xl text-xs flex items-center gap-2.5 transition-colors ${
              postType === 'story'
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                : postType === 'demand'
                ? 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/20'
                : postType === 'sale'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                : postType === 'offer_promo'
                ? 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20'
                : 'bg-[var(--pm-surface)] text-[var(--pm-muted)] border border-[var(--pm-border)]'
            }`}
          >
            {postType === 'story' ? (
              <>
                <Zap className="w-4 h-4 shrink-0 text-amber-500" />
                <span>
                  {isBn
                    ? '⚡ স্টোরিটি প্রকাশের ২৪ ঘণ্টা পর স্বয়ংক্রিয়ভাবে এক্সপায়ার হবে। ছবি বা ভিডিও যুক্ত করলে আকর্ষণীয় দেখাবে।'
                    : '⚡ This story will automatically expire after 24 hours. Add an engaging photo or video.'}
                </span>
              </>
            ) : postType === 'demand' ? (
              <>
                <ShoppingBag className="w-4 h-4 shrink-0 text-orange-500" />
                <span>
                  {isBn
                    ? '🛒 কী পণ্য কত পরিমাণ কিনতে চান এবং ডেলিভারি লোকেশন উল্লেখ করুন যাতে ভেন্ডররা সরাসরি কোটেশন দিতে পারে।'
                    : '🛒 Specify the item, quantity, and delivery district so suppliers can bid directly.'}
                </span>
              </>
            ) : postType === 'sale' ? (
              <>
                <Tag className="w-4 h-4 shrink-0 text-emerald-500" />
                <span>
                  {isBn
                    ? '🏷️ পাইকারি লট বা রিটেল পণ্য সরাসরি বিক্রির জন্য মূল্য ও স্টক বিবরণ উল্লেখ করুন।'
                    : '🏷️ Selling wholesale or retail lots? Mention your pricing, MOQ, and specifications.'}
                </span>
              </>
            ) : postType === 'offer_promo' ? (
              <>
                <Sparkles className="w-4 h-4 shrink-0 text-indigo-500" />
                <span>
                  {isBn
                    ? '🎁 সীমিত সময়ের প্রোমো কোড, ডিসকাউন্ট বা বিশেষ অফার প্রচার করুন।'
                    : '🎁 Announce limited-time campaign drops, bulk discounts, or flash sales.'}
                </span>
              </>
            ) : (
              <>
                <Globe className="w-4 h-4 shrink-0 text-[#315CFF]" />
                <span>
                  {isBn
                    ? '🌐 আপনার পোস্টটি পাইকারমার্ট সোশ্যাল ও পাবলিক ফিডে সকলের জন্য উন্মুক্ত থাকবে।'
                    : '🌐 This post will be published publicly across the PaikarMart social stream.'}
                </span>
              </>
            )}
          </div>

          {/* Author Profile Row */}
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-3">
              <img
                src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover ring-2 ring-[var(--pm-border)]"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-[var(--pm-text)]">{currentUser.name}</span>
                  {isCitizenVerified && (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="h-3 w-3" />
                      <span>{isBn ? 'ভেরিফাইড' : 'Verified'}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--pm-muted)]">
                  <span>@{currentUser.handle}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3 h-3 text-[var(--pm-muted)]" />
                    <span>{isBn ? 'পাবলিক' : 'Public'}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Citizen category selector (when not story) */}
            {postType !== 'story' && (
              <div className="relative">
                <select
                  value={citizenCategory}
                  onChange={(e) => setCitizenCategory(e.target.value as CitizenPostCategory)}
                  aria-label={isBn ? 'সিটিজেন ক্যাটাগরি' : 'Citizen category'}
                  className="min-h-9 appearance-none rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] px-3 py-1.5 pr-8 text-xs font-semibold text-[var(--pm-text)] cursor-pointer focus:border-[#315CFF] focus:outline-none"
                >
                  <option value="general">{isBn ? 'সাধারণ' : 'General'}</option>
                  <option value="homemade">{isBn ? 'হোমমেড ফুড' : 'Homemade Food'}</option>
                  <option value="bid">{isBn ? 'নিলাম ও বিড' : 'Bidding'}</option>
                  <option value="property_rent">{isBn ? 'রেন্টাল ও ভাড়া' : 'Rental'}</option>
                  <option value="used_goods">{isBn ? 'পুরাতন পণ্য' : 'Used Goods'}</option>
                </select>
                <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--pm-muted)]">
                  ▼
                </div>
              </div>
            )}
          </div>

          {/* Citizen Verification Warning if category requires KYC */}
          {requiresCitizenVerification && !isCitizenVerified && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <div className="flex-1 space-y-1 text-xs">
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    {isBn ? 'নাগরিক ভেরিফিকেশন প্রয়োজন' : 'Verification Required'}
                  </p>
                  <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                    {citizenCategory === 'homemade' && (
                      <Utensils className="mr-1 inline h-3.5 w-3.5" />
                    )}
                    {citizenCategory === 'bid' && <Gavel className="mr-1 inline h-3.5 w-3.5" />}
                    {citizenCategory === 'property_rent' && <Home className="mr-1 inline h-3.5 w-3.5" />}
                    {citizenCategory === 'used_goods' && (
                      <Package className="mr-1 inline h-3.5 w-3.5" />
                    )}
                    {isBn
                      ? 'হোমমেড খাবার, নিলাম, ভাড়া বা ব্যবহৃত পণ্যের নিরাপত্তা নিশ্চিতে এনআইডি/স্মার্ট কার্ড ভেরিফিকেশন আবশ্যক।'
                      : 'NID or passport verification is required to post homemade food, auctions, rentals, or used goods.'}
                  </p>
                  {onOpenVerificationModal && (
                    <button
                      type="button"
                      onClick={onOpenVerificationModal}
                      className="mt-1.5 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1 font-bold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{isBn ? 'এখনই ভেরিফাই করুন' : 'Verify Identity Now'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Structured Product-Style Post Writing System: Heading + Short Details + Full Details */}
          <div className="space-y-3 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)]/50 p-3.5 sm:p-4">
            {/* 1. Heading (Bold Post Title) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <label
                  htmlFor="unified-post-heading"
                  className="text-[11px] font-extrabold text-[var(--pm-text)]"
                >
                  {isBn ? 'শিরোনাম (Heading)' : 'Heading'}
                </label>
                <span className="text-[10px] font-medium text-[var(--pm-muted)]">
                  {isBn ? 'কার্ডে বোল্ড হেডার হিসেবে দেখাবে' : 'Shown bold on feed card'}
                </span>
              </div>
              <input
                id="unified-post-heading"
                type="text"
                maxLength={140}
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={
                  postType === 'demand'
                    ? isBn
                      ? 'যেমন: জরুরি ৫০০ বস্তা প্রিমিয়াম মিনিকেট চাল প্রয়োজন...'
                      : 'e.g., Need 500 Bags of Premium Grade A Rice...'
                    : postType === 'sale'
                    ? isBn
                      ? 'যেমন: প্রিমিয়াম কটন টি-শার্ট হোলসেল লট ও রিটেল সেল...'
                      : 'e.g., Premium Cotton T-Shirts Wholesale Lot & Retail...'
                    : postType === 'offer_promo'
                    ? isBn
                      ? 'যেমন: ঈদ ধামাকা ২০% ফ্ল্যাশ ডিসকাউন্ট অফার!'
                      : 'e.g., Flash 20% Bulk Order Discount Campaign!'
                    : isBn
                    ? 'আপনার পোস্ট বা পণ্যের আকর্ষণীয় শিরোনাম লিখুন...'
                    : 'Write a clear, bold headline for your post...'
                }
                className="w-full rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3.5 py-2.5 text-sm sm:text-[15px] font-extrabold text-[var(--pm-text)] placeholder:font-medium placeholder:text-[var(--pm-muted)] focus:border-[#315CFF] focus:outline-none focus:ring-1 focus:ring-[#315CFF]/30"
              />
            </div>

            {/* 2. Short Details (Expandable Summary) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <label
                  htmlFor="unified-post-summary"
                  className="text-[11px] font-extrabold text-[var(--pm-text)]"
                >
                  {isBn ? 'সংক্ষিপ্ত বিবরণ (Short Details)' : 'Short Details'}
                </label>
                <span className="text-[10px] font-medium text-[var(--pm-muted)]">
                  {isBn ? 'ক্লিক করলে কার্ডের ভেতরে খুলবে' : 'Expands inline on card tap'}
                </span>
              </div>
              <textarea
                id="unified-post-summary"
                rows={2}
                maxLength={320}
                value={postSummary}
                onChange={(e) => setPostSummary(e.target.value)}
                placeholder={
                  isBn
                    ? '১–২ লাইনের মূল তথ্য লিখুন (দাম, স্টক, কোয়ালিটি বা দ্রুত সারসংক্ষেপ)...'
                    : 'Write a 1–2 line summary (key highlights, pricing, quantity, or takeaway)...'
                }
                className="w-full resize-none rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[#315CFF] focus:outline-none focus:ring-1 focus:ring-[#315CFF]/30"
              />
            </div>

            {/* 3. Full Details (Complete Product / Story / Spec Body) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <label
                  htmlFor="unified-post-details"
                  className="text-[11px] font-extrabold text-[var(--pm-text)]"
                >
                  {isBn ? 'বিস্তারিত তথ্য (Full Details)' : 'Full Details'}
                </label>
                <span className="text-[10px] font-medium text-[var(--pm-muted)]">
                  {isBn ? '“See More Details” পেজে সম্পূর্ণ দেখাবে' : 'Shown in full post details page'}
                </span>
              </div>
              <textarea
                id="unified-post-details"
                ref={textareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  postType === 'story'
                    ? isBn
                      ? '২৪ ঘণ্টার স্টোরির বিস্তারিত বিবরণ বা লাইভ আপডেট লিখুন...'
                      : 'Share full 24h story update, drop details, or moment...'
                    : postType === 'demand'
                    ? isBn
                      ? 'পণ্যটির স্পেসিফিকেশন, বাজেট, পরিমাণ এবং ডেলিভারি লোকেশনের সম্পূর্ণ তথ্য লিখুন...'
                      : 'Add complete item specs, quantity, target budget, and delivery district...'
                    : postType === 'sale'
                    ? isBn
                      ? 'পণ্যটির সম্পূর্ণ স্পেসিফিকেশন, ব্র্যান্ড, ওয়ারেন্টি, MOQ ও ডেলিভারি শর্ত লিখুন...'
                      : 'Add full product specifications, warranty, MOQ, pricing, and delivery terms...'
                    : postType === 'offer_promo'
                    ? isBn
                      ? 'ক্যাম্পেইনের সম্পূর্ণ শর্তাবলি, ডিসকাউন্ট ও ভাউচার কোড বিবরণ লিখুন...'
                      : 'Add complete offer terms, eligibility, voucher code, and validity details...'
                    : isBn
                    ? `${currentUser.name.split(' ')[0]}, সম্পূর্ণ বিবরণ, স্পেসিফিকেশন বা গল্প লিখুন...`
                    : `Write full details, product specs, or complete story, ${currentUser.name.split(' ')[0]}...`
                }
                rows={postType === 'story' ? 3 : 4}
                className="w-full resize-none rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-3 sm:p-3.5 text-sm leading-relaxed text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[#315CFF] focus:outline-none focus:ring-1 focus:ring-[#315CFF]/30"
              />
            </div>

            {/* Media Upload Error */}
            {mediaError && (
              <p className="text-xs text-rose-500 font-medium px-1 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{mediaError}</span>
              </p>
            )}

            {/* AI Safety Risk Warning if flagged */}
            {aiRiskAssessment === 'high_risk_flagged' && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {isBn
                    ? 'সতর্কতা: পোস্টে নিষিদ্ধ দ্রব্য বা নিয়ম লঙ্ঘনকারী শব্দাবলি পাওয়া গেছে। পোস্ট করার পূর্বে তথ্য সংশোধন করুন।'
                    : 'Notice: Prohibited keywords detected in your draft. Please review and remove before sharing.'}
                </span>
              </div>
            )}
          </div>

          {/* Attached Media Preview (with 9:16 aspect ratio preview for stories) */}
          {mediaPreview && (
            <div className="relative rounded-2xl overflow-hidden border border-[var(--pm-border)] bg-black/90">
              <button
                type="button"
                onClick={() => {
                  setMediaPreview(null);
                  setMediaKind(null);
                }}
                aria-label={isBn ? 'মিডিয়া মুছে ফেলুন' : 'Remove media'}
                className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {postType === 'story' ? (
                <div className="relative aspect-[9/16] max-h-[380px] mx-auto overflow-hidden rounded-xl">
                  {mediaKind === 'video' || isVideoPreviewUrl(mediaPreview) ? (
                    <video
                      src={mediaPreview}
                      controls
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={mediaPreview}
                      alt="Story preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  {content.trim() && (
                    <div className="absolute bottom-4 left-4 right-4 p-3 rounded-xl bg-black/60 backdrop-blur-sm text-white text-xs font-bold text-center">
                      {content}
                    </div>
                  )}
                </div>
              ) : mediaKind === 'video' || isVideoPreviewUrl(mediaPreview) ? (
                <video
                  src={mediaPreview}
                  controls
                  className="w-full max-h-[320px] object-contain mx-auto"
                />
              ) : (
                <img
                  src={mediaPreview}
                  alt="Post attachment"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[320px] object-cover"
                />
              )}
            </div>
          )}

          {/* Attached Tagged Product / Service Pill */}
          {selectedProduct && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)]">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={safeMediaSrc(selectedProduct.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                  alt={selectedProduct.title}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--pm-accent)]">
                      {selectedProduct.type === 'service' ? (isBn ? 'সার্ভিস' : 'Service') : (isBn ? 'পণ্য' : 'Product')}
                    </span>
                    {selectedProduct.badge && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-[var(--pm-card)] text-[var(--pm-muted)] border border-[var(--pm-border)]">
                        {selectedProduct.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[var(--pm-text)] truncate">{selectedProduct.title}</p>
                  <p className="text-xs font-mono font-bold text-[var(--pm-accent)]">৳{selectedProduct.price.toLocaleString()}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label={isBn ? 'পণ্য ট্যাগ সরান' : 'Remove product tag'}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--pm-muted)] hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Product / Service Catalog Search & Picker Drawer */}
          {pickerMode !== 'none' && (
            <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--pm-text)]">
                  {pickerMode === 'service'
                    ? isBn ? 'সার্ভিস নির্বাচন করুন' : 'Select a Service'
                    : isBn ? 'মার্কেটপ্লেস পণ্য নির্বাচন করুন' : 'Select a Marketplace Item'}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerMode('none')}
                  className="text-xs text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
              </div>

              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder={
                  pickerMode === 'service'
                    ? isBn ? 'সার্ভিস খুঁজুন...' : 'Search services...'
                    : isBn ? 'পণ্য খুঁজুন...' : 'Search products...'
                }
                className="w-full rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-2 text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:border-[#315CFF] focus:outline-none"
              />

              {pickerItems.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto no-scrollbar">
                  {pickerItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedProduct(item);
                        setPickerMode('none');
                        setPickerSearch('');
                      }}
                      className="flex items-center gap-2.5 p-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] hover:border-[#315CFF] transition-all text-left cursor-pointer"
                    >
                      <img
                        src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="truncate">
                        <p className="text-xs font-bold text-[var(--pm-text)] truncate">{item.title}</p>
                        <p className="text-[10px] font-mono text-[var(--pm-accent)] font-bold">
                          ৳{item.price.toLocaleString()}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--pm-muted)] py-3 text-center">
                  {pickerMode === 'service'
                    ? isBn ? 'কোনো সার্ভিস পাওয়া যায়নি।' : 'No services found.'
                    : isBn ? 'কোনো পণ্য পাওয়া যায়নি।' : 'No products found.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Modal Bottom Actions Bar */}
        <footer className="px-4 sm:px-6 py-3.5 border-t border-[var(--pm-border)] bg-[var(--pm-card)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoSelect}
            className="hidden"
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            onChange={handleVideoSelect}
            className="hidden"
          />

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() =>
                mediaPreview && mediaKind === 'image'
                  ? (setMediaPreview(null), setMediaKind(null))
                  : fileInputRef.current?.click()
              }
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                mediaPreview && mediaKind === 'image'
                  ? 'border-[var(--pm-success)] bg-[var(--pm-success-soft)] text-[var(--pm-success)]'
                  : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:border-[#315CFF]'
              }`}
            >
              <Image className="h-3.5 w-3.5 text-emerald-500" />
              <span>{isBn ? 'ছবি' : 'Photo'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                mediaPreview && mediaKind === 'video'
                  ? (setMediaPreview(null), setMediaKind(null))
                  : videoInputRef.current?.click()
              }
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                mediaPreview && mediaKind === 'video'
                  ? 'border-[var(--pm-success)] bg-[var(--pm-success-soft)] text-[var(--pm-success)]'
                  : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:border-[#315CFF]'
              }`}
            >
              <Video className="h-3.5 w-3.5 text-rose-500" />
              <span>{isBn ? 'ভিডিও' : 'Video'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPickerMode((prev) => (prev === 'product' ? 'none' : 'product'))}
              aria-pressed={pickerMode === 'product'}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                pickerMode === 'product' || (selectedProduct && selectedProduct.type !== 'service')
                  ? 'border-[var(--pm-accent)] bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                  : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:border-[#315CFF]'
              }`}
            >
              <Tag className="h-3.5 w-3.5 text-[#315CFF]" />
              <span>{isBn ? 'পণ্য ট্যাগ' : 'Tag Item'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsScheduledMode((prev) => !prev)}
              aria-pressed={isScheduledMode}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                isScheduledMode
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300'
                  : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:border-[#315CFF]'
              }`}
            >
              <Clock className="h-3.5 w-3.5 text-indigo-500" />
              <span>{isBn ? (isScheduledMode ? 'শিডিউলড' : 'শিডিউল') : (isScheduledMode ? 'Scheduled' : 'Schedule')}</span>
            </button>
          </div>

          {/* Schedule Date & Time Picker Drawer */}
          {isScheduledMode && (
            <div className="w-full p-3 rounded-2xl border border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/20 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200">
                <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{isBn ? 'ভবিষ্যতের প্রকাশের সময় নির্ধারণ করুন:' : 'Select Future Publication Date & Time:'}</span>
              </div>
              <input
                type="datetime-local"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="rounded-xl border border-indigo-300 dark:border-indigo-800 bg-[var(--pm-card)] px-3 py-1.5 text-xs font-mono font-bold text-[var(--pm-text)] focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-bold text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={!hasAnyContent}
              className="flex-1 sm:flex-initial inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-6 text-xs font-bold text-white shadow-md shadow-[#315CFF]/20 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer active:scale-95"
            >
              <span>{isBn ? 'শেয়ার করুন' : 'Share'}</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </footer>
      </div>

      {/* Universal Content Studio Modal */}
      <UniversalComposerModal
        isOpen={isUniversalModalOpen}
        onClose={() => setIsUniversalModalOpen(false)}
        currentUser={currentUser}
        commerceItems={commerceItems}
        initialContentType={universalModalType}
        initialContent={content}
        onSuccess={(created) => {
          setIsUniversalModalOpen(false);
          onClose();
          if (onUniversalContentCreated) {
            onUniversalContentCreated(created);
          } else {
            const anyItem = created as { body?: string; title?: string; summary?: string; mediaUrls?: string[]; contentType?: string };
            const postText = anyItem.body || anyItem.title || 'Universal Publication';
            const media = anyItem.mediaUrls?.[0];
            onCreatePost(postText, undefined, media, postType, citizenCategory, true, 'safe', undefined, anyItem.title, anyItem.summary);
          }
        }}
      />
    </div>
  );
};
