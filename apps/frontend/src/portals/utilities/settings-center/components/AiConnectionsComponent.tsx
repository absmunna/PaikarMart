import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Key,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sliders,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/features/auth';
import {
  bulkUpdatePortalPermissions,
  createAiConnection,
  deleteAiConnection,
  fetchAiConnections,
  fetchAiUsageSummary,
  fetchPortalPermissions,
  testAiConnection,
  updateAiConnection,
  updatePortalPermission,
  type AiConnectionItem,
  type AiConnectionScope,
  type AiPortalPermission,
  type AiPreferredProvider,
  type AiProviderId,
  type AiUsageSummary,
} from '@/features/ai';

interface AiConnectionsComponentProps {
  onRequestSignIn?: () => void;
}

type ProviderMeta = {
  id: AiProviderId;
  name: string;
  shortName: string;
  keyPlaceholder: string;
  consoleUrl: string;
  capabilitiesEn: string[];
  capabilitiesBn: string[];
};

const PROVIDER_META: Record<AiProviderId, ProviderMeta> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    keyPlaceholder: 'AIzaSy...',
    consoleUrl: 'https://aistudio.google.com/app/apikey',
    capabilitiesEn: ['Studio Image Polish', 'Maps Grounding', 'Search Grounding', 'Voice Transcription'],
    capabilitiesBn: ['স্টুডিও ইমেজ পলিশ', 'ম্যাপস গ্রাউন্ডিং', 'সার্চ গ্রাউন্ডিং', 'ভয়েস ট্রান্সক্রিপশন'],
  },
  openai: {
    id: 'openai',
    name: 'OpenAI ChatGPT',
    shortName: 'OpenAI',
    keyPlaceholder: 'sk-proj-...',
    consoleUrl: 'https://platform.openai.com/api-keys',
    capabilitiesEn: ['Merchant Co-Pilot', 'Listing Copywriter', 'Bilingual Translation', 'Data Analysis'],
    capabilitiesBn: ['মার্চেন্ট কো-পাইলট', 'লিস্টিং কপিরাইটার', 'দ্বিভাষিক অনুবাদ', 'ডেটা অ্যানালাইসিস'],
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    shortName: 'Claude',
    keyPlaceholder: 'sk-ant-...',
    consoleUrl: 'https://console.anthropic.com/settings/keys',
    capabilitiesEn: ['Negotiation Advisor', 'Long-Context RFQ', 'Catalog Quality Check', 'Support Drafts'],
    capabilitiesBn: ['দরদাম পরামর্শ', 'লং-কনটেক্সট আরএফকিউ', 'ক্যাটালগ যাচাই', 'সাপোর্ট ড্রাফট'],
  },
};

type PortalCategoryFilter = 'all' | 'utility' | 'commerce' | 'community' | 'services';

export const AiConnectionsComponent: React.FC<AiConnectionsComponentProps> = ({ onRequestSignIn }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const { firebaseUser, loading: authLoading } = useAuth();

  const [connections, setConnections] = useState<AiConnectionItem[]>([]);
  const [portalPermissions, setPortalPermissions] = useState<AiPortalPermission[]>([]);
  const [usageSummary, setUsageSummary] = useState<AiUsageSummary>({
    usage: [],
    totalTokens: 0,
    dailyLimit: 100000,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add key form state
  const [providerId, setProviderId] = useState<AiProviderId>('gemini');
  const [scope, setScope] = useState<AiConnectionScope>('personal');
  const [connectionName, setConnectionName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Row action states
  const [testingId, setTestingId] = useState<string | null>(null);
  const [togglingConnId, setTogglingConnId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Portal permission filter & busy states
  const [portalFilter, setPortalFilter] = useState<PortalCategoryFilter>('all');
  const [portalSearch, setPortalSearch] = useState('');
  const [updatingPortalId, setUpdatingPortalId] = useState<string | null>(null);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showTimedNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
      noticeTimerRef.current = null;
    }, 4000);
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!firebaseUser) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [conns, perms, usage] = await Promise.all([
        fetchAiConnections(),
        fetchPortalPermissions(),
        fetchAiUsageSummary(),
      ]);
      setConnections(conns);
      setPortalPermissions(perms);
      setUsageSummary(usage);
    } catch (err: any) {
      setError(
        err?.message ||
          (isBn ? 'AI সংযোগের তথ্য লোড করা যায়নি।' : 'Unable to load AI connections and permissions.')
      );
    } finally {
      setIsLoading(false);
    }
  }, [firebaseUser, isBn]);

  useEffect(() => {
    if (!authLoading) {
      void loadDashboardData();
    }
  }, [authLoading, loadDashboardData]);

  const activeKeysCount = useMemo(
    () => connections.filter((c) => c.is_enabled).length,
    [connections]
  );

  const enabledPortalsCount = useMemo(
    () => portalPermissions.filter((p) => p.allowed).length,
    [portalPermissions]
  );

  const filteredPortals = useMemo(() => {
    const q = portalSearch.trim().toLowerCase();
    return portalPermissions.filter((portal) => {
      if (portalFilter !== 'all' && portal.category !== portalFilter) return false;
      if (!q) return true;
      return (
        portal.portalNameEn.toLowerCase().includes(q) ||
        portal.portalNameBn.toLowerCase().includes(q) ||
        portal.portalId.toLowerCase().includes(q) ||
        portal.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [portalPermissions, portalFilter, portalSearch]);

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKey = apiKey.trim();
    if (trimmedKey.length < 10 || /\s/.test(trimmedKey)) {
      setFormError(
        isBn
          ? 'অন্তত ১০ অক্ষরের একটি সঠিক API Key দিন (কোনো ফাঁকা স্পেস ছাড়া)।'
          : 'Please enter a valid API key (at least 10 characters with no spaces).'
      );
      return;
    }

    setFormError(null);
    setError(null);
    setIsSubmitting(true);
    try {
      const created = await createAiConnection({
        providerId,
        apiKey: trimmedKey,
        connectionName: connectionName.trim() || `${PROVIDER_META[providerId].name} Key`,
        scope,
      });
      setConnections((prev) => [created, ...prev]);
      setApiKey('');
      setConnectionName('');
      setShowKey(false);
      showTimedNotice(
        isBn
          ? 'API Key নিরাপদভাবে AES-256 ভল্টে সংরক্ষিত হয়েছে।'
          : 'API key encrypted and stored in your server vault.'
      );
    } catch (err: any) {
      setFormError(err?.message || (isBn ? 'API Key সংরক্ষণ ব্যর্থ হয়েছে।' : 'Failed to store API key.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleConnection = async (conn: AiConnectionItem) => {
    const nextEnabled = !conn.is_enabled;
    setTogglingConnId(conn.id);
    setError(null);
    setConnections((prev) =>
      prev.map((c) => (c.id === conn.id ? { ...c, is_enabled: nextEnabled } : c))
    );
    try {
      const updated = await updateAiConnection(conn.id, { isEnabled: nextEnabled });
      setConnections((prev) => prev.map((c) => (c.id === conn.id ? updated : c)));
      showTimedNotice(
        nextEnabled
          ? isBn
            ? `${conn.connection_name} সক্রিয় করা হয়েছে।`
            : `${conn.connection_name} enabled.`
          : isBn
          ? `${conn.connection_name} বিরতিতে রাখা হয়েছে।`
          : `${conn.connection_name} paused.`
      );
    } catch (err: any) {
      setConnections((prev) =>
        prev.map((c) => (c.id === conn.id ? { ...c, is_enabled: conn.is_enabled } : c))
      );
      setError(err?.message || 'Failed to update connection status.');
    } finally {
      setTogglingConnId(null);
    }
  };

  const handleTestConnection = async (conn: AiConnectionItem) => {
    setTestingId(conn.id);
    setError(null);
    try {
      const res = await testAiConnection(conn.id);
      if (res.success) {
        setConnections((prev) =>
          prev.map((c) =>
            c.id === conn.id
              ? { ...c, test_status: 'success', last_tested_at: new Date().toISOString() }
              : c
          )
        );
        showTimedNotice(
          isBn
            ? `${conn.connection_name} যাচাই সফল হয়েছে।`
            : `${conn.connection_name} verified and operational.`
        );
      }
    } catch (err: any) {
      setConnections((prev) =>
        prev.map((c) =>
          c.id === conn.id
            ? { ...c, test_status: 'failed', last_tested_at: new Date().toISOString() }
            : c
        )
      );
      setError(err?.message || (isBn ? 'কানেকশন টেস্ট ব্যর্থ হয়েছে।' : 'Connection test failed.'));
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteConnection = async (connId: string) => {
    setDeletingId(connId);
    setError(null);
    try {
      await deleteAiConnection(connId);
      setConnections((prev) => prev.filter((c) => c.id !== connId));
      setConfirmDeleteId(null);
      showTimedNotice(isBn ? 'API কী সংযোগ সরানো হয়েছে।' : 'API key connection removed.');
    } catch (err: any) {
      setError(err?.message || (isBn ? 'সংযোগ মোছা যায়নি।' : 'Failed to remove connection.'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePortal = async (portal: AiPortalPermission) => {
    const nextAllowed = !portal.allowed;
    setUpdatingPortalId(portal.portalId);
    setError(null);
    setPortalPermissions((prev) =>
      prev.map((p) => (p.portalId === portal.portalId ? { ...p, allowed: nextAllowed } : p))
    );
    try {
      const updated = await updatePortalPermission(portal.portalId, {
        allowed: nextAllowed,
        preferredProvider: portal.preferredProvider,
      });
      setPortalPermissions((prev) =>
        prev.map((p) => (p.portalId === portal.portalId ? updated : p))
      );
      showTimedNotice(
        isBn
          ? `${portal.portalNameBn} পারমিশন আপডেট হয়েছে।`
          : `${portal.portalNameEn} permission updated.`
      );
    } catch (err: any) {
      setPortalPermissions((prev) =>
        prev.map((p) => (p.portalId === portal.portalId ? { ...p, allowed: portal.allowed } : p))
      );
      setError(err?.message || 'Failed to update portal permission.');
    } finally {
      setUpdatingPortalId(null);
    }
  };

  const handleChangePortalProvider = async (
    portal: AiPortalPermission,
    preferredProvider: AiPreferredProvider
  ) => {
    const previousProvider = portal.preferredProvider;
    setUpdatingPortalId(portal.portalId);
    setError(null);
    setPortalPermissions((prev) =>
      prev.map((p) => (p.portalId === portal.portalId ? { ...p, preferredProvider } : p))
    );
    try {
      const updated = await updatePortalPermission(portal.portalId, {
        allowed: portal.allowed,
        preferredProvider,
      });
      setPortalPermissions((prev) =>
        prev.map((p) => (p.portalId === portal.portalId ? updated : p))
      );
      showTimedNotice(
        isBn
          ? `${portal.portalNameBn}-এর প্রোভাইডার আপডেট হয়েছে।`
          : `Provider routing saved for ${portal.portalNameEn}.`
      );
    } catch (err: any) {
      setPortalPermissions((prev) =>
        prev.map((p) =>
          p.portalId === portal.portalId ? { ...p, preferredProvider: previousProvider } : p
        )
      );
      setError(err?.message || 'Failed to update portal provider preference.');
    } finally {
      setUpdatingPortalId(null);
    }
  };

  const handleBulkTogglePortals = async (allowed: boolean) => {
    if (portalPermissions.length === 0) return;
    const previous = portalPermissions;
    setIsBulkUpdating(true);
    setError(null);
    setPortalPermissions((prev) => prev.map((p) => ({ ...p, allowed })));
    try {
      const updated = await bulkUpdatePortalPermissions(
        portalPermissions.map((p) => ({
          portalId: p.portalId,
          allowed,
          preferredProvider: p.preferredProvider,
        }))
      );
      if (updated.length > 0) {
        setPortalPermissions(updated);
      }
      showTimedNotice(
        allowed
          ? isBn
            ? 'সব পোর্টালে AI অ্যাক্সেস চালু করা হয়েছে।'
            : 'Enabled AI access for all portals.'
          : isBn
          ? 'সব পোর্টালে AI অ্যাক্সেস বন্ধ করা হয়েছে।'
          : 'Disabled AI access across all portals.'
      );
    } catch (err: any) {
      setPortalPermissions(previous);
      setError(err?.message || 'Failed to update portal permissions.');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const formatTimestamp = (iso: string | null) => {
    if (!iso) return isBn ? 'কখনো টেস্ট হয়নি' : 'Not tested yet';
    const parsed = Date.parse(iso);
    if (Number.isNaN(parsed)) return iso;
    return new Date(parsed).toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (authLoading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading AI Connections">
        <div className="h-20 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] pm-shimmer" />
        <div className="h-44 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] pm-shimmer" />
        <div className="h-64 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] pm-shimmer" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]">
          <Lock className="h-6 w-6" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-base font-bold text-[var(--pm-text)]">
            {isBn ? 'AI কানেকশন পরিচালনার জন্য সাইন-ইন প্রয়োজন' : 'Sign in to manage AI connections'}
          </h3>
          <p className="text-xs leading-relaxed text-[var(--pm-muted)]">
            {isBn
              ? 'আপনার নিজস্ব API কী নিরাপদ ভল্টে সংরক্ষণ এবং পোর্টালভিত্তিক পারমিশন নিয়ন্ত্রণ করতে অনুগ্রহ করে লগইন করুন।'
              : 'Authenticate your account to encrypt external API keys in the server vault and configure per-portal permissions.'}
          </p>
        </div>
        {onRequestSignIn && (
          <button
            type="button"
            onClick={onRequestSignIn}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--pm-accent)] px-5 py-2.5 text-xs font-bold text-[var(--pm-accent-fg)] hover:bg-[var(--pm-accent-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Key className="h-4 w-4" />
            <span>{isBn ? 'সাইন-ইন করুন' : 'Sign in'}</span>
          </button>
        )}
      </div>
    );
  }

  const activeProvider = PROVIDER_META[providerId];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg sm:text-xl font-bold text-[var(--pm-text)] text-balance">
            {isBn ? 'AI কানেকশন ও পোর্টাল পারমিশন' : 'AI Connections'}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--pm-muted)] max-w-2xl leading-relaxed">
            {isBn
              ? 'আপনার নিজস্ব Gemini, OpenAI বা Claude API কী নিরাপদে সংযুক্ত করুন এবং কোন পোর্টালে AI ব্যবহৃত হবে তা নিয়ন্ত্রণ করুন।'
              : 'Connect your external AI API keys in the AES-256 server vault and control which portals can invoke them.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadDashboardData()}
            disabled={isLoading}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3.5 py-2 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
          <Link
            to="/portal/ai-studio"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--pm-accent)] px-4 py-2 text-xs font-bold text-[var(--pm-accent-fg)] hover:bg-[var(--pm-accent-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{isBn ? 'AI স্টুডিও' : 'Open AI Studio'}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Dismissible Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--pm-danger)]/30 bg-[var(--pm-danger-soft)] px-4 py-3 text-xs font-medium text-[var(--pm-danger)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="flex-1 leading-relaxed">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label={isBn ? 'ত্রুটি বার্তা বন্ধ করুন' : 'Dismiss error'}
            className="shrink-0 rounded-md p-0.5 hover:bg-black/10 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Non-shifting Floating Status Toast */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 max-w-sm flex items-center gap-2.5 rounded-xl border border-[var(--pm-success)]/35 bg-[var(--pm-card)] px-4 py-3 text-xs font-semibold text-[var(--pm-text)] shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-[var(--pm-success)] shrink-0" />
          <span className="flex-1">{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={isBn ? 'নোটিশ বন্ধ করুন' : 'Dismiss notice'}
            className="shrink-0 rounded-md p-0.5 text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--pm-border)] rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)]">
        <div className="p-4 space-y-1">
          <span className="text-xs font-medium text-[var(--pm-muted)]">
            {isBn ? 'সক্রিয় API কী' : 'Active API Keys'}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-[var(--pm-text)]">
              {isLoading ? '—' : activeKeysCount}
            </span>
            <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
              / {isLoading ? '—' : connections.length} {isBn ? 'সংযুক্ত' : 'connected'}
            </span>
          </div>
        </div>

        <div className="p-4 space-y-1">
          <span className="text-xs font-medium text-[var(--pm-muted)]">
            {isBn ? 'অনুমোদিত পোর্টাল' : 'Authorized Portals'}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-[var(--pm-text)]">
              {isLoading ? '—' : enabledPortalsCount}
            </span>
            <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
              / {isLoading ? '—' : portalPermissions.length} {isBn ? 'চালু' : 'enabled'}
            </span>
          </div>
        </div>

        <div className="p-4 space-y-1">
          <span className="text-xs font-medium text-[var(--pm-muted)]">
            {isBn ? 'টোকেন ব্যবহার' : 'Gateway Token Usage'}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-[var(--pm-text)]">
              {isLoading ? '—' : usageSummary.totalTokens.toLocaleString()}
            </span>
            <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
              / {usageSummary.dailyLimit.toLocaleString()} {isBn ? 'দৈনিক সীমা' : 'daily cap'}
            </span>
          </div>
        </div>
      </div>

      {/* Connected Keys Vault */}
      <section className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--pm-border)] bg-[var(--pm-surface)]">
          <div className="flex items-center gap-2.5">
            <Key className="h-4 w-4 text-[var(--pm-accent)] shrink-0" />
            <h4 className="text-sm font-bold text-[var(--pm-text)]">
              {isBn ? 'সংযুক্ত AI প্রোভাইডার ভল্ট' : 'Connected API Key Vault'}
            </h4>
          </div>
          <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
            AES-256-GCM
          </span>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3" aria-busy="true">
            <div className="h-14 rounded-xl bg-[var(--pm-surface)] pm-shimmer" />
            <div className="h-14 rounded-xl bg-[var(--pm-surface)] pm-shimmer" />
          </div>
        ) : connections.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Cpu className="h-8 w-8 text-[var(--pm-muted)] mx-auto opacity-60" />
            <p className="text-sm font-semibold text-[var(--pm-text)]">
              {isBn ? 'কোনো নিজস্ব AI API কী সংযুক্ত নেই' : 'No external AI keys connected yet'}
            </p>
            <p className="text-xs text-[var(--pm-muted)] max-w-md mx-auto">
              {isBn
                ? 'বর্তমানে প্ল্যাটফর্মের ডিফল্ট কোটা ব্যবহৃত হচ্ছে। নিচের ফর্ম থেকে আপনার নিজস্ব API কী যোগ করুন।'
                : 'Add your Gemini, OpenAI, or Claude API key below to route requests through your own quota.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--pm-border)]">
            {connections.map((conn) => {
              const providerInfo = PROVIDER_META[conn.provider_id] || PROVIDER_META.gemini;
              const isConfirmingDelete = confirmDeleteId === conn.id;

              return (
                <div
                  key={conn.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--pm-surface)]/60 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-sm font-bold text-[var(--pm-text)] truncate">
                        {conn.connection_name}
                      </span>
                      <span className="text-xs text-[var(--pm-muted)]" aria-hidden="true">·</span>
                      <span className="text-xs font-medium text-[var(--pm-text)]">
                        {providerInfo.name}
                      </span>
                      <span className="text-xs text-[var(--pm-muted)]" aria-hidden="true">·</span>
                      <span className="text-xs text-[var(--pm-muted)]">
                        {conn.scope === 'business'
                          ? isBn
                            ? 'বিজনেস'
                            : 'Business'
                          : isBn
                          ? 'ব্যক্তিগত'
                          : 'Personal'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap text-xs text-[var(--pm-muted)]">
                      <span className="font-mono tabular-nums text-[var(--pm-text)]">
                        {conn.keyHint}
                      </span>
                      <span aria-hidden="true">·</span>
                      {conn.test_status === 'success' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--pm-success)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isBn ? 'যাচাইকৃত' : 'Verified'}
                        </span>
                      ) : conn.test_status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--pm-danger)]">
                          <XCircle className="h-3.5 w-3.5" />
                          {isBn ? 'টেস্ট ব্যর্থ' : 'Test failed'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--pm-warning)]">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {isBn ? 'ভল্টে সংরক্ষিত' : 'Stored in vault'}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatTimestamp(conn.last_tested_at)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
                    {/* Enable / Pause Switch */}
                    <div className="flex items-center gap-2 pr-1">
                      <span className="text-xs font-medium text-[var(--pm-muted)] whitespace-nowrap">
                        {conn.is_enabled
                          ? isBn
                            ? 'সক্রিয়'
                            : 'Active'
                          : isBn
                          ? 'বিরতি'
                          : 'Paused'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={conn.is_enabled}
                        aria-label={`Toggle ${conn.connection_name}`}
                        disabled={togglingConnId === conn.id || deletingId === conn.id}
                        onClick={() => void handleToggleConnection(conn)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pm-accent)] focus-visible:ring-offset-2 ${
                          conn.is_enabled ? 'bg-[var(--pm-accent)]' : 'bg-[var(--pm-border-strong)]'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                            conn.is_enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleTestConnection(conn)}
                      disabled={testingId === conn.id || deletingId === conn.id}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-1.5 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${testingId === conn.id ? 'animate-spin' : ''}`} />
                      <span>{testingId === conn.id ? (isBn ? 'যাচাই হচ্ছে' : 'Testing') : isBn ? 'টেস্ট' : 'Test'}</span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === conn.id}
                          onClick={() => void handleDeleteConnection(conn.id)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[var(--pm-danger)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 transition-opacity disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {deletingId === conn.id
                            ? isBn
                              ? 'মুছছে...'
                              : 'Removing...'
                            : isBn
                            ? 'নিশ্চিত করুন'
                            : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === conn.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex min-h-[38px] items-center rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-1.5 text-xs font-semibold text-[var(--pm-muted)] hover:text-[var(--pm-text)] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isBn ? 'বাতিল' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(conn.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--pm-danger)]/30 px-3 py-1.5 text-xs font-semibold text-[var(--pm-danger)] hover:bg-[var(--pm-danger-soft)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        aria-label={`Remove ${conn.connection_name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{isBn ? 'সরান' : 'Remove'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Connect New External Key Form */}
      <form
        onSubmit={handleSaveConnection}
        className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-[var(--pm-accent)] shrink-0" />
            <h4 className="text-sm font-bold text-[var(--pm-text)]">
              {isBn ? 'নতুন এক্সটার্নাল AI API কী যুক্ত করুন' : 'Connect External AI Key'}
            </h4>
          </div>
          <a
            href={activeProvider.consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--pm-accent)] hover:underline whitespace-nowrap shrink-0"
          >
            <span>
              {isBn ? `${activeProvider.shortName} কী সংগ্রহ করুন` : `Get ${activeProvider.shortName} API key`}
            </span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {/* Provider Segmented Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'AI প্রোভাইডার' : 'AI Provider'}
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--pm-surface)] p-1 border border-[var(--pm-border)]">
              {(['gemini', 'openai', 'anthropic'] as AiProviderId[]).map((pid) => {
                const selected = providerId === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => {
                      setProviderId(pid);
                      if (formError) setFormError(null);
                    }}
                    className={`min-h-[38px] min-w-0 truncate rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-xs'
                        : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                    }`}
                  >
                    {PROVIDER_META[pid].shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'ব্যবহারের পরিধি' : 'Key Scope'}
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--pm-surface)] p-1 border border-[var(--pm-border)]">
              {(['personal', 'business'] as AiConnectionScope[]).map((sc) => {
                const selected = scope === sc;
                return (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setScope(sc)}
                    className={`min-h-[38px] min-w-0 truncate rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-xs'
                        : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                    }`}
                  >
                    {sc === 'personal'
                      ? isBn
                        ? 'ব্যক্তিগত'
                        : 'Personal'
                      : isBn
                      ? 'বিজনেস ওয়ার্কস্পেস'
                      : 'Business'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="ai-conn-label" className="block text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'কানেকশন লেবেল' : 'Connection Label'}
            </label>
            <input
              id="ai-conn-label"
              type="text"
              maxLength={80}
              value={connectionName}
              onChange={(e) => setConnectionName(e.target.value)}
              placeholder={`${activeProvider.name} (${scope === 'business' ? 'Store' : 'Personal'})`}
              className="w-full min-h-[42px] rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] px-3.5 py-2 text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-subtle)] focus:border-[var(--pm-accent)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ai-conn-secret" className="block text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'সিক্রেট API Key' : 'Secret API Key'}
            </label>
            <div className="relative">
              <input
                id="ai-conn-secret"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder={activeProvider.keyPlaceholder}
                className="w-full min-h-[42px] rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] pl-3.5 pr-11 py-2 text-xs font-mono text-[var(--pm-text)] placeholder:text-[var(--pm-subtle)] focus:border-[var(--pm-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--pm-danger)]/30 bg-[var(--pm-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--pm-danger)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span className="flex-1">{formError}</span>
          </div>
        )}

        {/* Capabilities Line + Submit */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[var(--pm-border)]">
          <p className="text-xs text-[var(--pm-muted)]">
            <span className="font-semibold text-[var(--pm-text)]">
              {isBn ? 'সমর্থিত ফিচার: ' : 'Capabilities: '}
            </span>
            {(isBn ? activeProvider.capabilitiesBn : activeProvider.capabilitiesEn).join(' · ')}
          </p>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--pm-accent)] px-5 py-2 text-xs font-bold text-[var(--pm-accent-fg)] hover:bg-[var(--pm-accent-hover)] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <span>
              {isSubmitting
                ? isBn
                  ? 'সংরক্ষণ হচ্ছে...'
                  : 'Encrypting...'
                : isBn
                ? 'এনক্রিপ্ট ও সংরক্ষণ করুন'
                : 'Encrypt & Save Key'}
            </span>
          </button>
        </div>
      </form>

      {/* Portal-Specific AI Permissions Matrix */}
      <section className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--pm-border)] bg-[var(--pm-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[var(--pm-accent)] shrink-0" />
              <h4 className="text-sm font-bold text-[var(--pm-text)]">
                {isBn ? 'পোর্টালভিত্তিক AI পারমিশন' : 'Permissions Per Portal'}
              </h4>
            </div>
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn
                ? 'প্রতিটি পোর্টালের জন্য AI ব্যবহারের অনুমতি চালু/বন্ধ করুন এবং পছন্দের প্রোভাইডার নির্ধারণ করুন।'
                : 'Toggle AI execution permissions and preferred provider routing independently for each portal.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBulkUpdating || isLoading || portalPermissions.length === 0 || enabledPortalsCount === portalPermissions.length}
              onClick={() => void handleBulkTogglePortals(true)}
              className="min-h-[36px] rounded-lg border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-1.5 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {isBn ? 'সব চালু করুন' : 'Enable All'}
            </button>
            <button
              type="button"
              disabled={isBulkUpdating || isLoading || enabledPortalsCount === 0}
              onClick={() => void handleBulkTogglePortals(false)}
              className="min-h-[36px] rounded-lg border border-[var(--pm-border)] bg-[var(--pm-card)] px-3 py-1.5 text-xs font-semibold text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {isBn ? 'সব বন্ধ করুন' : 'Disable All'}
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-5 py-3 border-b border-[var(--pm-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-xl bg-[var(--pm-surface)] p-1 border border-[var(--pm-border)] overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', en: 'All Portals', bn: 'সব পোর্টাল' },
                { id: 'utility', en: 'Utility', bn: 'ইউটিলিটি' },
                { id: 'commerce', en: 'Commerce', bn: 'কমার্স' },
                { id: 'community', en: 'Community', bn: 'কমিউনিটি' },
                { id: 'services', en: 'Services', bn: 'সার্ভিসেস' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPortalFilter(tab.id)}
                className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  portalFilter === tab.id
                    ? 'bg-[var(--pm-card)] text-[var(--pm-text)] shadow-xs'
                    : 'text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
                }`}
              >
                {isBn ? tab.bn : tab.en}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="h-3.5 w-3.5 text-[var(--pm-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={portalSearch}
              onChange={(e) => setPortalSearch(e.target.value)}
              placeholder={isBn ? 'পোর্টাল খুঁজুন...' : 'Filter portals...'}
              aria-label={isBn ? 'পোর্টাল খুঁজুন' : 'Filter portals'}
              className="w-full min-h-[38px] rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] pl-8 pr-8 py-1.5 text-xs text-[var(--pm-text)] placeholder:text-[var(--pm-subtle)] focus:border-[var(--pm-accent)] focus:outline-none"
            />
            {portalSearch && (
              <button
                type="button"
                onClick={() => setPortalSearch('')}
                aria-label={isBn ? 'সার্চ মুছুন' : 'Clear search'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Portal Rows */}
        {isLoading ? (
          <div className="p-5 space-y-3" aria-busy="true">
            <div className="h-14 rounded-xl bg-[var(--pm-surface)] pm-shimmer" />
            <div className="h-14 rounded-xl bg-[var(--pm-surface)] pm-shimmer" />
            <div className="h-14 rounded-xl bg-[var(--pm-surface)] pm-shimmer" />
          </div>
        ) : filteredPortals.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn ? 'কোনো পোর্টাল পাওয়া যায়নি।' : 'No portals match your current filter.'}
            </p>
            {(portalFilter !== 'all' || portalSearch.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  setPortalFilter('all');
                  setPortalSearch('');
                }}
                className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--pm-border)] bg-[var(--pm-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] cursor-pointer"
              >
                {isBn ? 'ফিল্টার রিসেট করুন' : 'Clear filters'}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--pm-border)]">
            {filteredPortals.map((portal) => {
              const busy = updatingPortalId === portal.portalId || isBulkUpdating;
              return (
                <div
                  key={portal.portalId}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--pm-surface)]/50 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        portal.allowed
                          ? 'bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]'
                          : 'bg-[var(--pm-surface)] text-[var(--pm-muted)]'
                      }`}
                    >
                      <Globe className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--pm-text)]">
                          {isBn ? portal.portalNameBn : portal.portalNameEn}
                        </span>
                        <span className="text-xs text-[var(--pm-muted)]" aria-hidden="true">·</span>
                        <span className="text-xs font-mono text-[var(--pm-muted)]">
                          {portal.portalId}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--pm-muted)] leading-relaxed">
                        {isBn ? portal.descriptionBn : portal.descriptionEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 shrink-0">
                    <select
                      aria-label={`Preferred AI provider for ${portal.portalNameEn}`}
                      value={portal.preferredProvider}
                      disabled={busy || !portal.allowed}
                      onChange={(e) =>
                        void handleChangePortalProvider(
                          portal,
                          e.target.value as AiPreferredProvider
                        )
                      }
                      className="min-h-[36px] rounded-xl border border-[var(--pm-border)] bg-[var(--pm-input)] px-2.5 py-1 text-xs font-medium text-[var(--pm-text)] disabled:opacity-50 focus:border-[var(--pm-accent)] focus:outline-none"
                    >
                      <option value="auto">{isBn ? 'স্বয়ংক্রিয় (Auto)' : 'Auto (Active Key)'}</option>
                      <option value="gemini">Google Gemini</option>
                      <option value="openai">OpenAI ChatGPT</option>
                      <option value="anthropic">Anthropic Claude</option>
                    </select>

                    <span
                      className={`min-w-[4.75rem] text-right text-xs font-semibold whitespace-nowrap ${
                        portal.allowed ? 'text-[var(--pm-success)]' : 'text-[var(--pm-muted)]'
                      }`}
                    >
                      {portal.allowed
                        ? isBn
                          ? 'অনুমোদিত'
                          : 'Enabled'
                        : isBn
                        ? 'বন্ধ'
                        : 'Disabled'}
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={portal.allowed}
                      aria-label={`Toggle AI access for ${portal.portalNameEn}`}
                      disabled={busy}
                      onClick={() => void handleTogglePortal(portal)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pm-accent)] focus-visible:ring-offset-2 ${
                        portal.allowed ? 'bg-[var(--pm-accent)]' : 'bg-[var(--pm-border-strong)]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          portal.allowed ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Gateway Usage Table */}
      {usageSummary.usage.length > 0 && (
        <section className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--pm-border)] bg-[var(--pm-surface)] flex items-center justify-between">
            <h4 className="text-sm font-bold text-[var(--pm-text)]">
              {isBn ? 'সাম্প্রতিক AI ব্যবহারের ইতিহাস' : 'Recent Gateway Activity'}
            </h4>
            <span className="text-xs text-[var(--pm-muted)] font-mono tabular-nums">
              {usageSummary.usage.length} {isBn ? 'টি অনুরোধ' : 'requests'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--pm-border)] text-[var(--pm-muted)] whitespace-nowrap">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">{isBn ? 'পোর্টাল' : 'Portal'}</th>
                  <th className="px-4 py-2.5 font-semibold">{isBn ? 'প্রোভাইডার / মডেল' : 'Provider / Model'}</th>
                  <th className="px-4 py-2.5 font-semibold">{isBn ? 'ফিচার' : 'Feature'}</th>
                  <th className="px-5 py-2.5 font-semibold text-right">{isBn ? 'টোকেন' : 'Tokens'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pm-border)]">
                {usageSummary.usage.slice(0, 8).map((entry) => (
                  <tr key={entry.id} className="hover:bg-[var(--pm-surface)]/50">
                    <td className="px-5 py-2.5 font-mono text-[var(--pm-text)] whitespace-nowrap">{entry.portal_id}</td>
                    <td className="px-4 py-2.5 text-[var(--pm-text)] whitespace-nowrap">
                      {entry.provider_id} · <span className="font-mono text-[var(--pm-muted)]">{entry.model_id}</span>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--pm-muted)]">{entry.feature_name}</td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-[var(--pm-text)] whitespace-nowrap">
                      {(Number(entry.input_tokens || 0) + Number(entry.output_tokens || 0)).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
