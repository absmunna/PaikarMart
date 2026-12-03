import React, { useState, useMemo, useEffect } from 'react';
import {
  Image,
  Video,
  Tag,
  Send,
  X,
  ShoppingBag,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  Gavel,
  Home,
  Package,
  Utensils,
  Wrench,
} from 'lucide-react';
import { User, CommerceItem, TaggedProduct, PostType, CitizenPostCategory } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { DEFAULT_AVATAR_URL, DEFAULT_PRODUCT_IMAGE_URL, safeMediaSrc } from '@/shared/utils';
import { UniversalComposerModal } from '@/features/content-publishing';
import type { UniversalContentType } from '@paikarmart/shared';

interface PostComposerProps {
  currentUser: User;
  commerceItems: CommerceItem[];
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
  composerInputRef?: React.RefObject<HTMLTextAreaElement | null>;
  requestedPostType?: PostType | null;
  onRequestedPostTypeHandled?: () => void;
}

const isVideoPreviewUrl = (url: string) =>
  /\.(mp4|webm|mov)(\?|$)/i.test(url) || /^data:video\//i.test(url) || url.startsWith('blob:');

export const PostComposer: React.FC<PostComposerProps> = ({
  currentUser,
  commerceItems,
  onCreatePost,
  onOpenVerificationModal,
  onUniversalContentCreated,
  composerInputRef,
  requestedPostType,
  onRequestedPostTypeHandled,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [content, setContent] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<CommerceItem | null>(null);
  const [pickerMode, setPickerMode] = useState<'none' | 'product' | 'service'>('none');
  const [pickerSearch, setPickerSearch] = useState('');
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaKind, setMediaKind] = useState<'image' | 'video' | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [postType, setPostType] = useState<PostType>('regular');
  const [citizenCategory, setCitizenCategory] = useState<CitizenPostCategory>('general');
  const [isUniversalModalOpen, setIsUniversalModalOpen] = useState(false);
  const [universalModalType, setUniversalModalType] = useState<UniversalContentType>('text_post');
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const videoInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (requestedPostType) {
      setPostType(requestedPostType);
      if (requestedPostType === 'demand') {
        setUniversalModalType('product_demand');
        setIsUniversalModalOpen(true);
      } else if (requestedPostType === 'offer_promo') {
        setUniversalModalType('special_offer');
        setIsUniversalModalOpen(true);
      } else if (requestedPostType === 'story') {
        setUniversalModalType('temporary_photo');
        setIsUniversalModalOpen(true);
      }
      onRequestedPostTypeHandled?.();
    }
  }, [requestedPostType, onRequestedPostTypeHandled]);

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
    if (!content.trim()) return 'safe';
    const lower = content.toLowerCase();
    const highRiskKeywords = [
      'অস্ত্র', 'পিস্তল', 'বন্দুক', 'weapon', 'gun', 'explosive',
      'মাদক', 'হেরোইন', 'ড্রাগ', 'drug', 'ইয়াবা', 'গাঁজা',
      'সুদ', 'বেটিং', 'gambling', 'ক্যাসিনো', 'casino', 'পনজি স্ক্যাম', 'pyramid scheme',
      'জাল টাকা', 'হুমকি', 'fake passport', 'জাল এনআইডি'
    ];
    const hasHighRisk = highRiskKeywords.some((keyword) => lower.includes(keyword));
    return hasHighRisk ? 'high_risk_flagged' : 'safe';
  }, [content]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !selectedProduct && !mediaPreview) return;

    if (requiresCitizenVerification && !isCitizenVerified && onOpenVerificationModal) {
      onOpenVerificationModal();
      return;
    }

    let tagged: TaggedProduct | undefined = undefined;
    if (selectedProduct) {
      tagged = {
        id: selectedProduct.id,
        title: selectedProduct.title,
        price: selectedProduct.price,
        image: selectedProduct.imageUrl,
        category: selectedProduct.category,
        storeName: selectedProduct.storeName,
        storeHandle: selectedProduct.storeHandle,
        type: selectedProduct.type
      };
    }

    onCreatePost(
      content,
      tagged,
      mediaPreview || (selectedProduct ? selectedProduct.imageUrl : undefined),
      postType,
      citizenCategory,
      aiRiskAssessment === 'safe',
      aiRiskAssessment
    );
    setContent('');
    setSelectedProduct(null);
    setPickerMode('none');
    setMediaPreview(null);
    setMediaKind(null);
    setMediaError(null);
    setPostType('regular');
    setCitizenCategory('general');
  };

  return (
    <div className={`bg-[var(--pm-card)] text-[var(--pm-text)] border transition-all rounded-[var(--pm-premium-card-radius,22px)] p-4 sm:p-5 shadow-[0_6px_22px_rgba(0,0,0,0.05)] ${
      postType === 'demand' ? 'border-orange-500/40 ring-1 ring-orange-500/10' : 
      postType === 'sale' ? 'border-[var(--pm-success)]/40 ring-1 ring-[var(--pm-success)]/10' :
      postType === 'story' ? 'border-[#7557F5]/40 ring-1 ring-[#7557F5]/10' :
      'border-[var(--pm-border)]'
    }`}>
      
      {/* Top Studio Trigger Bar */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--pm-border)]">
        <span className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
          {isBn ? 'নতুন প্রকাশনা তৈরি করুন' : 'Create Publication'}
        </span>
        <button
          type="button"
          onClick={() => {
            const mappedType: UniversalContentType =
              postType === 'demand' ? 'product_demand' :
              postType === 'sale' ? 'product_listing' :
              postType === 'story' ? 'temporary_photo' :
              postType === 'offer_promo' ? 'special_offer' : 'text_post';
            setUniversalModalType(mappedType);
            setIsUniversalModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full bg-gradient-to-r from-blue-600/10 to-indigo-600/15 text-indigo-700 dark:text-indigo-400 hover:from-blue-600/20 hover:to-indigo-600/25 border border-indigo-300/40 transition-all cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
          <span>{isBn ? 'AI ইউনিভার্সাল স্টুডিও খুলুন' : 'Open AI Universal Studio'}</span>
        </button>
      </div>

      {/* Top Input Row */}
      <div className="flex items-start gap-3 sm:gap-4">
        <div className="relative shrink-0">
          <img
            src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
            alt={currentUser.name}
            referrerPolicy="no-referrer"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover ring-2 ring-[var(--pm-border)] shadow-sm"
          />
        </div>
        <div className="flex-1 min-w-0">
          <textarea
            ref={composerInputRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={
              citizenCategory === 'homemade' ? (isBn ? 'হোমমেড খাবার বা হস্তশিল্পের বিবরণ, উপাদান ও দাম লিখুন...' : 'Describe your homemade food or craft...') :
              citizenCategory === 'bid' ? (isBn ? 'নিলামে তুলতে চান? শুরুর বিড মূল্য, বিবরণ ও সময়সীমা লিখুন...' : 'Describe item for auction and starting bid...') :
              citizenCategory === 'property_rent' ? (isBn ? 'ফ্ল্যাট ভাড়া বা প্রোপার্টি বিবরণ, ভাড়া ও অবস্থান লিখুন...' : 'Rental flat details, rent and location...') :
              citizenCategory === 'used_goods' ? (isBn ? 'ব্যবহৃত পণ্যের অবস্থা, কতদিন ব্যবহার করেছেন এবং কাঙ্ক্ষিত মূল্য...' : 'Used item condition, usage period and price...') :
              postType === 'demand' ? (isBn ? 'আপনি কী খুঁজছেন? (পরিমাণ, বাজেট, অবস্থান...)' : 'What are you looking for? (Quantity, Budget, Location...)') :
              postType === 'sale' ? (isBn ? 'আপনি কী বিক্রি করতে চান? (দাম, অবস্থা, বিবরণ...)' : 'What are you selling? (Price, Condition, Specs...)') :
              postType === 'story' ? (isBn ? '২৪ ঘণ্টার স্টোরি আপডেট বা লাইভ অফার লিখুন...' : 'Share a 24h story update or live drop...') :
              postType === 'offer_promo' ? (isBn ? 'বিশেষ ডিসকাউন্ট বা প্রমো অফারের বিবরণ লিখুন...' : 'Share a special offer or promo announcement...') :
              isBn ? `আপনার মনে কী আছে, ${currentUser.name.split(' ')[0]}?` : `What's on your mind, ${currentUser.name.split(' ')[0]}?`
            }
            rows={2}
            className="w-full bg-[var(--pm-surface)] rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 text-sm sm:text-[15px] font-medium text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] border border-[var(--pm-border)] resize-none focus:border-[var(--pm-accent)] focus:ring-2 focus:ring-[var(--pm-accent)]/15 focus:bg-[var(--pm-input)] transition-all outline-none"
          />

          {/* Citizen Category Selector */}
          <div className="mt-3">
            <span className="mb-1.5 block text-xs font-semibold text-[var(--pm-muted)]">
              {isBn ? 'ক্যাটাগরি:' : 'Category:'}
            </span>
            <div
              role="group"
              aria-label={isBn ? 'পোস্টের ক্যাটাগরি' : 'Post category'}
              className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 no-scrollbar"
            >
              {[
                { id: 'general', labelBn: 'সাধারণ পোস্ট', labelEn: 'General', icon: Sparkles },
                { id: 'homemade', labelBn: 'হোমমেড খাবার/পণ্য', labelEn: 'Homemade Food', icon: Utensils },
                { id: 'bid', labelBn: 'পাবলিক নিলাম/বিড', labelEn: 'Public Bid', icon: Gavel },
                { id: 'property_rent', labelBn: 'ফ্ল্যাট ভাড়া/জমি', labelEn: 'Flat Rent/Property', icon: Home },
                { id: 'used_goods', labelBn: 'সেকেন্ড হ্যান্ড পণ্য', labelEn: 'Used Goods', icon: Package },
              ].map((cat) => {
                const Icon = cat.icon;
                const isSelected = citizenCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setCitizenCategory(cat.id as CitizenPostCategory)}
                    className={`flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--pm-accent)] bg-[var(--pm-accent)] text-[var(--pm-accent-fg)]'
                        : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{isBn ? cat.labelBn : cat.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {requiresCitizenVerification && !isCitizenVerified && (
            <div className="mt-2 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-[11px] font-semibold flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                {isBn
                  ? 'নাগরিক ক্লাসিফায়েড পোস্ট করতে অনুগ্রহ করে প্রোফাইল ভেরিফিকেশন সম্পন্ন করুন।'
                  : 'Complete Personal Citizen Verification to publish classified listings.'}
              </span>
              {onOpenVerificationModal && (
                <button
                  type="button"
                  onClick={onOpenVerificationModal}
                  className="min-h-8 px-3 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  {isBn ? 'ভেরিফাই' : 'Verify'}
                </button>
              )}
            </div>
          )}

          {/* Real-time AI Safety Check Alert */}
          {aiRiskAssessment === 'high_risk_flagged' && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
              <span>
                {isBn
                  ? 'AI সেফটি সতর্কতা: পোস্টটি নীতিমালা রিভিউয়ের জন্য (Pending Human Review) চিহ্নিত হতে পারে।'
                  : 'AI Safety Alert: Post contains restricted keywords and may be held for human review.'}
              </span>
            </div>
          )}

          {mediaError && (
            <p role="alert" className="mt-2 text-xs font-semibold text-[var(--pm-danger)]">
              {mediaError}
            </p>
          )}
        </div>
      </div>

      {/* Media & Tagged Previews */}
      {(selectedProduct || mediaPreview) && (
        <div className="mt-4 flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {selectedProduct && (
            <div className="relative shrink-0 w-48 p-2.5 rounded-[1.25rem] bg-[var(--pm-accent-soft)] border border-[var(--pm-accent-border)] flex items-center gap-3 group">
              <img
                src={safeMediaSrc(selectedProduct.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                alt={selectedProduct.title}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                }}
                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[var(--pm-card)]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-black text-[var(--pm-text)] truncate">{selectedProduct.title}</p>
                <p className="text-[10px] font-mono font-bold text-[var(--pm-accent)]">৳{selectedProduct.price.toLocaleString()}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label={isBn ? 'ট্যাগ করা পণ্য সরান' : 'Remove tagged product'}
                className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-muted)] hover:text-[var(--pm-danger)] flex items-center justify-center shadow-md transition-colors cursor-pointer pm-touch"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {mediaPreview?.trim() && (
            <div className="relative shrink-0 w-36 aspect-square rounded-[1.25rem] overflow-hidden bg-black/90 group">
              {mediaKind === 'video' || isVideoPreviewUrl(mediaPreview.trim()) ? (
                <video
                  src={mediaPreview.trim()}
                  muted
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={mediaPreview.trim()}
                  alt={isBn ? 'পোস্টের ছবি প্রিভিউ' : 'Post media preview'}
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  setMediaPreview(null);
                  setMediaKind(null);
                }}
                aria-label={isBn ? 'মিডিয়া প্রিভিউ সরান' : 'Remove media preview'}
                className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/65 backdrop-blur-md text-white flex items-center justify-center hover:bg-red-500 transition-colors cursor-pointer pm-touch"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Product / Service Tagging Picker */}
      {pickerMode !== 'none' && (
        <div className="mt-4 p-4 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] animate-scale-in">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[var(--pm-muted)] flex items-center gap-2">
              {pickerMode === 'service' ? (
                <Wrench className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
              ) : (
                <ShoppingBag className="w-3.5 h-3.5 text-[var(--pm-accent)]" />
              )}
              {pickerMode === 'service'
                ? isBn ? 'সার্ভিস ট্যাগ করুন' : 'Tag a Service'
                : isBn ? 'পণ্য ট্যাগ করুন' : 'Tag a Product'}
            </span>
            <button
              type="button"
              onClick={() => {
                setPickerMode('none');
                setPickerSearch('');
              }}
              className="min-h-8 px-2 text-xs font-bold text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
          </div>

          <div className="mb-2.5">
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder={
                pickerMode === 'service'
                  ? isBn ? 'সার্ভিস খুঁজুন...' : 'Search services...'
                  : isBn ? 'পণ্য খুঁজুন...' : 'Search products...'
              }
              className="w-full h-8 px-3 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] outline-none focus:border-[var(--pm-accent)]"
            />
          </div>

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
                  className="flex items-center gap-3 p-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] hover:border-[var(--pm-accent)] hover:shadow-sm transition-all text-left cursor-pointer"
                >
                  <img
                    src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      event.currentTarget.src = DEFAULT_PRODUCT_IMAGE_URL;
                    }}
                    className="w-10 h-10 rounded-lg object-cover shrink-0"
                  />
                  <div className="truncate">
                    <p className="text-xs font-bold text-[var(--pm-text)] truncate">{item.title}</p>
                    <p className="text-[10px] font-mono text-[var(--pm-accent)] font-bold">৳{item.price.toLocaleString()}</p>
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

      {/* Quick Media & Commerce Action Strip */}
      <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-[var(--pm-border)] pt-3">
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

        <button
          type="button"
          onClick={() =>
            mediaPreview && mediaKind === 'image'
              ? (setMediaPreview(null), setMediaKind(null))
              : fileInputRef.current?.click()
          }
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer pm-touch ${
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
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer pm-touch ${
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
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer pm-touch ${
            pickerMode === 'product' || (selectedProduct && selectedProduct.type !== 'service')
              ? 'border-[var(--pm-accent)] bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
              : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:border-[#315CFF]'
          }`}
        >
          <Tag className="h-3.5 w-3.5 text-[#315CFF]" />
          <span>{isBn ? 'পণ্য' : 'Product'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPickerMode((prev) => (prev === 'service' ? 'none' : 'service'))}
          aria-pressed={pickerMode === 'service'}
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer pm-touch ${
            pickerMode === 'service' || selectedProduct?.type === 'service'
              ? 'border-[var(--pm-accent)] bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
              : 'border-[var(--pm-border)] bg-[var(--pm-surface)] text-[var(--pm-text)] hover:border-[#315CFF]'
          }`}
        >
          <Wrench className="h-3.5 w-3.5 text-violet-500" />
          <span>{isBn ? 'সার্ভিস' : 'Service'}</span>
        </button>
      </div>

      {/* Footer Actions: Post Types + Submit */}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label={isBn ? 'পোস্টের ধরন' : 'Post type'}
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] p-1"
        >
          {(['regular', 'demand', 'sale', 'story', 'offer_promo'] as PostType[]).map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={postType === type}
              onClick={() => setPostType(type)}
              className={`min-h-9 shrink-0 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer pm-touch ${
                postType === type 
                  ? (type === 'demand'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : type === 'sale'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white shadow-sm')
                  : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
              }`}
            >
              {type === 'regular'
                ? isBn ? 'পোস্ট' : 'Post'
                : type === 'demand'
                ? isBn ? 'চাই' : 'Buy'
                : type === 'sale'
                ? isBn ? 'বিক্রি' : 'Sell'
                : type === 'story'
                ? isBn ? 'স্টোরি' : 'Story'
                : isBn ? 'অফার' : 'Offer'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!content.trim() && !selectedProduct && !mediaPreview}
          className="flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] px-5 text-sm font-bold text-white shadow-[0_6px_18px_rgba(49,92,255,0.28)] transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 active-scale sm:w-auto sm:px-6 pm-touch"
        >
          <span>{isBn ? 'শেয়ার করুন' : 'Share post'}</span>
          <Send className="h-4 w-4" />
        </button>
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
          setContent('');
          if (onUniversalContentCreated) {
            onUniversalContentCreated(created);
          } else {
            const anyItem = created as { body?: string; title?: string; mediaUrls?: string[]; contentType?: string };
            const postText = anyItem.body || anyItem.title || 'Universal Publication';
            const media = anyItem.mediaUrls?.[0];
            onCreatePost(postText, undefined, media, postType, citizenCategory);
          }
        }}
      />
    </div>
  );
};

