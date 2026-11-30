import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Key, 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  Trash2, 
  RefreshCw, 
  Cpu, 
  ExternalLink, 
  Eye, 
  EyeOff, 
  HelpCircle,
  Camera,
  Layers,
  Search,
  MapPin,
  Mic,
  MessageSquareQuote
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Link } from 'react-router-dom';

interface AiConnection {
  id: string;
  provider_id: string;
  label: string;
  scope: string;
  status: string;
  key_hint: string;
  created_at: string;
}

export const AiConnectSettingsPage: React.FC = () => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [connections, setConnections] = useState<AiConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Form state
  const [providerId, setProviderId] = useState<'google-gemini' | 'openai'>('google-gemini');
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [scope, setScope] = useState<'personal' | 'business'>('personal');
  const [showKey, setShowKey] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const fetchConnections = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ai/connect/connections', {
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        setConnections(data.connections || []);
      }
    } catch (err: any) {
      console.warn('Could not fetch AI connections:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConnections();
  }, []);

  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setError(isBn ? 'অনুগ্রহ করে একটি বৈধ API Key প্রদান করুন।' : 'Please enter a valid API Key.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/ai/connect/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          label: label.trim() || (providerId === 'google-gemini' ? 'My Google Gemini Key' : 'My OpenAI Key'),
          apiKey: apiKey.trim(),
          scope
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save connection');
      }

      setActionSuccess(isBn ? 'AI প্রোভাইডার সফলভাবে যুক্ত ও ভল্টে এনক্রিপ্ট করা হয়েছে!' : 'AI Provider connected and encrypted in vault!');
      setApiKey('');
      setLabel('');
      fetchConnections();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Error connecting AI provider');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTestConnection = async (connId: string) => {
    setTestingId(connId);
    setError(null);
    try {
      const res = await fetch(`/api/ai/connect/connections/${connId}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(isBn ? 'কানেকশন সফল! API Key সঠিকভাবে কাজ করছে।' : 'Connection test passed! Key is operational.');
        fetchConnections();
      } else {
        setError(data.error || 'Connection test failed');
      }
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Error testing connection');
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteConnection = async (connId: string) => {
    if (!window.confirm(isBn ? 'আপনি কি নিশ্চিত যে এই সংযোগটি বাতিল করতে চান?' : 'Are you sure you want to disconnect this AI key?')) {
      return;
    }
    try {
      const res = await fetch(`/api/ai/connect/connections/${connId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setConnections((prev) => prev.filter((c) => c.id !== connId));
        setActionSuccess(isBn ? 'সংযোগটি সফলভাবে মুছে ফেলা হয়েছে।' : 'Connection removed successfully.');
        setTimeout(() => setActionSuccess(null), 3000);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to delete connection');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-[var(--pm-text)] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-500" />
            {isBn ? 'AI কানেকশন ও ইন্টেলিজেন্স হাব (BYOK)' : 'AI Connect & Intelligence Hub (BYOK)'}
          </h3>
          <p className="mt-1 text-sm text-[var(--pm-muted)]">
            {isBn
              ? 'আপনার নিজস্ব Google Gemini অথবা OpenAI ChatGPT কী সংযুক্ত করুন এবং প্ল্যাটফর্মের সব AI ফিচার নিরাপদ কোটায় ব্যবহার করুন।'
              : 'Bring Your Own Key (BYOK) for Google Gemini or OpenAI. Encrypted securely with AES-256-GCM.'}
          </p>
        </div>

        <Link
          to="/portal/ai-studio"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors shrink-0"
        >
          <Cpu className="w-4 h-4" />
          <span>{isBn ? 'AI স্টুডিও পোর্টাল খুলুন' : 'Open AI Studio'}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Quota & Fraud Protection Alerts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Quota Card */}
        <div className="p-4 rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-surface)] space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-500">
            <Layers className="w-4 h-4" />
            <span>{isBn ? 'দৈনিক ফ্রি কোটা ও শিডিউল' : 'Daily Free Quota & Scheduling'}</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--pm-muted)]">
            {isBn
              ? 'প্ল্যাটফর্মের গ্লোবাল API ব্যবহারকারীদের জন্য দৈনিক সর্বোচ্চ ১০ টি রিকোয়েস্ট নির্ধারিত। নিজের BYOK কী যোগ করলে কোনো কোটা সীমাবদ্ধতা থাকবে না এবং সরাসরি আপনার প্রোভাইডারের মাধ্যমে দ্রুত ফলাফল পাবেন।'
              : 'Free platform tier is capped at 10 requests daily (refreshes at 00:00 UTC). Adding your own BYOK key removes limits and bypasses server congestion.'}
          </p>
          <div className="pt-2 flex items-center justify-between text-xs">
            <span className="text-[var(--pm-muted)]">{isBn ? 'আজকের ফ্রি ব্যালেন্স:' : 'Today\'s Free Balance:'}</span>
            <span className="font-mono font-bold text-emerald-500">10 / 10 Requests</span>
          </div>
        </div>

        {/* Anti-Fraud / Product Policy Card */}
        <div className="p-4 rounded-2xl border border-rose-500/20 bg-rose-500/5 dark:bg-rose-500/10 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-500">
            <ShieldCheck className="w-4 h-4" />
            <span>{isBn ? 'মার্চেন্ট ফটো পলিশ ও অ্যান্টি-ফ্রড নীতি' : 'Merchant Photo Polish & Anti-Fraud Policy'}</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--pm-muted)]">
            {isBn
              ? 'ভোক্তা সুরক্ষা নিশ্চিতে অসদুপায় ও প্রতারণা এড়াতে শুধুমাত্র আসল পণ্যের ছবি আপলোড করে স্টুডিও ব্যাকগ্রাউন্ড ও আলো রিফাইন করা যাবে। কোনো অসত্য বা সম্পূর্ণ কাল্পনিক পণ্য AI দিয়ে জেনারেট করা নিষিদ্ধ।'
              : 'To prevent merchant deception, AI studio polish only refines backgrounds and shadows of real uploaded merchandise. Generating synthetic, non-existent products is strictly restricted.'}
          </p>
        </div>
      </div>

      {/* Action Messages */}
      {error && (
        <div className="p-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Connected AI Keys List */}
      <div className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-[var(--pm-text)] flex items-center gap-2">
            <Key className="w-4 h-4 text-violet-500" />
            {isBn ? 'সংযুক্ত AI প্রোভাইডার তালিকা' : 'Active Connected AI Providers'}
          </h4>
          <button
            type="button"
            onClick={fetchConnections}
            disabled={loading}
            className="text-xs text-[var(--pm-muted)] hover:text-[var(--pm-text)] flex items-center gap-1 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {loading ? (
          <div className="py-6 text-center text-xs text-[var(--pm-muted)] flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
            <span>{isBn ? 'সংযোগ লোড হচ্ছে...' : 'Loading connections...'}</span>
          </div>
        ) : connections.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-[var(--pm-border)] rounded-xl p-4">
            <Cpu className="w-8 h-8 text-[var(--pm-muted)] mx-auto mb-2 opacity-50" />
            <p className="text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'কোনো নিজস্ব AI কী যুক্ত করা নেই' : 'No personal AI key connected yet'}
            </p>
            <p className="text-[11px] text-[var(--pm-muted)] mt-1">
              {isBn
                ? 'বর্তমানে প্ল্যাটফর্মের ডিফল্ট ফ্রি টিয়ার সক্রিয় রয়েছে। নিচে থেকে আপনার Gemini বা OpenAI কী যুক্ত করুন।'
                : 'Using PaikarMart default free tier. Add your Gemini or OpenAI API key below.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--pm-border)]">
            {connections.map((conn) => (
              <div key={conn.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-500 shrink-0">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[var(--pm-text)]">{conn.label}</span>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-[var(--pm-surface)] text-[var(--pm-muted)] border border-[var(--pm-border)]">
                        {conn.provider_id}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-semibold">
                        {conn.scope === 'business' ? (isBn ? 'বিজনেস' : 'Business') : (isBn ? 'ব্যক্তিগত' : 'Personal')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs font-mono text-[var(--pm-muted)]">Key: {conn.key_hint}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500 font-medium">
                        <CheckCircle2 className="w-3 h-3" />
                        {isBn ? 'ভল্ট এনক্রিপ্টেড' : 'Vault Encrypted'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(conn.id)}
                    disabled={testingId === conn.id}
                    className="px-3 py-1.5 rounded-lg border border-[var(--pm-border)] hover:bg-[var(--pm-surface)] text-xs font-medium text-[var(--pm-text)] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingId === conn.id ? 'animate-spin text-indigo-500' : ''}`} />
                    <span>{isBn ? 'টেস্ট কানেকশন' : 'Test'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConnection(conn.id)}
                    className="p-1.5 rounded-lg border border-rose-500/20 text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    title={isBn ? 'সংযোগ বাতিল করুন' : 'Disconnect'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add New Connection Form */}
      <form onSubmit={handleSaveConnection} className="rounded-2xl border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 space-y-4">
        <h4 className="text-sm font-bold text-[var(--pm-text)] flex items-center gap-2">
          <Key className="w-4 h-4 text-emerald-500" />
          {isBn ? 'নতুন AI প্রোভাইডার কী যুক্ত করুন' : 'Connect New AI Provider Key'}
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Provider Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'AI প্রোভাইডার নির্বাচন' : 'AI Provider'}
            </label>
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-xs text-[var(--pm-text)] focus:outline-hidden focus:border-indigo-500"
            >
              <option value="google-gemini">Google Gemini (Gemini 2.5 Flash, Nano Banana, Veo, Maps)</option>
              <option value="openai">OpenAI (ChatGPT GPT-4o, DALL-E, Whisper)</option>
            </select>
          </div>

          {/* Scope Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'ব্যবহারের পরিধি (Scope)' : 'Connection Scope'}
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-xs text-[var(--pm-text)] focus:outline-hidden focus:border-indigo-500"
            >
              <option value="personal">{isBn ? 'ব্যক্তিগত অ্যাকাউন্ট (Personal Account)' : 'Personal Account'}</option>
              <option value="business">{isBn ? 'মার্চেন্ট / ব্যবসা ওয়ার্কস্পেস (Business Workspace)' : 'Business Workspace'}</option>
            </select>
          </div>

          {/* Connection Label */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pm-text)]">
              {isBn ? 'কানেকশন নাম বা লেবেল' : 'Connection Label / Alias'}
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={providerId === 'google-gemini' ? 'My Gemini 2.5 Pro Key' : 'Office OpenAI GPT-4o Key'}
              className="w-full px-3 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-xs text-[var(--pm-text)] focus:outline-hidden focus:border-indigo-500"
            />
          </div>

          {/* API Key */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pm-text)] flex items-center justify-between">
              <span>{isBn ? 'API Key (গোপন ভল্টে এনক্রিপ্ট হবে)' : 'API Key (AES-256 Encrypted)'}</span>
              <a
                href={providerId === 'google-gemini' ? 'https://aistudio.google.com/app/apikey' : 'https://platform.openai.com/api-keys'}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-indigo-500 hover:underline flex items-center gap-1"
              >
                <span>{isBn ? 'কী সংগ্রহ করুন' : 'Get Key'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={providerId === 'google-gemini' ? 'AIzaSy...' : 'sk-proj-...'}
                className="w-full px-3 py-2 pr-10 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-xs font-mono text-[var(--pm-text)] focus:outline-hidden focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--pm-muted)] hover:text-[var(--pm-text)] cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Feature Capability Preview */}
        <div className="pt-2 border-t border-[var(--pm-border)]">
          <p className="text-[11px] font-semibold text-[var(--pm-muted)] mb-2">
            {isBn ? 'এই প্রোভাইডারের মাধ্যমে সক্রিয় ফিচারসমূহ:' : 'Supported capabilities with this provider:'}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-[var(--pm-text)]">
            {providerId === 'google-gemini' ? (
              <>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Nano Banana Studio Polish</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Maps Grounding</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-blue-500" />
                  <span>Search Grounding</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-amber-500" />
                  <span>Voice Transcription</span>
                </div>
              </>
            ) : (
              <>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <MessageSquareQuote className="w-3.5 h-3.5 text-emerald-500" />
                  <span>ChatGPT Merchant Copilot</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  <span>DALL-E 3 Image Gen</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-amber-500" />
                  <span>Whisper Voice Transcription</span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--pm-surface)] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-500" />
                  <span>Auto Copywriter</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            <span>{isBn ? 'এনক্রিপ্ট করে সংরক্ষণ করুন' : 'Encrypt & Save in Vault'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
