import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Send,
  Save,
  Calendar,
  Sparkles,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  Layers,
  Search,
} from 'lucide-react';
import type {
  ContentTypeId,
  VisibilityScope,
  ContentTypeDefinition,
  DistributionSurface,
  User,
  CommerceItem,
} from '@paikarmart/shared';
import type { SocialPost } from '@/types';
import {
  CONTENT_TYPE_REGISTRY,
  CONTENT_CATEGORY_LABELS,
  resolveEligibleSurfacesForContent,
  getContentTypeDefinition,
} from '@paikarmart/shared';
import { ContentTypeSelector } from './ContentTypeSelector';
import { DynamicContentFormFields } from './DynamicContentFormFields';
import { ComposerAiAssistantPanel } from './ComposerAiAssistantPanel';
import {
  createUniversalContentApi,
  saveUniversalContentDraftApi,
  scheduleUniversalContentApi,
  updateUniversalContentApi,
  uploadComposerMediaFile,
  type CreateUniversalContentPayload,
} from '../services/contentPublishingApiClient';
import { safeMediaSrc, DEFAULT_AVATAR_URL, DEFAULT_PRODUCT_IMAGE_URL } from '@/shared/utils';

export interface UniversalComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User;
  commerceItems?: CommerceItem[];
  initialContentType?: ContentTypeId;
  initialContent?: string;
  editingPost?: SocialPost | null;
  onSuccess?: (createdOrUpdatedItem: unknown) => void;
}

export const UniversalComposerModal: React.FC<UniversalComposerModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  commerceItems = [],
  initialContentType = 'text_post',
  initialContent = '',
  editingPost = null,
  onSuccess,
}) => {
  const [contentType, setContentType] = useState<ContentTypeDefinition>(
    getContentTypeDefinition(initialContentType) || getContentTypeDefinition('text_post')!
  );
  const [body, setBody] = useState(initialContent);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [visibility, setVisibility] = useState<VisibilityScope>('public');
  const [postAsBusinessId, setPostAsBusinessId] = useState<string>('');
  const [selectedSurfaces, setSelectedSurfaces] = useState<DistributionSurface[]>([]);

  const [structuredPayload, setStructuredPayload] = useState<Record<string, unknown>>({});
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [taggedProduct, setTaggedProduct] = useState<CommerceItem | null>(null);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');

  const [showAiAssistant, setShowAiAssistant] = useState(false);
  const [previousSnapshot, setPreviousSnapshot] = useState<{ title: string; body: string } | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [submissionSuccess, setSubmissionSuccess] = useState<string | null>(null);

  const isEditing = Boolean(editingPost);

  useEffect(() => {
    if (isOpen) {
      if (editingPost) {
        const def = getContentTypeDefinition(editingPost.contentType || 'text_post');
        if (def) setContentType(def);
        setTitle(editingPost.title || '');
        setSummary(editingPost.summary || '');
        setBody(editingPost.content || '');
        setVisibility((editingPost.visibility as VisibilityScope) || 'public');
        setPostAsBusinessId(editingPost.businessId || '');
        setStructuredPayload(editingPost.structuredPayload || {});
        setMediaUrls(
          editingPost.mediaUrls?.length
            ? editingPost.mediaUrls
            : editingPost.mediaUrl
              ? [editingPost.mediaUrl]
              : []
        );
        setExternalUrl(editingPost.externalUrl || '');
        setStartsAt(editingPost.startsAt ? editingPost.startsAt.slice(0, 16) : '');
        setExpiresAt(editingPost.expiresAt ? editingPost.expiresAt.slice(0, 16) : '');
        setScheduledAt(editingPost.scheduledAt ? editingPost.scheduledAt.slice(0, 16) : '');
        setIsScheduling(false);
      } else {
        if (initialContentType) {
          const def = getContentTypeDefinition(initialContentType);
          if (def) setContentType(def);
        }
        if (initialContent) setBody(initialContent);
      }
      setSubmissionError(null);
      setSubmissionSuccess(null);
    }
  }, [isOpen, initialContentType, initialContent, editingPost]);

  useEffect(() => {
    const eligible = resolveEligibleSurfacesForContent(contentType.id, visibility);
    setSelectedSurfaces(eligible);
  }, [contentType, visibility]);

  if (!isOpen) return null;

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    setIsUploadingMedia(true);
    setSubmissionError(null);
    try {
      const newUrls: string[] = [];
      for (const file of files) {
        if (file.size > 20 * 1024 * 1024) {
          throw new Error(`File ${file.name} exceeds maximum upload size of 20MB.`);
        }
        const uploadedUrl = await uploadComposerMediaFile(file);
        newUrls.push(uploadedUrl);
      }
      setMediaUrls((prev) => [...prev, ...newUrls]);
    } catch (err: unknown) {
      setSubmissionError(err instanceof Error ? err.message : 'Media upload failed.');
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleRemoveMedia = (index: number) => {
    setMediaUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const buildSubmissionPayload = (): CreateUniversalContentPayload => {
    return {
      contentType: contentType.id,
      title: title.trim() || undefined,
      body: body.trim() || undefined,
      summary: summary.trim() || undefined,
      visibility,
      businessId: postAsBusinessId || undefined,
      surfaces: selectedSurfaces,
      mediaUrls,
      externalUrl: externalUrl.trim() || undefined,
      taggedProductId: taggedProduct?.id || undefined,
      taggedProduct: taggedProduct
        ? {
            id: taggedProduct.id,
            title: taggedProduct.title,
            price: taggedProduct.price,
            imageUrl: taggedProduct.imageUrl,
            storeName: taggedProduct.storeName,
          }
        : undefined,
      structuredPayload,
      startsAt: startsAt ? new Date(startsAt).toISOString() : undefined,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      scheduledAt: isScheduling && scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
    };
  };

  const handlePublishNow = async () => {
    if (
      !body.trim() &&
      !title.trim() &&
      !mediaUrls.length &&
      !externalUrl.trim() &&
      Object.keys(structuredPayload).length === 0
    ) {
      setSubmissionError('Please enter some text, media, or dynamic details before publishing.');
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);
    setSubmissionSuccess(null);

    try {
      const payload = buildSubmissionPayload();
      const targetEditId = editingPost ? editingPost.contentId || editingPost.id : null;
      const res = targetEditId
        ? await updateUniversalContentApi(targetEditId, payload)
        : await createUniversalContentApi(payload);
      setSubmissionSuccess(
        targetEditId
          ? 'Changes saved successfully!'
          : 'Published successfully across eligible PaikarMart surfaces!'
      );
      setTimeout(() => {
        onSuccess?.(res);
        onClose();
      }, 700);
    } catch (err: unknown) {
      setSubmissionError(err instanceof Error ? err.message : 'Failed to save content.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    setIsSubmitting(true);
    setSubmissionError(null);
    setSubmissionSuccess(null);

    try {
      const payload = buildSubmissionPayload();
      const res = await saveUniversalContentDraftApi(payload);
      setSubmissionSuccess('Saved as draft in your account records.');
      setTimeout(() => {
        onSuccess?.(res);
        onClose();
      }, 900);
    } catch (err: unknown) {
      setSubmissionError(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSchedule = async () => {
    if (!scheduledAt) {
      setSubmissionError('Please select a date and time to schedule this post.');
      return;
    }

    const scheduledDate = new Date(scheduledAt);
    if (scheduledDate.getTime() <= Date.now()) {
      setSubmissionError('Scheduled time must be in the future.');
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);
    setSubmissionSuccess(null);

    try {
      const payload = buildSubmissionPayload();
      const res = await scheduleUniversalContentApi(payload, scheduledDate.toISOString());
      setSubmissionSuccess(`Scheduled for publication at ${scheduledDate.toLocaleString()}.`);
      setTimeout(() => {
        onSuccess?.(res);
        onClose();
      }, 900);
    } catch (err: unknown) {
      setSubmissionError(err instanceof Error ? err.message : 'Failed to schedule content.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredCommerce = commerceItems.filter((item) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.storeName.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="universal-composer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="flex flex-col h-full sm:h-auto sm:max-h-[92vh] w-full max-w-4xl bg-white sm:rounded-2xl shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 sm:px-6 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 id="universal-composer-title" className="text-base font-bold text-slate-900 leading-tight">
                {isEditing ? 'Edit Content Record' : 'PaikarMart Universal Content Studio'}
              </h2>
              <p className="text-xs text-slate-500">
                {contentType.labelEn} · {CONTENT_CATEGORY_LABELS[contentType.category]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAiAssistant((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                showAiAssistant
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">AI Assistant</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Modal Main Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {submissionError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
              <span>{submissionError}</span>
            </div>
          )}

          {submissionSuccess && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>{submissionSuccess}</span>
            </div>
          )}

          {showAiAssistant && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-indigo-950">Composer AI Copilot</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAiAssistant(false)}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                >
                  Minimize
                </button>
              </div>

              <ComposerAiAssistantPanel
                contentType={contentType}
                title={title}
                body={body}
                visibility={visibility}
                structuredPayload={structuredPayload}
                onApplySuggestion={(sug) => {
                  setPreviousSnapshot({ title, body });
                  if (sug.title) setTitle(sug.title);
                  if (sug.body) setBody(sug.body);
                  if (sug.suggestedContentType) {
                    const match = getContentTypeDefinition(sug.suggestedContentType);
                    if (match) setContentType(match);
                  }
                }}
                onRestorePrevious={() => {
                  if (previousSnapshot) {
                    setTitle(previousSnapshot.title);
                    setBody(previousSnapshot.body);
                    setPreviousSnapshot(null);
                  }
                }}
                canRestorePrevious={Boolean(previousSnapshot)}
              />
            </div>
          )}

          {/* Identity & Audience Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center gap-2.5">
              <img
                src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
                alt={currentUser.name}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-300"
              />
              <div>
                <span className="text-xs font-semibold text-slate-900 block leading-tight">
                  {currentUser.name}
                </span>
                <span className="text-[11px] text-slate-500">
                  {postAsBusinessId ? 'Posting as Business' : 'Personal Account'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <label htmlFor="content-visibility-select" className="sr-only">
                  Visibility
                </label>
                <select
                  id="content-visibility-select"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as VisibilityScope)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="public">🌐 Public (All Users)</option>
                  <option value="followers">👥 Followers Only</option>
                  <option value="business_only">🏢 Verified Businesses</option>
                  <option value="private">🔒 Private / Internal</option>
                </select>
              </div>

              {currentUser.role === 'admin' || currentUser.vendorMemberships?.length ? (
                <div className="relative">
                  <label htmlFor="content-business-persona-select" className="sr-only">
                    Business Persona
                  </label>
                  <select
                    id="content-business-persona-select"
                    value={postAsBusinessId}
                    onChange={(e) => setPostAsBusinessId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="">Personal Profile</option>
                    <option value="biz_paikarmart_official">PaikarMart Verified Merchant</option>
                  </select>
                </div>
              ) : null}
            </div>
          </div>

          {/* Content Type Selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Choose Content Format & Ecosystem Type
              </label>
              <span className="text-[11px] text-indigo-600 font-medium">{contentType.labelEn}</span>
            </div>
            <ContentTypeSelector
              contentTypes={Object.values(CONTENT_TYPE_REGISTRY)}
              selectedTypeId={contentType.id}
              onSelectType={(def) => setContentType(def)}
            />
          </div>

          {/* Dynamic Content Form Fields (includes title, summary, structured fields, YouTube URL, product tag, dates) */}
          <DynamicContentFormFields
            contentType={contentType}
            title={title}
            onChangeTitle={setTitle}
            summary={summary}
            onChangeSummary={setSummary}
            structuredPayload={structuredPayload}
            onChangeStructuredPayload={setStructuredPayload}
            startsAt={startsAt}
            onChangeStartsAt={setStartsAt}
            expiresAt={expiresAt}
            onChangeExpiresAt={setExpiresAt}
            externalUrl={externalUrl}
            onChangeExternalUrl={setExternalUrl}
            taggedProduct={taggedProduct}
            onOpenProductPicker={() => setShowProductPicker((prev) => !prev)}
            onClearTaggedProduct={() => setTaggedProduct(null)}
          />

          {/* Product Picker Dropdown Drawer */}
          {showProductPicker && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search PaikarMart products or services..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg outline-none focus:border-indigo-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowProductPicker(false)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2"
                >
                  Close
                </button>
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {filteredCommerce.slice(0, 10).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTaggedProduct(item);
                      setShowProductPicker(false);
                    }}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 text-left transition-colors cursor-pointer"
                  >
                    <img
                      src={safeMediaSrc(item.imageUrl, DEFAULT_PRODUCT_IMAGE_URL)}
                      alt={item.title}
                      className="w-8 h-8 rounded object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {item.storeName} · ৳{item.price.toLocaleString()}
                      </p>
                    </div>
                  </button>
                ))}
                {filteredCommerce.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-3">No matching items found.</p>
                )}
              </div>
            </div>
          )}

          {/* Primary Textarea / Full Details */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Full Details / Story / Specs</label>
              <span className="text-[11px] text-slate-400">{body.length} chars</span>
            </div>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`Write your ${contentType.labelEn.toLowerCase()} details, notes, or message...`}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Media Attachments Section */}
          {contentType.supportsMediaUpload && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-700">Media Attachments (Photos / Videos)</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple={contentType.supportsMultipleMedia}
                  accept="image/*,video/mp4,video/webm"
                  onChange={handleMediaUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploadingMedia}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-indigo-600" />
                  <span>{isUploadingMedia ? 'Uploading...' : 'Add Photos / Video'}</span>
                </button>
              </div>

              {mediaUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
                  {mediaUrls.map((url, idx) => (
                    <div
                      key={idx}
                      className="relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-square"
                    >
                      <img src={safeMediaSrc(url)} alt={`Attachment ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleRemoveMedia(idx)}
                        className="absolute top-1.5 right-1.5 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Scheduling Section */}
          {contentType.allowScheduling && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-indigo-600" />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Schedule Publication</span>
                    <span className="text-[11px] text-slate-500">Queue this item for future publishing</span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isScheduling}
                    onChange={(e) => setIsScheduling(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {isScheduling && (
                <div className="mt-3 pt-3 border-t border-slate-200 flex items-center gap-2">
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 sm:px-6 py-3.5 bg-slate-50">
          {!isEditing ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5 text-slate-500" />
              <span>Save Draft</span>
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500">
              Editing existing record
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={!isEditing && isScheduling ? handleSchedule : handlePublishNow}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {isSubmitting
                  ? 'Processing...'
                  : isEditing
                    ? 'Save Changes'
                    : isScheduling
                      ? 'Schedule Publication'
                      : 'Publish Now'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
