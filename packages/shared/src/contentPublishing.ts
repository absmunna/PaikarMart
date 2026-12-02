// Shared Contracts, Dynamic Content-Type Registry, Lifecycle State Machine & YouTube Validation
// Single Source of Truth across apps/backend and apps/frontend.

export type ContentCategory = 'social' | 'commerce' | 'services' | 'demand' | 'media' | 'other';
export type UniversalContentType = ContentTypeId;

export type ContentTypeId =
  // Social
  | 'text_post'
  | 'photo_post'
  | 'photo_album'
  | 'temporary_photo'
  | 'video_post'
  | 'reels_short_video'
  | 'poll'
  | 'personal_update'
  | 'announcement'
  // Commerce
  | 'product_listing'
  | 'product_collection'
  | 'shop_update'
  | 'special_offer'
  | 'discount_campaign'
  | 'wholesale_offer'
  | 'product_review'
  | 'availability_update'
  // Services
  | 'service_listing'
  | 'local_service'
  | 'booking_service'
  | 'service_request'
  | 'service_availability'
  | 'service_promotion'
  // Demand & Requirements
  | 'product_demand'
  | 'service_demand'
  | 'looking_for'
  | 'wholesale_requirement'
  | 'rental_requirement'
  | 'job_requirement'
  | 'community_request'
  | 'recommendation_request'
  // Publishing & Media
  | 'blog_article'
  | 'news_article'
  | 'educational_article'
  | 'youtube_review'
  | 'youtube_video'
  | 'video_review'
  | 'tutorial'
  | 'document_file'
  // Other / Extensible
  | 'job_post'
  | 'event'
  | 'public_announcement'
  | 'community_poll'
  | 'demand_bulk'
  | 'offer_promo'
  | 'story_moment'
  | 'product_wholesale';

export type ContentLifecycleStatus =
  | 'draft'
  | 'scheduled'
  | 'published'
  | 'active'
  | 'upcoming'
  | 'open'
  | 'responses_received'
  | 'under_negotiation'
  | 'partially_fulfilled'
  | 'fulfilled'
  | 'completed'
  | 'expired'
  | 'paused'
  | 'cancelled'
  | 'archived'
  | 'deleted';

export type DistributionSurface =
  | 'social_feed'
  | 'profile_timeline'
  | 'marketplace'
  | 'services_hub'
  | 'demand_board'
  | 'offers_hub'
  | 'creator_hub'
  | 'explore_feed';

export type VisibilityScope = 'public' | 'followers' | 'private' | 'business_only' | 'unlisted';

export type ExternalPlatform = 'youtube' | 'external_link';

export type ContentModerationStatus = 'approved' | 'pending_review' | 'flagged' | 'rejected';

export type ContentPermissionKey =
  | 'content.create'
  | 'content.publish'
  | 'content.schedule'
  | 'content.archive'
  | 'content.delete'
  | 'content.manage.business'
  | 'content.publish.offer'
  | 'content.publish.product'
  | 'content.publish.service'
  | 'content.publish.article'
  | 'content.use_ai'
  | 'content.use_external_ai'
  | 'content.moderate'
  | 'content.manage.jobs';

export type AiComposerAction =
  | 'generate_draft'
  | 'improve_clarity'
  | 'improve_persuasion'
  | 'translate_bn'
  | 'translate_en'
  | 'generate_title'
  | 'suggest_tags'
  | 'suggest_category'
  | 'summarize'
  | 'generate_offer_cta'
  | 'extract_demand_requirements'
  | 'analyze_completeness';

export interface ContentTypeFieldHint {
  key: string;
  labelEn: string;
  labelBn: string;
  required?: boolean;
  kind: 'text' | 'textarea' | 'number' | 'select' | 'datetime' | 'url' | 'tags' | 'boolean';
  placeholderEn?: string;
  placeholderBn?: string;
  options?: Array<{ value: string; labelEn: string; labelBn: string }>;
}

export interface ContentTypeDefinition {
  id: ContentTypeId;
  category: ContentCategory;
  labelEn: string;
  labelBn: string;
  descriptionEn: string;
  descriptionBn: string;
  iconName: string;
  accentColor: string;
  defaultPublishStatus: ContentLifecycleStatus;
  defaultDurationHours: number | null;
  allowScheduling: boolean;
  allowExpiry: boolean;
  supportsMediaUpload: boolean;
  supportsMultipleMedia: boolean;
  supportsVideo: boolean;
  supportsYoutubeUrl: boolean;
  supportsProductTag: boolean;
  requiresBusinessContext: boolean;
  requiredPermissions: ContentPermissionKey[];
  eligibleSurfaces: DistributionSurface[];
  legacyPostType: 'regular' | 'demand' | 'sale' | 'story' | 'offer_promo';
  aiCapabilities: AiComposerAction[];
  structuredFields: ContentTypeFieldHint[];
  featuredInQuickStrip?: boolean;
}

const REGISTRY_ITEMS: ContentTypeDefinition[] = [
  // ================= SOCIAL =================
  {
    id: 'text_post',
    category: 'social',
    labelEn: 'Post',
    labelBn: 'সাধারণ পোস্ট',
    descriptionEn: 'Share thoughts, questions, or quick updates.',
    descriptionBn: 'মতামত, প্রশ্ন বা দ্রুত আপডেট শেয়ার করুন।',
    iconName: 'FileText',
    accentColor: '#315CFF',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'improve_clarity', 'translate_bn', 'translate_en', 'suggest_tags', 'analyze_completeness'],
    structuredFields: [],
    featuredInQuickStrip: true,
  },
  {
    id: 'photo_post',
    category: 'social',
    labelEn: 'Photo',
    labelBn: 'ছবি পোস্ট',
    descriptionEn: 'Share a single high-resolution photo.',
    descriptionBn: 'একটি উচ্চমানের ছবি শেয়ার করুন।',
    iconName: 'Image',
    accentColor: '#10B981',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'improve_clarity', 'translate_bn', 'translate_en', 'suggest_tags'],
    structuredFields: [
      { key: 'captionTone', labelEn: 'Caption Note', labelBn: 'ক্যাপশন নোট', kind: 'text', placeholderEn: 'Optional photo location or mood', placeholderBn: 'ঐচ্ছিক ছবির স্থান বা তথ্য' },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'photo_album',
    category: 'social',
    labelEn: 'Photo Album',
    labelBn: 'ফটো অ্যালবাম',
    descriptionEn: 'Upload a multi-photo showcase gallery.',
    descriptionBn: 'একাধিক ছবির অ্যালবাম তৈরি করুন।',
    iconName: 'Images',
    accentColor: '#059669',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'improve_clarity', 'translate_bn', 'translate_en', 'suggest_tags'],
    structuredFields: [
      { key: 'albumTitle', labelEn: 'Album Title', labelBn: 'অ্যালবামের শিরোনাম', kind: 'text', placeholderEn: 'e.g. Eid Collection Showcase', placeholderBn: 'যেমন: ঈদ কালেকশন শোকেস' },
    ],
  },
  {
    id: 'temporary_photo',
    category: 'social',
    labelEn: '24h Story / Temp',
    labelBn: '২৪ ঘণ্টার স্টোরি',
    descriptionEn: 'Auto-expires after 24 hours without affecting regular posts.',
    descriptionBn: '২৪ ঘণ্টা পর স্বয়ংক্রিয়ভাবে মেয়াদোত্তীর্ণ ও আর্কাইভ হবে।',
    iconName: 'Clock',
    accentColor: '#7557F5',
    defaultPublishStatus: 'active',
    defaultDurationHours: 24,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: true,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'story',
    aiCapabilities: ['generate_draft', 'improve_persuasion', 'translate_bn', 'translate_en'],
    structuredFields: [],
    featuredInQuickStrip: true,
  },
  {
    id: 'video_post',
    category: 'social',
    labelEn: 'Video',
    labelBn: 'ভিডিও',
    descriptionEn: 'Upload a video clip for your followers and shoppers.',
    descriptionBn: 'ক্রেতা ও ফলোয়ারদের জন্য ভিডিও আপলোড করুন।',
    iconName: 'Video',
    accentColor: '#E11D48',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: true,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity', 'suggest_tags'],
    structuredFields: [
      { key: 'durationLabel', labelEn: 'Duration / Highlight', labelBn: 'সময়কাল / হাইলাইট', kind: 'text', placeholderEn: 'e.g. 0:45 unboxing clip', placeholderBn: 'যেমন: ৪৫ সেকেন্ডের আনবক্সিং' },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'reels_short_video',
    category: 'social',
    labelEn: 'Short / Reel',
    labelBn: 'শর্টস / রিলস',
    descriptionEn: 'Vertical short-form video highlight.',
    descriptionBn: 'ছোট ও আকর্ষণীয় শর্ট ভিডিও প্রকাশ করুন।',
    iconName: 'Film',
    accentColor: '#F43F5E',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: true,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'suggest_tags'],
    structuredFields: [],
  },
  {
    id: 'poll',
    category: 'social',
    labelEn: 'Poll',
    labelBn: 'জরিপ / পোল',
    descriptionEn: 'Ask the community to vote on quick choices.',
    descriptionBn: 'কমিউনিটির মতামত নিতে পোল তৈরি করুন।',
    iconName: 'BarChart2',
    accentColor: '#0284C7',
    defaultPublishStatus: 'active',
    defaultDurationHours: 72,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'optionA', labelEn: 'Option 1', labelBn: 'অপশন ১', required: true, kind: 'text', placeholderEn: 'First choice', placeholderBn: 'প্রথম অপশন' },
      { key: 'optionB', labelEn: 'Option 2', labelBn: 'অপশন ২', required: true, kind: 'text', placeholderEn: 'Second choice', placeholderBn: 'দ্বিতীয় অপশন' },
      { key: 'optionC', labelEn: 'Option 3 (Optional)', labelBn: 'অপশন ৩ (ঐচ্ছিক)', kind: 'text', placeholderEn: 'Third choice', placeholderBn: 'তৃতীয় অপশন' },
    ],
  },
  {
    id: 'personal_update',
    category: 'social',
    labelEn: 'Personal Update',
    labelBn: 'ব্যক্তিগত আপডেট',
    descriptionEn: 'Milestone, status, or community check-in.',
    descriptionBn: 'ব্যক্তিগত অর্জন বা স্ট্যাটাস আপডেট দিন।',
    iconName: 'Sparkles',
    accentColor: '#6366F1',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [],
  },
  {
    id: 'announcement',
    category: 'social',
    labelEn: 'Announcement',
    labelBn: 'ঘোষণা',
    descriptionEn: 'Important notice for customers or followers.',
    descriptionBn: 'ক্রেতা বা অনুসারীদের জন্য জরুরি ঘোষণা।',
    iconName: 'Megaphone',
    accentColor: '#2563EB',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [],
  },

  // ================= COMMERCE =================
  {
    id: 'product_listing',
    category: 'commerce',
    labelEn: 'Product',
    labelBn: 'পণ্য বিক্রি',
    descriptionEn: 'List a retail, homemade, or wholesale product with price and details.',
    descriptionBn: 'দাম, ক্যাটাগরি ও বিবরণসহ নতুন বা ব্যবহৃত পণ্য বিক্রি করুন।',
    iconName: 'ShoppingBag',
    accentColor: '#10B981',
    defaultPublishStatus: 'active',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: true,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.product'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace'],
    legacyPostType: 'sale',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_persuasion', 'suggest_category', 'suggest_tags', 'analyze_completeness'],
    structuredFields: [
      { key: 'priceBdt', labelEn: 'Price (BDT)', labelBn: 'মূল্য (৳)', required: true, kind: 'number', placeholderEn: 'e.g. 1450', placeholderBn: 'যেমন: ১৪৫০' },
      {
        key: 'condition',
        labelEn: 'Condition',
        labelBn: 'পণ্যের অবস্থা',
        required: true,
        kind: 'select',
        options: [
          { value: 'new', labelEn: 'Brand New', labelBn: 'সম্পূর্ণ নতুন' },
          { value: 'homemade', labelEn: 'Homemade / Craft', labelBn: 'হোমমেড / হস্তশিল্প' },
          { value: 'used_like_new', labelEn: 'Used - Like New', labelBn: 'ব্যবহৃত - নতুনের মতো' },
          { value: 'used_good', labelEn: 'Used - Good', labelBn: 'ব্যবহৃত - ভালো অবস্থা' },
        ],
      },
      { key: 'category', labelEn: 'Category', labelBn: 'ক্যাটাগরি', required: true, kind: 'text', placeholderEn: 'e.g. Electronics, Fashion, Grocery', placeholderBn: 'যেমন: ইলেকট্রনিক্স, ফ্যাশন, গ্রোসারি' },
      { key: 'stockQty', labelEn: 'Available Quantity', labelBn: 'মজুদ পরিমাণ', kind: 'number', placeholderEn: '1', placeholderBn: '১' },
      { key: 'deliveryArea', labelEn: 'Delivery Area', labelBn: 'ডেলিভারি এলাকা', kind: 'text', placeholderEn: 'e.g. Dhaka City / Nationwide', placeholderBn: 'যেমন: ঢাকা সিটি / সারা দেশ' },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'special_offer',
    category: 'commerce',
    labelEn: 'Special Offer',
    labelBn: 'বিশেষ অফার',
    descriptionEn: 'Time-bound discount or campaign with server-checked start & expiry.',
    descriptionBn: 'নির্দিষ্ট সময়সীমাসহ ডিসকাউন্ট বা প্রমোশনাল অফার প্রকাশ করুন।',
    iconName: 'Tag',
    accentColor: '#8B5CF6',
    defaultPublishStatus: 'active',
    defaultDurationHours: 72,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.offer'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace', 'offers_hub'],
    legacyPostType: 'offer_promo',
    aiCapabilities: ['generate_title', 'generate_offer_cta', 'improve_persuasion', 'translate_bn', 'translate_en', 'analyze_completeness'],
    structuredFields: [
      {
        key: 'discountType',
        labelEn: 'Discount Type',
        labelBn: 'ছাড়ের ধরন',
        required: true,
        kind: 'select',
        options: [
          { value: 'percent', labelEn: 'Percentage (%)', labelBn: 'শতাংশ (%)' },
          { value: 'flat', labelEn: 'Flat Amount (BDT)', labelBn: 'নির্দিষ্ট টাকা (৳)' },
          { value: 'free_shipping', labelEn: 'Free Delivery', labelBn: 'ফ্রি ডেলিভারি' },
          { value: 'bundle', labelEn: 'Bundle Deal', labelBn: 'বান্ডেল অফার' },
        ],
      },
      { key: 'discountValue', labelEn: 'Discount Value', labelBn: 'ছাড়ের পরিমাণ', required: true, kind: 'number', placeholderEn: 'e.g. 15', placeholderBn: 'যেমন: ১৫' },
      { key: 'promoCode', labelEn: 'Promo Code (Optional)', labelBn: 'প্রমো কোড (ঐচ্ছিক)', kind: 'text', placeholderEn: 'e.g. EID15', placeholderBn: 'যেমন: EID15' },
      { key: 'minSpendBdt', labelEn: 'Minimum Spend (BDT)', labelBn: 'সর্বনিম্ন অর্ডার (৳)', kind: 'number', placeholderEn: '500', placeholderBn: '৫০০' },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'discount_campaign',
    category: 'commerce',
    labelEn: 'Discount Campaign',
    labelBn: 'ডিসকাউন্ট ক্যাম্পেইন',
    descriptionEn: 'Store-wide promotional window with automatic expiry.',
    descriptionBn: 'দোকানজুড়ে মেগা ছাড়ের ক্যাম্পেইন।',
    iconName: 'Percent',
    accentColor: '#7C3AED',
    defaultPublishStatus: 'active',
    defaultDurationHours: 168,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: true,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.offer'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace', 'offers_hub'],
    legacyPostType: 'offer_promo',
    aiCapabilities: ['generate_title', 'generate_offer_cta', 'improve_persuasion', 'translate_bn', 'translate_en'],
    structuredFields: [
      {
        key: 'discountType',
        labelEn: 'Campaign Type',
        labelBn: 'ক্যাম্পেইনের ধরন',
        required: true,
        kind: 'select',
        options: [
          { value: 'percent', labelEn: 'Percentage (%)', labelBn: 'শতাংশ (%)' },
          { value: 'flat', labelEn: 'Flat Amount (BDT)', labelBn: 'নির্দিষ্ট টাকা (৳)' },
          { value: 'bundle', labelEn: 'Bundle Deal', labelBn: 'বান্ডেল অফার' },
        ],
      },
      { key: 'discountValue', labelEn: 'Max Savings / %', labelBn: 'সর্বোচ্চ ছাড় / %', required: true, kind: 'number', placeholderEn: '20', placeholderBn: '২০' },
      { key: 'promoCode', labelEn: 'Campaign Code', labelBn: 'ক্যাম্পেইন কোড', kind: 'text', placeholderEn: 'MEGA20', placeholderBn: 'MEGA20' },
    ],
  },
  {
    id: 'wholesale_offer',
    category: 'commerce',
    labelEn: 'Wholesale Lot',
    labelBn: 'পাইকারি অফার',
    descriptionEn: 'Bulk B2B lot pricing with MOQ tiers.',
    descriptionBn: 'সর্বনিম্ন অর্ডার পরিমাণসহ পাইকারি বিটুবি অফার।',
    iconName: 'Boxes',
    accentColor: '#0EA5E9',
    defaultPublishStatus: 'active',
    defaultDurationHours: 168,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.offer'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace', 'offers_hub'],
    legacyPostType: 'offer_promo',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_persuasion', 'suggest_category'],
    structuredFields: [
      { key: 'priceBdt', labelEn: 'Unit Price (BDT)', labelBn: 'প্রতি ইউনিট দাম (৳)', required: true, kind: 'number', placeholderEn: '320', placeholderBn: '৩২০' },
      { key: 'moq', labelEn: 'Minimum Order Qty (MOQ)', labelBn: 'সর্বনিম্ন অর্ডার (MOQ)', required: true, kind: 'number', placeholderEn: '50', placeholderBn: '৫০' },
      { key: 'category', labelEn: 'Wholesale Category', labelBn: 'পাইকারি ক্যাটাগরি', required: true, kind: 'text', placeholderEn: 'Apparel / Grocery / Electronics', placeholderBn: 'পোশাক / গ্রোসারি / ইলেকট্রনিক্স' },
    ],
  },
  {
    id: 'product_collection',
    category: 'commerce',
    labelEn: 'Collection',
    labelBn: 'কালেকশন',
    descriptionEn: 'Curate a themed set of catalog items.',
    descriptionBn: 'একসাথে একাধিক পণ্যের কালেকশন শেয়ার করুন।',
    iconName: 'Layers',
    accentColor: '#0D9488',
    defaultPublishStatus: 'active',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace'],
    legacyPostType: 'sale',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_persuasion', 'suggest_tags'],
    structuredFields: [
      { key: 'collectionTheme', labelEn: 'Collection Theme', labelBn: 'কালেকশনের থিম', required: true, kind: 'text', placeholderEn: 'e.g. Monsoon Essentials', placeholderBn: 'যেমন: বর্ষা প্রয়োজনীয় সামগ্রী' },
    ],
  },
  {
    id: 'shop_update',
    category: 'commerce',
    labelEn: 'Shop Update',
    labelBn: 'দোকানের আপডেট',
    descriptionEn: 'Restock notice, new arrivals, or store hours.',
    descriptionBn: 'নতুন স্টক, সময়সূচি বা দোকানের খবর জানান।',
    iconName: 'Store',
    accentColor: '#2563EB',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [],
  },
  {
    id: 'product_review',
    category: 'commerce',
    labelEn: 'Product Review',
    labelBn: 'পণ্য রিভিউ',
    descriptionEn: 'Honest customer review linked to a catalog product.',
    descriptionBn: 'পণ্যের বাস্তব অভিজ্ঞতা ও রিভিউ শেয়ার করুন।',
    iconName: 'Star',
    accentColor: '#F59E0B',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: false,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: true,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace'],
    legacyPostType: 'regular',
    aiCapabilities: ['improve_clarity', 'summarize', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'rating', labelEn: 'Rating (1-5)', labelBn: 'রেটিং (১-৫)', required: true, kind: 'number', placeholderEn: '5', placeholderBn: '৫' },
    ],
  },
  {
    id: 'availability_update',
    category: 'commerce',
    labelEn: 'Availability Update',
    labelBn: 'স্টক আপডেট',
    descriptionEn: 'Quick back-in-stock or limited-batch update.',
    descriptionBn: 'স্টক ফিরে আসা বা সীমিত লটের খবর।',
    iconName: 'CheckCircle2',
    accentColor: '#16A34A',
    defaultPublishStatus: 'active',
    defaultDurationHours: 48,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace'],
    legacyPostType: 'sale',
    aiCapabilities: ['generate_draft', 'improve_clarity'],
    structuredFields: [
      { key: 'stockQty', labelEn: 'Available Units', labelBn: 'মজুদ সংখ্যা', kind: 'number', placeholderEn: '25', placeholderBn: '২৫' },
    ],
  },

  // ================= SERVICES =================
  {
    id: 'service_listing',
    category: 'services',
    labelEn: 'Service',
    labelBn: 'সার্ভিস',
    descriptionEn: 'Offer professional, technical, or local services.',
    descriptionBn: 'পেশাদার বা লোকাল সার্ভিস অফার করুন।',
    iconName: 'Wrench',
    accentColor: '#7557F5',
    defaultPublishStatus: 'active',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.service'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'services_hub'],
    legacyPostType: 'sale',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_persuasion', 'suggest_category', 'analyze_completeness'],
    structuredFields: [
      { key: 'baseRateBdt', labelEn: 'Starting Rate (BDT)', labelBn: 'শুরুর ফি (৳)', required: true, kind: 'number', placeholderEn: '800', placeholderBn: '৮০০' },
      { key: 'serviceArea', labelEn: 'Service Coverage Area', labelBn: 'সার্ভিস এলাকা', required: true, kind: 'text', placeholderEn: 'e.g. Dhanmondi, Mirpur, Gulshan', placeholderBn: 'যেমন: ধানমন্ডি, মিরপুর, গুলশান' },
      { key: 'pricingModel', labelEn: 'Pricing Basis', labelBn: 'মূল্য নির্ধারণ', kind: 'select', options: [
        { value: 'fixed', labelEn: 'Fixed Package', labelBn: 'নির্ধারিত প্যাকেজ' },
        { value: 'hourly', labelEn: 'Hourly Rate', labelBn: 'ঘণ্টা প্রতি' },
        { value: 'quote', labelEn: 'Custom Quote', labelBn: 'আলোচনা সাপেক্ষে' },
      ] },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'local_service',
    category: 'services',
    labelEn: 'Local Service',
    labelBn: 'লোকাল সার্ভিস',
    descriptionEn: 'Neighborhood repair, home care, or delivery help.',
    descriptionBn: 'আশেপাশের মেরামত, হোম কেয়ার বা দ্রুত সেবা।',
    iconName: 'MapPin',
    accentColor: '#8B5CF6',
    defaultPublishStatus: 'active',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.service'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'services_hub'],
    legacyPostType: 'sale',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity', 'suggest_category'],
    structuredFields: [
      { key: 'baseRateBdt', labelEn: 'Service Fee (BDT)', labelBn: 'সার্ভিস ফি (৳)', required: true, kind: 'number', placeholderEn: '500', placeholderBn: '৫০০' },
      { key: 'serviceArea', labelEn: 'Upazila / Thana', labelBn: 'থানা / উপজেলা', required: true, kind: 'text', placeholderEn: 'e.g. Uttara Sector 10', placeholderBn: 'যেমন: উত্তরা সেক্টর ১০' },
    ],
  },
  {
    id: 'booking_service',
    category: 'services',
    labelEn: 'Bookable Service',
    labelBn: 'বুকিং সার্ভিস',
    descriptionEn: 'Appointment-based service with available slot details.',
    descriptionBn: 'নির্দিষ্ট সময়সূচিসহ বুকিংযোগ্য সার্ভিস।',
    iconName: 'CalendarCheck',
    accentColor: '#6D28D9',
    defaultPublishStatus: 'active',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.service'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'services_hub'],
    legacyPostType: 'sale',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_persuasion'],
    structuredFields: [
      { key: 'baseRateBdt', labelEn: 'Booking Fee (BDT)', labelBn: 'বুকিং ফি (৳)', required: true, kind: 'number', placeholderEn: '1200', placeholderBn: '১২০০' },
      { key: 'availabilityWindow', labelEn: 'Slot Schedule', labelBn: 'সময়সূচি', required: true, kind: 'text', placeholderEn: 'e.g. 10 AM - 7 PM Daily', placeholderBn: 'যেমন: সকাল ১০টা - সন্ধ্যা ৭টা' },
    ],
  },
  {
    id: 'service_request',
    category: 'services',
    labelEn: 'Service Request',
    labelBn: 'সার্ভিস রিকোয়েস্ট',
    descriptionEn: 'Need a service provider or urgent repair help.',
    descriptionBn: 'সার্ভিস প্রোভাইডার বা জরুরি মেরামত প্রয়োজন।',
    iconName: 'HelpCircle',
    accentColor: '#F97316',
    defaultPublishStatus: 'open',
    defaultDurationHours: 48,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'services_hub', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['extract_demand_requirements', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'budgetBdt', labelEn: 'Estimated Budget (BDT)', labelBn: 'আনুমানিক বাজেট (৳)', kind: 'number', placeholderEn: '1500', placeholderBn: '১৫০০' },
      { key: 'serviceArea', labelEn: 'Location / Area', labelBn: 'এলাকা', required: true, kind: 'text', placeholderEn: 'Dhaka', placeholderBn: 'ঢাকা' },
    ],
  },
  {
    id: 'service_availability',
    category: 'services',
    labelEn: 'Service Availability',
    labelBn: 'সার্ভিস অ্যাভেইলেবিলিটি',
    descriptionEn: 'Announce open schedule slots today or this week.',
    descriptionBn: 'আজ বা এই সপ্তাহের খালি স্লট জানান।',
    iconName: 'Calendar',
    accentColor: '#7C3AED',
    defaultPublishStatus: 'active',
    defaultDurationHours: 24,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'services_hub'],
    legacyPostType: 'story',
    aiCapabilities: ['generate_draft', 'improve_clarity'],
    structuredFields: [
      { key: 'availabilityWindow', labelEn: 'Available Window', labelBn: 'উপলব্ধ সময়', required: true, kind: 'text', placeholderEn: 'Today 2 PM - 6 PM', placeholderBn: 'আজ দুপুর ২টা - সন্ধ্যা ৬টা' },
    ],
  },
  {
    id: 'service_promotion',
    category: 'services',
    labelEn: 'Service Promo',
    labelBn: 'সার্ভিস প্রমো',
    descriptionEn: 'Special discounted service rate for a limited period.',
    descriptionBn: 'সীমিত সময়ের জন্য ছাড়যুক্ত সার্ভিস প্যাক।',
    iconName: 'Sparkles',
    accentColor: '#9333EA',
    defaultPublishStatus: 'active',
    defaultDurationHours: 72,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.offer'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'services_hub', 'offers_hub'],
    legacyPostType: 'offer_promo',
    aiCapabilities: ['generate_title', 'generate_offer_cta', 'improve_persuasion'],
    structuredFields: [
      { key: 'discountValue', labelEn: 'Discount (%)', labelBn: 'ছাড় (%)', required: true, kind: 'number', placeholderEn: '15', placeholderBn: '১৫' },
      { key: 'serviceArea', labelEn: 'Service Area', labelBn: 'সার্ভিস এলাকা', kind: 'text', placeholderEn: 'Dhaka', placeholderBn: 'ঢাকা' },
    ],
  },

  // ================= DEMAND & REQUIREMENTS =================
  {
    id: 'product_demand',
    category: 'demand',
    labelEn: 'Need / Demand',
    labelBn: 'চাহিদা / খুঁজছি',
    descriptionEn: 'Post what you want to buy, rent, or source; sellers submit quotes until fulfilled.',
    descriptionBn: 'আপনার প্রয়োজনীয় পণ্য বা সেবা পোস্ট করুন; পূর্ণ হলে নিজেই সম্পন্ন চিহ্নিত করুন।',
    iconName: 'ClipboardList',
    accentColor: '#F97316',
    defaultPublishStatus: 'open',
    defaultDurationHours: 48,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['generate_title', 'extract_demand_requirements', 'improve_clarity', 'suggest_category', 'analyze_completeness'],
    structuredFields: [
      { key: 'quantity', labelEn: 'Quantity Needed', labelBn: 'প্রয়োজনীয় পরিমাণ', kind: 'text', placeholderEn: 'e.g. 20 pieces / 1 unit', placeholderBn: 'যেমন: ২০ পিস / ১টি' },
      { key: 'budgetMinBdt', labelEn: 'Min Budget (BDT)', labelBn: 'সর্বনিম্ন বাজেট (৳)', kind: 'number', placeholderEn: '1000', placeholderBn: '১০০০' },
      { key: 'budgetMaxBdt', labelEn: 'Max Budget (BDT)', labelBn: 'সর্বোচ্চ বাজেট (৳)', kind: 'number', placeholderEn: '5000', placeholderBn: '৫০০০' },
      { key: 'locationArea', labelEn: 'Preferred Location', labelBn: 'পছন্দের এলাকা', required: true, kind: 'text', placeholderEn: 'e.g. Mirpur 10, Dhaka', placeholderBn: 'যেমন: মিরপুর ১০, ঢাকা' },
      {
        key: 'urgency',
        labelEn: 'Urgency',
        labelBn: 'জরুরিত্ব',
        kind: 'select',
        options: [
          { value: 'normal', labelEn: 'Standard', labelBn: 'সাধারণ' },
          { value: 'urgent', labelEn: 'Urgent', labelBn: 'জরুরি' },
        ],
      },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'service_demand',
    category: 'demand',
    labelEn: 'Service Demand',
    labelBn: 'সার্ভিস চাহিদা',
    descriptionEn: 'Request quotes from verified technicians or service providers.',
    descriptionBn: 'দক্ষ টেকনিশিয়ান বা সার্ভিস প্রোভাইডারদের থেকে কোটেশন চান।',
    iconName: 'Wrench',
    accentColor: '#EA580C',
    defaultPublishStatus: 'open',
    defaultDurationHours: 48,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board', 'services_hub'],
    legacyPostType: 'demand',
    aiCapabilities: ['generate_title', 'extract_demand_requirements', 'improve_clarity'],
    structuredFields: [
      { key: 'budgetMaxBdt', labelEn: 'Max Budget (BDT)', labelBn: 'সর্বোচ্চ বাজেট (৳)', kind: 'number', placeholderEn: '3000', placeholderBn: '৩০০০' },
      { key: 'locationArea', labelEn: 'Location', labelBn: 'অবস্থান', required: true, kind: 'text', placeholderEn: 'Dhaka', placeholderBn: 'ঢাকা' },
    ],
  },
  {
    id: 'looking_for',
    category: 'demand',
    labelEn: 'Looking For',
    labelBn: 'খুঁজছি',
    descriptionEn: 'Ask suppliers or neighbors where to find an item.',
    descriptionBn: 'কোথায় কোনো পণ্য বা সেবা পাওয়া যাবে জানতে চান।',
    iconName: 'Search',
    accentColor: '#F59E0B',
    defaultPublishStatus: 'open',
    defaultDurationHours: 72,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['extract_demand_requirements', 'improve_clarity', 'suggest_tags'],
    structuredFields: [
      { key: 'locationArea', labelEn: 'Location', labelBn: 'এলাকা', kind: 'text', placeholderEn: 'Dhaka / Anywhere', placeholderBn: 'ঢাকা / যেকোনো স্থান' },
    ],
  },
  {
    id: 'wholesale_requirement',
    category: 'demand',
    labelEn: 'Wholesale RFQ',
    labelBn: 'পাইকারি চাহিদা',
    descriptionEn: 'Post B2B bulk sourcing requirement for verified suppliers.',
    descriptionBn: 'যাচাইকৃত পাইকারি সাপ্লায়ারদের জন্য বিটুবি চাহিদা।',
    iconName: 'Factory',
    accentColor: '#D97706',
    defaultPublishStatus: 'open',
    defaultDurationHours: 168,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['generate_title', 'extract_demand_requirements', 'improve_clarity', 'analyze_completeness'],
    structuredFields: [
      { key: 'quantity', labelEn: 'Target Lot Quantity', labelBn: 'টার্গেট পরিমাণ', required: true, kind: 'text', placeholderEn: 'e.g. 500 cartons', placeholderBn: 'যেমন: ৫০০ কার্টন' },
      { key: 'budgetMaxBdt', labelEn: 'Target Unit Budget (BDT)', labelBn: 'টার্গেট প্রতি পিস দর (৳)', kind: 'number', placeholderEn: '250', placeholderBn: '২৫০' },
      { key: 'locationArea', labelEn: 'Delivery Destination', labelBn: 'ডেলিভারি গন্তব্য', required: true, kind: 'text', placeholderEn: 'Chattogram / Gazipur', placeholderBn: 'চট্টগ্রাম / গাজীপুর' },
    ],
  },
  {
    id: 'rental_requirement',
    category: 'demand',
    labelEn: 'Rental Need',
    labelBn: 'ভাড়ার চাহিদা',
    descriptionEn: 'Looking for a flat, shop, warehouse, or vehicle rent.',
    descriptionBn: 'ফ্ল্যাট, দোকান, গুদাম বা গাড়ি ভাড়ার চাহিদা।',
    iconName: 'Home',
    accentColor: '#EA580C',
    defaultPublishStatus: 'open',
    defaultDurationHours: 168,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['extract_demand_requirements', 'improve_clarity'],
    structuredFields: [
      { key: 'budgetMaxBdt', labelEn: 'Monthly Budget (BDT)', labelBn: 'মাসিক বাজেট (৳)', kind: 'number', placeholderEn: '18000', placeholderBn: '১৮০০০' },
      { key: 'locationArea', labelEn: 'Target Area', labelBn: 'এলাকা', required: true, kind: 'text', placeholderEn: 'Banani / Bashundhara', placeholderBn: 'বনানী / বসুন্ধরা' },
    ],
  },
  {
    id: 'job_requirement',
    category: 'demand',
    labelEn: 'Hiring Need',
    labelBn: 'কর্মী প্রয়োজন',
    descriptionEn: 'Seeking skilled staff or freelancers.',
    descriptionBn: 'দক্ষ কর্মী বা ফ্রিল্যান্সার খুঁজছেন।',
    iconName: 'Briefcase',
    accentColor: '#B45309',
    defaultPublishStatus: 'open',
    defaultDurationHours: 336,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['generate_title', 'extract_demand_requirements', 'improve_clarity'],
    structuredFields: [
      { key: 'locationArea', labelEn: 'Work Location', labelBn: 'কর্মস্থল', required: true, kind: 'text', placeholderEn: 'Dhaka / Remote', placeholderBn: 'ঢাকা / রিমোট' },
    ],
  },
  {
    id: 'community_request',
    category: 'demand',
    labelEn: 'Community Help',
    labelBn: 'কমিউনিটি অনুরোধ',
    descriptionEn: 'Ask neighbors and community members for assistance.',
    descriptionBn: 'কমিউনিটির সদস্যদের সহযোগিতা বা তথ্য চান।',
    iconName: 'Users',
    accentColor: '#D97706',
    defaultPublishStatus: 'open',
    defaultDurationHours: 72,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'locationArea', labelEn: 'Neighborhood', labelBn: 'এলাকা', kind: 'text', placeholderEn: 'Dhaka', placeholderBn: 'ঢাকা' },
    ],
  },
  {
    id: 'recommendation_request',
    category: 'demand',
    labelEn: 'Ask Advice',
    labelBn: 'পরামর্শ চান',
    descriptionEn: 'Request verified product, supplier, or service recommendations.',
    descriptionBn: 'ভালো পণ্য, সাপ্লায়ার বা সার্ভিসের পরামর্শ চান।',
    iconName: 'MessageCircleQuestion',
    accentColor: '#F59E0B',
    defaultPublishStatus: 'open',
    defaultDurationHours: 72,
    allowScheduling: false,
    allowExpiry: true,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [],
  },

  // ================= PUBLISHING & MEDIA =================
  {
    id: 'blog_article',
    category: 'media',
    labelEn: 'Blog / Article',
    labelBn: 'ব্লগ / আর্টিকেল',
    descriptionEn: 'Publish guides, buying tips, or editorial stories.',
    descriptionBn: 'বিস্তারিত গাইড, রিভিউ বা শিক্ষামূলক আর্টিকেল লিখুন।',
    iconName: 'BookOpen',
    accentColor: '#0EA5E9',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.article'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity', 'summarize', 'suggest_tags', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'readingTimeMinutes', labelEn: 'Estimated Read (min)', labelBn: 'পড়ার সময় (মিনিট)', kind: 'number', placeholderEn: '4', placeholderBn: '৪' },
      { key: 'topic', labelEn: 'Article Topic', labelBn: 'বিষয়', kind: 'text', placeholderEn: 'e.g. Wholesale Buying Guide', placeholderBn: 'যেমন: পাইকারি কেনাকাটা গাইড' },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'news_article',
    category: 'media',
    labelEn: 'Market News',
    labelBn: 'বাজার সংবাদ',
    descriptionEn: 'Share verified trade, market, or industry news.',
    descriptionBn: 'বাজার দর বা বাণিজ্যিক আপডেট শেয়ার করুন।',
    iconName: 'Newspaper',
    accentColor: '#0284C7',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.article'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'summarize', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'sourceName', labelEn: 'Source Attribution', labelBn: 'সূত্র / সোর্স', kind: 'text', placeholderEn: 'e.g. Field Market Report', placeholderBn: 'যেমন: বাজার প্রতিবেদন' },
    ],
  },
  {
    id: 'educational_article',
    category: 'media',
    labelEn: 'Guide / How-To',
    labelBn: 'টিউটোরিয়াল গাইড',
    descriptionEn: 'Step-by-step guide or training resource.',
    descriptionBn: 'ধাপে ধাপে ব্যবহারিক নির্দেশিকা প্রকাশ করুন।',
    iconName: 'GraduationCap',
    accentColor: '#0369A1',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: false,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish', 'content.publish.article'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity', 'summarize'],
    structuredFields: [],
  },
  {
    id: 'youtube_review',
    category: 'media',
    labelEn: 'YouTube Review',
    labelBn: 'ইউটিউব রিভিউ',
    descriptionEn: 'Share a YouTube product review link with official preview & embedded player.',
    descriptionBn: 'ইউটিউব রিভিউ ভিডিও লিংক, প্রিভিউ ও অনুমোদিত এমবেড প্লেয়ারসহ শেয়ার করুন।',
    iconName: 'Youtube',
    accentColor: '#DC2626',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed', 'marketplace'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'summarize', 'suggest_tags', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'rating', labelEn: 'Reviewer Score (1-5)', labelBn: 'রিভিউ স্কোর (১-৫)', kind: 'number', placeholderEn: '5', placeholderBn: '৫' },
      { key: 'verdict', labelEn: 'Short Verdict', labelBn: 'সংক্ষিপ্ত মতামত', kind: 'text', placeholderEn: 'Great battery & display value', placeholderBn: 'ব্যাটারি ও ডিসপ্লে দারুণ' },
    ],
    featuredInQuickStrip: true,
  },
  {
    id: 'youtube_video',
    category: 'media',
    labelEn: 'YouTube Link',
    labelBn: 'ইউটিউব ভিডিও',
    descriptionEn: 'Embed any permitted YouTube video or Short without rehosting.',
    descriptionBn: 'যেকোনো ইউটিউব ভিডিও বা শর্টস এমবেড লিংক শেয়ার করুন।',
    iconName: 'PlaySquare',
    accentColor: '#B91C1C',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_draft', 'summarize', 'suggest_tags'],
    structuredFields: [],
  },
  {
    id: 'video_review',
    category: 'media',
    labelEn: 'Video Review',
    labelBn: 'ভিডিও রিভিউ',
    descriptionEn: 'Share a native or YouTube product/service video review.',
    descriptionBn: 'পণ্য বা সেবার ভিডিও রিভিউ শেয়ার করুন।',
    iconName: 'Video',
    accentColor: '#E11D48',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: true,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'marketplace'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'summarize'],
    structuredFields: [],
  },
  {
    id: 'tutorial',
    category: 'media',
    labelEn: 'Tutorial',
    labelBn: 'টিউটোরিয়াল',
    descriptionEn: 'Teach product setup, craft, or business skills.',
    descriptionBn: 'সেটআপ গাইড বা দক্ষতামূলক টিউটোরিয়াল দিন।',
    iconName: 'Compass',
    accentColor: '#2563EB',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: false,
    supportsMediaUpload: true,
    supportsMultipleMedia: true,
    supportsVideo: true,
    supportsYoutubeUrl: true,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'creator_hub', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity', 'summarize'],
    structuredFields: [],
  },
  {
    id: 'document_file',
    category: 'media',
    labelEn: 'Catalog / PDF',
    labelBn: 'ক্যাটালগ / পিডিএফ',
    descriptionEn: 'Share a public PDF brochure, price list, or spec sheet.',
    descriptionBn: 'প্রাইস লিস্ট, ব্রোশিউর বা স্পেক শীট শেয়ার করুন।',
    iconName: 'FileSpreadsheet',
    accentColor: '#4F46E5',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: true,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'marketplace'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'summarize', 'improve_clarity'],
    structuredFields: [],
  },

  // ================= OTHER =================
  {
    id: 'job_post',
    category: 'other',
    labelEn: 'Job Post',
    labelBn: 'চাকরির বিজ্ঞপ্তি',
    descriptionEn: 'Advertise an open position for your business or team.',
    descriptionBn: 'আপনার প্রতিষ্ঠান বা দোকানের জন্য চাকরির বিজ্ঞপ্তি দিন।',
    iconName: 'Briefcase',
    accentColor: '#0F766E',
    defaultPublishStatus: 'open',
    defaultDurationHours: 336,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'demand_board'],
    legacyPostType: 'demand',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_clarity'],
    structuredFields: [
      { key: 'salaryRange', labelEn: 'Salary Range (BDT)', labelBn: 'বেতন সীমা (৳)', kind: 'text', placeholderEn: 'e.g. 18,000 - 25,000', placeholderBn: 'যেমন: ১৮,০০০ - ২৫,০০০' },
      { key: 'locationArea', labelEn: 'Location', labelBn: 'কর্মস্থল', required: true, kind: 'text', placeholderEn: 'Dhaka', placeholderBn: 'ঢাকা' },
    ],
  },
  {
    id: 'event',
    category: 'other',
    labelEn: 'Event',
    labelBn: 'ইভেন্ট / মেলা',
    descriptionEn: 'Promote a trade fair, live sale, or meetup.',
    descriptionBn: 'মেলা, লাইভ সেল বা কমিউনিটি ইভেন্ট ঘোষণা করুন।',
    iconName: 'CalendarDays',
    accentColor: '#7C3AED',
    defaultPublishStatus: 'upcoming',
    defaultDurationHours: 168,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'generate_draft', 'improve_persuasion'],
    structuredFields: [
      { key: 'venue', labelEn: 'Venue / Online Link', labelBn: 'স্থান / অনলাইন লিংক', required: true, kind: 'text', placeholderEn: 'BICC Dhaka / Facebook Live', placeholderBn: 'বিআইসিসি ঢাকা / লাইভ' },
    ],
  },
  {
    id: 'public_announcement',
    category: 'other',
    labelEn: 'Public Notice',
    labelBn: 'পাবলিক নোটিশ',
    descriptionEn: 'Official community or marketplace notice.',
    descriptionBn: 'সকলের জন্য উন্মুক্ত জনগুরুত্বপূর্ণ বিজ্ঞপ্তি।',
    iconName: 'BellRing',
    accentColor: '#1D4ED8',
    defaultPublishStatus: 'published',
    defaultDurationHours: null,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: true,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline', 'explore_feed'],
    legacyPostType: 'regular',
    aiCapabilities: ['generate_title', 'improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [],
  },
  {
    id: 'community_poll',
    category: 'other',
    labelEn: 'Community Vote',
    labelBn: 'কমিউনিটি ভোট',
    descriptionEn: 'Topic poll across community hubs.',
    descriptionBn: 'কমিউনিটি ভিত্তিক মতামত জরিপ।',
    iconName: 'Vote',
    accentColor: '#0284C7',
    defaultPublishStatus: 'active',
    defaultDurationHours: 72,
    allowScheduling: true,
    allowExpiry: true,
    supportsMediaUpload: false,
    supportsMultipleMedia: false,
    supportsVideo: false,
    supportsYoutubeUrl: false,
    supportsProductTag: false,
    requiresBusinessContext: false,
    requiredPermissions: ['content.create', 'content.publish'],
    eligibleSurfaces: ['social_feed', 'profile_timeline'],
    legacyPostType: 'regular',
    aiCapabilities: ['improve_clarity', 'translate_bn', 'translate_en'],
    structuredFields: [
      { key: 'optionA', labelEn: 'Choice A', labelBn: 'পছন্দ ১', required: true, kind: 'text', placeholderEn: 'Yes', placeholderBn: 'হ্যাঁ' },
      { key: 'optionB', labelEn: 'Choice B', labelBn: 'পছন্দ ২', required: true, kind: 'text', placeholderEn: 'No', placeholderBn: 'না' },
    ],
  },
];

const CUSTOM_CONTENT_TYPES = new Map<string, ContentTypeDefinition>();

export function registerContentTypeDefinition(def: ContentTypeDefinition): void {
  CUSTOM_CONTENT_TYPES.set(def.id, def);
}

export function listContentTypeDefinitions(): ContentTypeDefinition[] {
  const baseMap = new Map<string, ContentTypeDefinition>();
  for (const item of REGISTRY_ITEMS) {
    baseMap.set(item.id, item);
  }
  for (const [id, item] of CUSTOM_CONTENT_TYPES.entries()) {
    baseMap.set(id, item);
  }
  return Array.from(baseMap.values());
}

export const CONTENT_TYPE_REGISTRY: Record<string, ContentTypeDefinition> = Object.fromEntries(
  REGISTRY_ITEMS.map((item) => [item.id, item])
);

export const CONTENT_CATEGORY_LABELS: Record<ContentCategory, string> = {
  social: 'Social & Identity',
  commerce: 'Commerce & Products',
  services: 'Services & Booking',
  demand: 'Demand & Sourcing',
  media: 'Media & Reviews',
  other: 'Other & Public',
};

export function getContentTypeDefinition(contentType?: string | null): ContentTypeDefinition | null {
  if (!contentType) return null;
  const key = String(contentType).trim().toLowerCase();
  if (CUSTOM_CONTENT_TYPES.has(key)) {
    return CUSTOM_CONTENT_TYPES.get(key) || null;
  }
  return REGISTRY_ITEMS.find((item) => item.id === key) || null;
}

export function resolveContentTypeFromLegacy(
  postType?: string | null,
  hasMedia?: boolean,
  hasVideo?: boolean
): ContentTypeDefinition {
  const normalized = String(postType || '').trim().toLowerCase();
  if (normalized === 'story') return getContentTypeDefinition('temporary_photo')!;
  if (normalized === 'demand' || normalized === 'demand_post') return getContentTypeDefinition('product_demand')!;
  if (normalized === 'offer_promo') return getContentTypeDefinition('special_offer')!;
  if (normalized === 'sale') return getContentTypeDefinition('product_listing')!;
  if (normalized === 'reel') return getContentTypeDefinition('reels_short_video')!;
  if (hasVideo) return getContentTypeDefinition('video_post')!;
  if (hasMedia) return getContentTypeDefinition('photo_post')!;
  return getContentTypeDefinition('text_post')!;
}

// ================= LIFECYCLE STATE MACHINE =================

export const ACTIVE_VISIBLE_STATUSES = new Set<ContentLifecycleStatus>([
  'published',
  'active',
  'upcoming',
  'open',
  'responses_received',
  'under_negotiation',
  'partially_fulfilled',
]);

export const TERMINAL_OR_HIDDEN_STATUSES = new Set<ContentLifecycleStatus>([
  'draft',
  'scheduled',
  'fulfilled',
  'completed',
  'expired',
  'paused',
  'cancelled',
  'archived',
  'deleted',
]);

export const LIFECYCLE_ALLOWED_TRANSITIONS: Record<ContentLifecycleStatus, ContentLifecycleStatus[]> = {
  draft: ['scheduled', 'published', 'active', 'upcoming', 'open', 'archived', 'deleted'],
  scheduled: ['draft', 'published', 'active', 'upcoming', 'open', 'cancelled', 'deleted'],
  published: ['paused', 'expired', 'archived', 'deleted'],
  active: ['paused', 'expired', 'completed', 'fulfilled', 'archived', 'deleted'],
  upcoming: ['active', 'published', 'paused', 'cancelled', 'expired', 'archived', 'deleted'],
  open: ['responses_received', 'under_negotiation', 'partially_fulfilled', 'fulfilled', 'completed', 'paused', 'expired', 'cancelled', 'archived', 'deleted'],
  responses_received: ['under_negotiation', 'partially_fulfilled', 'fulfilled', 'completed', 'paused', 'expired', 'cancelled', 'archived', 'deleted'],
  under_negotiation: ['partially_fulfilled', 'fulfilled', 'completed', 'open', 'paused', 'expired', 'cancelled', 'archived', 'deleted'],
  partially_fulfilled: ['fulfilled', 'completed', 'open', 'expired', 'cancelled', 'archived', 'deleted'],
  fulfilled: ['archived', 'deleted'],
  completed: ['archived', 'deleted'],
  expired: ['active', 'open', 'archived', 'deleted'],
  paused: ['published', 'active', 'open', 'archived', 'deleted'],
  cancelled: ['archived', 'deleted'],
  archived: ['published', 'active', 'open', 'deleted'],
  deleted: [],
};

export function isValidLifecycleStatus(raw: unknown): raw is ContentLifecycleStatus {
  return typeof raw === 'string' && raw in LIFECYCLE_ALLOWED_TRANSITIONS;
}

export function canTransitionLifecycleStatus(
  fromStatus: ContentLifecycleStatus,
  toStatus: ContentLifecycleStatus
): boolean {
  if (fromStatus === toStatus) return true;
  const allowed = LIFECYCLE_ALLOWED_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

export const isValidLifecycleTransition = canTransitionLifecycleStatus;

export const CONTENT_LIFECYCLE_STATES: ContentLifecycleStatus[] = Object.keys(
  LIFECYCLE_ALLOWED_TRANSITIONS
) as ContentLifecycleStatus[];

export function resolveEligibleSurfacesForContent(
  paramOrType:
    | {
        contentType: string;
        visibility: VisibilityScope;
        lifecycleStatus?: ContentLifecycleStatus;
        moderationStatus?: ContentModerationStatus;
        expiresAt?: string | null;
        nowMs?: number;
      }
    | string,
  visibilityArg?: VisibilityScope | string,
  lifecycleStatusArg?: ContentLifecycleStatus | string
): DistributionSurface[] {
  let contentType = 'text_post';
  let visibility: VisibilityScope = 'public';
  let lifecycleStatus: ContentLifecycleStatus = 'published';
  let moderationStatus: ContentModerationStatus | undefined = 'approved';
  let expiresAt: string | null | undefined = null;
  let now = Date.now();

  if (typeof paramOrType === 'object' && paramOrType !== null) {
    contentType = paramOrType.contentType;
    visibility = paramOrType.visibility;
    lifecycleStatus = paramOrType.lifecycleStatus || 'published';
    moderationStatus = paramOrType.moderationStatus || 'approved';
    expiresAt = paramOrType.expiresAt;
    if (paramOrType.nowMs) now = paramOrType.nowMs;
  } else {
    contentType = String(paramOrType || 'text_post');
    visibility = (visibilityArg as VisibilityScope) || 'public';
    lifecycleStatus = (lifecycleStatusArg as ContentLifecycleStatus) || 'published';
  }

  const def = getContentTypeDefinition(contentType) || getContentTypeDefinition('text_post')!;

  if (moderationStatus && moderationStatus !== 'approved') {
    return [];
  }
  if (!ACTIVE_VISIBLE_STATUSES.has(lifecycleStatus)) {
    return [];
  }
  if (expiresAt) {
    const expMs = Date.parse(expiresAt);
    if (!Number.isNaN(expMs) && expMs <= now) {
      return [];
    }
  }

  if (visibility === 'private') {
    return [];
  }
  if (visibility === 'followers' || visibility === 'business_only') {
    return ['profile_timeline', 'social_feed'];
  }
  if (visibility === 'unlisted') {
    return ['profile_timeline'];
  }
  return [...def.eligibleSurfaces];
}

// ================= STRICT YOUTUBE VALIDATOR (NO SSRF, NO REHOSTING) =================

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export interface ParsedYouTubeUrl {
  valid: boolean;
  videoId?: string;
  canonicalUrl?: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  isShort?: boolean;
  error?: string;
}

export function parseAndValidateYouTubeUrl(rawUrl: unknown): ParsedYouTubeUrl {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, error: 'YouTube URL is required.' };
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length > 500) {
    return { valid: false, error: 'YouTube URL is too long.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP/HTTPS YouTube links are supported.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return { valid: false, error: 'Only official youtube.com or youtu.be URLs are allowed.' };
  }

  let videoId: string | null = null;
  let isShort = false;

  if (host === 'youtu.be') {
    const seg = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (seg) videoId = seg;
  } else {
    const pathname = parsed.pathname;
    if (pathname === '/watch' || pathname === '/watch/') {
      videoId = parsed.searchParams.get('v');
    } else if (pathname.startsWith('/shorts/')) {
      videoId = pathname.replace('/shorts/', '').split('/')[0];
      isShort = true;
    } else if (pathname.startsWith('/embed/')) {
      videoId = pathname.replace('/embed/', '').split('/')[0];
    } else if (pathname.startsWith('/live/')) {
      videoId = pathname.replace('/live/', '').split('/')[0];
    }
  }

  if (!videoId || !YOUTUBE_VIDEO_ID_REGEX.test(videoId)) {
    return { valid: false, error: 'Could not extract a valid 11-character YouTube video ID.' };
  }

  const canonicalUrl = isShort
    ? `https://www.youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    valid: true,
    videoId,
    isShort,
    canonicalUrl,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

// ================= AUTHORITATIVE PAYLOAD VALIDATION =================

export interface UniversalContentPayloadInput {
  contentType: string;
  title?: string;
  summary?: string;
  body?: string;
  structuredPayload?: Record<string, unknown>;
  visibility?: VisibilityScope;
  mode?: 'publish' | 'draft' | 'schedule';
  scheduledAt?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  mediaUrls?: string[];
  externalUrl?: string | null;
  taggedProductId?: string | null;
  businessId?: string | null;
}

export interface ContentValidationResult {
  valid: boolean;
  errors: string[];
  normalizedType: ContentTypeDefinition;
}

export function validateUniversalContentInput(
  input: UniversalContentPayloadInput,
  nowMs: number = Date.now()
): ContentValidationResult {
  const errors: string[] = [];
  const def = getContentTypeDefinition(input.contentType);
  if (!def) {
    return {
      valid: false,
      errors: [`Unsupported content type: ${String(input.contentType || 'unknown')}`],
      normalizedType: getContentTypeDefinition('text_post')!,
    };
  }

  const mode = input.mode || 'publish';
  const body = String(input.body || '').trim();
  const title = String(input.title || '').trim();
  const structured = input.structuredPayload || (input as any).structured || {};
  const hasMedia = Array.isArray(input.mediaUrls) && input.mediaUrls.some((u) => Boolean(String(u || '').trim()));
  const hasTaggedProduct = Boolean(String(input.taggedProductId || '').trim());

  if (mode === 'schedule') {
    if (!def.allowScheduling) {
      errors.push(`${def.labelEn} does not support scheduled publishing.`);
    }
    if (!input.scheduledAt) {
      errors.push('Scheduled publish date/time is required.');
    } else {
      const schedMs = Date.parse(input.scheduledAt);
      if (Number.isNaN(schedMs) || schedMs <= nowMs + 15_000) {
        errors.push('Scheduled publish time must be in the future.');
      }
    }
  }

  if (input.startsAt && input.expiresAt) {
    const startMs = Date.parse(input.startsAt);
    const expMs = Date.parse(input.expiresAt);
    if (!Number.isNaN(startMs) && !Number.isNaN(expMs) && expMs <= startMs) {
      errors.push('Expiration time must be after start time.');
    }
  } else if (input.expiresAt) {
    const expMs = Date.parse(input.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) {
      errors.push('Expiration time must be in the future.');
    }
  }

  if (def.id === 'youtube_review' || def.id === 'youtube_video') {
    const parsedYt = parseAndValidateYouTubeUrl(input.externalUrl);
    if (!parsedYt.valid) {
      errors.push(parsedYt.error || 'Valid YouTube link is required.');
    }
  } else if (mode !== 'draft') {
    if (!body && !title && !hasMedia && !hasTaggedProduct && !input.externalUrl) {
      errors.push('Please enter content, attach media, or link an item before publishing.');
    }
  }

  if (mode !== 'draft') {
    if (def.id === 'blog_article' || def.id === 'news_article' || def.id === 'educational_article') {
      if (!title || title.length < 3) {
        errors.push('Article title is required (at least 3 characters).');
      }
      if (!body || body.length < 20) {
        errors.push('Article body must be at least 20 characters.');
      }
    }

    if (def.id === 'product_listing' || def.id === 'wholesale_offer') {
      const price = Number(structured.priceBdt);
      if (!Number.isFinite(price) || price < 0) {
        errors.push('Valid product price in BDT is required.');
      }
    }

    if (def.id === 'service_listing' || def.id === 'local_service' || def.id === 'booking_service') {
      const rate = Number(structured.baseRateBdt);
      if (!Number.isFinite(rate) || rate < 0) {
        errors.push('Valid service starting rate in BDT is required.');
      }
    }

    if (def.id === 'special_offer' || def.id === 'discount_campaign' || def.id === 'service_promotion') {
      const discountVal = Number(structured.discountValue);
      const discountType = String(structured.discountType || 'percent');
      if (discountType !== 'free_shipping' && (!Number.isFinite(discountVal) || discountVal <= 0)) {
        errors.push('Discount value must be greater than zero.');
      }
      if (discountType === 'percent' && discountVal > 95) {
        errors.push('Percentage discount cannot exceed 95%.');
      }
    }

    if (def.id === 'temporary_photo' && !hasMedia && !body) {
      errors.push('Temporary 24h story requires a photo/video or status text.');
    }

    if (def.category === 'demand') {
      const minB = structured.budgetMinBdt !== undefined && structured.budgetMinBdt !== '' ? Number(structured.budgetMinBdt) : undefined;
      const maxB = structured.budgetMaxBdt !== undefined && structured.budgetMaxBdt !== '' ? Number(structured.budgetMaxBdt) : undefined;
      if (minB !== undefined && maxB !== undefined && (!Number.isFinite(minB) || !Number.isFinite(maxB) || minB > maxB)) {
        errors.push('Minimum budget cannot exceed maximum budget.');
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedType: def,
  };
}
