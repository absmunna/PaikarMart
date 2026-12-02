import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Edit3,
  HelpCircle,
  Languages,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AiComposerAction,
  ContentTypeDefinition,
  VisibilityScope,
} from '@paikarmart/shared';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  callComposerAiActionApi,
  getComposerAiStatusApi,
  type ComposerAiResponse,
  type ComposerAiStatusResponse,
  type ComposerAiSuggestion,
} from '../services/contentPublishingApiClient';
import { ROUTE_PATHS } from '@/app/router/routeIds';

interface ComposerAiAssistantPanelProps {
  contentType: ContentTypeDefinition;
  title: string;
  body: string;
  visibility: VisibilityScope;
  structuredPayload: Record<string, unknown>;
  onApplySuggestion: (suggestion: ComposerAiSuggestion) => void;
  onRestorePrevious: () => void;
  canRestorePrevious: boolean;
}

export const ComposerAiAssistantPanel: React.FC<ComposerAiAssistantPanelProps> = ({
  contentType,
  title,
  body,
  visibility,
  structuredPayload,
  onApplySuggestion,
  onRestorePrevious,
  canRestorePrevious,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [isOpen, setIsOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState<ComposerAiStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [activeAction, setActiveAction] = useState<AiComposerAction | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentSuggestion, setCurrentSuggestion] = useState<ComposerAiSuggestion | null>(null);
  const [privacyConsentGranted, setPrivacyConsentGranted] = useState(false);

  const isPrivateOrRestricted = visibility === 'private' || visibility === 'business_only';

  const loadStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await getComposerAiStatusApi();
      setAiStatus(res);
    } catch {
      // ignore
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    if (isOpen && !aiStatus && !loadingStatus) {
      void loadStatus();
    }
  }, [isOpen]);

  const handleExecuteAction = async (action: AiComposerAction) => {
    if (isPrivateOrRestricted && !privacyConsentGranted) {
      setErrorMsg(
        isBn
          ? 'ব্যক্তিগত বা অভ্যন্তরীণ কনটেন্ট বাইরের এআই-তে পাঠানোর জন্য সম্মতি দেওয়া আবশ্যক।'
          : 'Explicit consent is required before sharing private content with external AI.'
      );
      return;
    }

    setActiveAction(action);
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      const res: ComposerAiResponse = await callComposerAiActionApi({
        action,
        contentType: contentType.id,
        visibility,
        title,
        body,
        prompt: customPrompt.trim() || undefined,
        structuredPayload,
        language: isBn ? 'bn' : 'en',
        consentGranted: privacyConsentGranted,
      });

      if (res.success && res.suggestion) {
        setCurrentSuggestion(res.suggestion);
      } else {
        setErrorMsg(res.error || (isBn ? 'এআই ড্রাফট তৈরিতে সমস্যা হয়েছে।' : 'AI generation failed.'));
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (isBn ? 'এআই সার্ভিসের সাথে যোগাযোগ করা যায়নি।' : 'Could not reach AI service.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAcceptSuggestion = () => {
    if (currentSuggestion) {
      onApplySuggestion(currentSuggestion);
      setCurrentSuggestion(null);
    }
  };

  const handleRejectSuggestion = () => {
    setCurrentSuggestion(null);
  };

  const allActionButtons: Array<{ action: AiComposerAction; labelEn: string; labelBn: string; icon: any }> = [
    { action: 'generate_draft', labelEn: 'Draft Copy', labelBn: 'ড্রাফট লিখুন', icon: Wand2 },
    { action: 'improve_clarity', labelEn: 'Polish & Clarify', labelBn: 'লেখা পরিমার্জন', icon: Edit3 },
    { action: 'improve_persuasion', labelEn: 'Shopper Polish', labelBn: 'আকর্ষণীয় করুন', icon: Sparkles },
    { action: 'translate_bn', labelEn: 'To বাংলা', labelBn: 'বাংলায় অনুবাদ', icon: Languages },
    { action: 'translate_en', labelEn: 'To English', labelBn: 'ইংরেজিতে অনুবাদ', icon: Languages },
    { action: 'generate_title', labelEn: 'Catchy Title', labelBn: 'আকর্ষণীয় শিরোনাম', icon: Wand2 },
    { action: 'generate_offer_cta', labelEn: 'Offer CTA', labelBn: 'অফার ঘোষণা', icon: Sparkles },
    { action: 'extract_demand_requirements', labelEn: 'Extract Specs', labelBn: 'চাহিদা সাজান', icon: Wand2 },
    { action: 'analyze_completeness', labelEn: 'Check Quality', labelBn: 'মান পরীক্ষা', icon: CheckCircle2 },
  ];
  const actionButtons = allActionButtons.filter((btn) => contentType.aiCapabilities?.includes(btn.action));

  return (
    <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] overflow-hidden shadow-xs transition-all">
      {/* Header bar / Toggle */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="px-4 py-3 bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] flex items-center justify-between cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#315CFF] to-[#7557F5] text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h4 className="text-xs font-black text-[var(--pm-text)] flex items-center gap-1.5">
              <span>{isBn ? 'পাইকারমার্ট এআই কো-পাইলট' : 'Ask PaikarMart AI'}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-blue-500/10 text-[#315CFF] font-bold">
                Smart
              </span>
            </h4>
            <p className="text-[10px] text-[var(--pm-muted)]">
              {isBn
                ? 'ড্রাফট তৈরি, বাংলা/ইংরেজি অনুবাদ ও পলিশিং সহকারী'
                : 'Context-aware drafting, translation, and copy polishing'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {aiStatus?.portalAllowed === false && (
            <span className="text-[10px] font-bold text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-full">
              {isBn ? 'বন্ধ আছে' : 'Disabled'}
            </span>
          )}
          <button
            type="button"
            className="p-1 rounded-lg text-[var(--pm-muted)] hover:text-[var(--pm-text)]"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Body */}
      {isOpen && (
        <div className="p-4 space-y-3.5 border-t border-[var(--pm-border)] bg-[var(--pm-card)] animate-fadeIn">
          {/* Status & Settings notice */}
          {aiStatus && !aiStatus.portalAllowed && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  {isBn
                    ? 'ইউনিভার্সাল কম্পোজার এআই অ্যাক্সেস বন্ধ রয়েছে।'
                    : 'Universal Composer AI is currently disabled in your settings.'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => navigate(`${ROUTE_PATHS.SETTINGS}?section=ai_connect`)}
                className="text-[11px] font-bold text-[#315CFF] hover:underline shrink-0 cursor-pointer"
              >
                {isBn ? 'অন করুন' : 'Settings'}
              </button>
            </div>
          )}

          {/* Privacy Consent Check for Private / Business Content */}
          {isPrivateOrRestricted && (
            <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs text-blue-700 dark:text-blue-300 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="w-4 h-4 shrink-0 text-blue-500" />
                <span>{isBn ? 'গোপনীয়তা ও ডেটা সুরক্ষা সতর্কতা' : 'Privacy & External AI Sharing Notice'}</span>
              </div>
              <p className="text-[11px] text-[var(--pm-muted)]">
                {isBn
                  ? 'এই পোস্টটির দৃশ্যমানতা ব্যক্তিগত/সীমাবদ্ধ। বাইরের এআই মডেলে প্রসেস করার আগে আপনার সম্মতি প্রয়োজন।'
                  : 'This content has restricted visibility. External AI processing requires your explicit authorization.'}
              </p>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyConsentGranted}
                  onChange={(e) => setPrivacyConsentGranted(e.target.checked)}
                  className="rounded border-[var(--pm-border)] text-[#315CFF] focus:ring-0 cursor-pointer"
                />
                <span className="text-[11px] font-bold text-[var(--pm-text)]">
                  {isBn
                    ? 'হ্যাঁ, আমি এই ড্রাফটটি এআই দিয়ে প্রসেস করার সম্মতি দিচ্ছি।'
                    : 'I consent to processing this draft with PaikarMart AI.'}
                </span>
              </label>
            </div>
          )}

          {/* Action Chips */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-[var(--pm-muted)] block">
              {isBn ? 'এআই সহায়তার ধরন বেছে নিন:' : 'Choose AI Assistant Action:'}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {actionButtons.map((btn) => {
                const Icon = btn.icon;
                const isCurrent = activeAction === btn.action && isGenerating;
                return (
                  <button
                    key={btn.action}
                    type="button"
                    disabled={isGenerating || (isPrivateOrRestricted && !privacyConsentGranted)}
                    onClick={() => void handleExecuteAction(btn.action)}
                    className={`min-h-8 px-3 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[var(--pm-accent)] text-white border-[var(--pm-accent)] animate-pulse'
                        : 'bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] border-[var(--pm-border)] text-[var(--pm-text)]'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#315CFF]" />
                    <span>{isBn ? btn.labelBn : btn.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Instruction Prompt Input */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder={
                isBn
                  ? 'ঐচ্ছিক নির্দেশনা দিন (যেমন: আরও কিছুটা বিনম্র করুন, পাইকারি ক্রেতাদের জন্য লিখুন...)'
                  : 'Optional instructions (e.g. emphasize fast delivery, make it friendly for B2B buyers...)'
              }
              className="flex-1 h-9 px-3.5 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] outline-none focus:border-[var(--pm-accent)]"
            />
            <button
              type="button"
              disabled={isGenerating || (!body && !title && !customPrompt.trim())}
              onClick={() => void handleExecuteAction('improve_clarity')}
              className="min-h-9 px-3.5 rounded-xl bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-bold flex items-center gap-1 shrink-0 disabled:opacity-40 cursor-pointer active-scale"
            >
              <span>{isBn ? 'রান' : 'Run'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {errorMsg && (
            <p className="text-xs font-semibold text-red-500 flex items-center gap-1.5 p-2 rounded-xl bg-red-500/10">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </p>
          )}

          {/* Review & Compare Preview Card */}
          {currentSuggestion && (
            <div className="p-3.5 rounded-2xl bg-[var(--pm-surface)] border border-[#315CFF]/30 space-y-3 animate-scale-in">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#315CFF] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isBn ? 'এআই ড্রাফট প্রস্তাবনা (রিভিউ করুন)' : 'AI Proposal (Review & Compare)'}</span>
                </span>
                <span className="text-[10px] text-[var(--pm-muted)]">
                  {isBn ? 'যাচাই ছাড়া স্বয়ংক্রিয় প্রকাশ হয় না' : 'Never auto-published'}
                </span>
              </div>

              {currentSuggestion.title && (
                <div>
                  <span className="text-[10px] font-bold text-[var(--pm-muted)] block uppercase">
                    {isBn ? 'প্রস্তাবিত শিরোনাম:' : 'Proposed Title:'}
                  </span>
                  <p className="text-xs font-bold text-[var(--pm-text)] mt-0.5">
                    {currentSuggestion.title}
                  </p>
                </div>
              )}

              {currentSuggestion.body && (
                <div>
                  <span className="text-[10px] font-bold text-[var(--pm-muted)] block uppercase">
                    {isBn ? 'প্রস্তাবিত বিবরণ:' : 'Proposed Body:'}
                  </span>
                  <p className="text-xs text-[var(--pm-text)] leading-relaxed whitespace-pre-line mt-0.5 p-2 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)]">
                    {currentSuggestion.body}
                  </p>
                </div>
              )}

              {currentSuggestion.tags && currentSuggestion.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {currentSuggestion.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-muted)]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {currentSuggestion.notes && (
                <p className="text-[11px] text-[var(--pm-muted)] italic">
                  Tip: {currentSuggestion.notes}
                </p>
              )}

              {/* Action Buttons: Accept / Reject / Regenerate / Undo */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAcceptSuggestion}
                  className="flex-1 min-h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer active-scale"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isBn ? 'গ্রহণ করুন (Accept)' : 'Accept & Apply'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => activeAction && void handleExecuteAction(activeAction)}
                  className="min-h-9 px-3 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] hover:bg-[var(--pm-surface)] text-xs font-bold text-[var(--pm-text)] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isBn ? 'পুনরায়' : 'Regenerate'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRejectSuggestion}
                  className="min-h-9 px-3 rounded-xl bg-[var(--pm-card)] border border-[var(--pm-border)] hover:bg-[var(--pm-surface)] text-xs font-bold text-[var(--pm-muted)] flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isBn ? 'বাতিল' : 'Reject'}</span>
                </button>
              </div>
            </div>
          )}

          {canRestorePrevious && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onRestorePrevious}
                className="text-[11px] font-bold text-[#315CFF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isBn ? 'পূর্বের ড্রাফট ফিরিয়ে আনুন (Undo)' : 'Undo to Previous Draft'}</span>
              </button>
            </div>
          )}

          <p className="text-[10px] text-[var(--pm-muted)] leading-tight text-center pt-1 border-t border-[var(--pm-border)]">
            {isBn
              ? 'নিয়ম: এআই কখনো কোনো কাল্পনিক স্টক, স্পেক্স বা সার্টিফিকেশন তৈরি করে না। প্রকাশের পূর্বে সর্বদা চেক করে নিন।'
              : 'Safety: AI will never fabricate specifications, stock, or warranties. Always review before publishing.'}
          </p>
        </div>
      )}
    </div>
  );
};
