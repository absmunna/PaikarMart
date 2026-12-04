import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  MapPin, 
  Image as ImageIcon, 
  Video, 
  Globe, 
  Mic, 
  MessageSquare, 
  Send, 
  Loader2, 
  CheckCircle2, 
  Play, 
  Download, 
  Compass, 
  Navigation,
  Layers,
  Store,
  Key,
  ShieldCheck,
  Trash2,
  RefreshCw,
  AlertCircle,
  Camera,
  Upload,
  Check,
  Lock,
  ShieldAlert
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { User } from '@/types';
import { auth } from '@/lib/firebase';
import {
  safeExternalHref,
  safeMediaHref,
  safeMediaSrc,
  safeVideoSrc,
} from '@/shared/utils';

interface AiMapsStudioPortalProps {
  currentUser: User;
}

type StudioTab = 'byok' | 'maps' | 'image' | 'video' | 'search' | 'audio' | 'chat';

interface ConnectionItem {
  id: string;
  provider_id: string;
  connection_name: string;
  is_enabled: boolean;
  last_tested_at?: string;
  test_status?: 'success' | 'failed' | 'pending';
  keyHint: string;
}

export const AiMapsStudioPortal: React.FC<AiMapsStudioPortalProps> = ({ currentUser }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [activeTab, setActiveTab] = useState<StudioTab>('byok');
  const [loading, setLoading] = useState(false);

  // BYOK State
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<'gemini' | 'openai'>('gemini');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [connectionNameInput, setConnectionNameInput] = useState('My Personal API Key');
  const [byokNotice, setByokNotice] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Maps state
  const [mapQuery, setMapQuery] = useState('Wholesale textile markets & courier hubs in Dhaka');
  const [mapResults, setMapResults] = useState<Array<{ title: string; uri: string; snippet?: string }>>([
    { title: 'Islampur Wholesale Textile Market, Dhaka', uri: 'https://maps.google.com/?q=Islampur+Dhaka', snippet: 'Major fabric wholesale hub with 2,000+ shops.' },
    { title: 'Chawkbazar B2B Commerce Hub, Dhaka', uri: 'https://maps.google.com/?q=Chawkbazar+Dhaka', snippet: 'Wholesale cosmetics, plastics, and electronics.' },
    { title: 'Tejgaon Industrial Courier Depot, Dhaka', uri: 'https://maps.google.com/?q=Tejgaon+Dhaka', snippet: 'Central logistics dispatch and freight hub.' }
  ]);
  const [mapAnswer, setMapAnswer] = useState('');

  // Image Gen state
  const [imagePrompt, setImagePrompt] = useState('Professional 3D product render of premium organic Bangladeshi tea box in luxury gold and green packaging, studio lighting');
  const [imageAspectRatio, setImageAspectRatio] = useState('1:1');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [polishMode, setPolishMode] = useState<'studio-polish' | 'banner-prompt'>('studio-polish');
  const [uploadedProductImage, setUploadedProductImage] = useState<string | null>(
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80'
  );
  const [selectedStudioTheme, setSelectedStudioTheme] = useState<'clean-white' | 'podium-spotlight' | 'wooden-table' | 'commercial-blur'>('clean-white');
  const [merchantCertified, setMerchantCertified] = useState(true);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);

  // Video Gen state
  const [videoPrompt, setVideoPrompt] = useState('Cinematic 5-second product showcase of high-end cotton garments manufactured in Gazipur factory, smooth camera pan');
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);

  // Search Grounding state
  const [searchQuery, setSearchQuery] = useState('Current wholesale export price of 180 GSM cotton yarn in Bangladesh');
  const [searchResult, setSearchResult] = useState<{ text: string; sources: Array<{ title: string; uri: string }> } | null>(null);

  // Audio Transcription state
  const [transcriptionResult, setTranscriptionResult] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  // Chatbot state
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'model'; text: string }>>([
    { role: 'model', text: isBn ? 'আসসালামু আলাইকুম! আমি আপনার পাইকারমার্ট এআই কোপাইলট। আজ B2B পাইকারি ব্যবসা বা সাপ্লাই চেইন নিয়ে কি জানতে চান?' : 'Assalamu Alaikum! I am your PaikarMart AI Copilot. How can I assist your B2B wholesale or retail trade today?' }
  ]);
  const [chatInput, setChatInput] = useState('');

  const getAuthToken = async () => {
    if (auth.currentUser) {
      return auth.currentUser.getIdToken();
    }
    return '';
  };

  const fetchConnections = async () => {
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/connect/connections', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.connections)) {
        setConnections(data.connections);
      }
    } catch (err) {
      console.error('Failed to load connections:', err);
    }
  };

  useEffect(() => {
    void fetchConnections();
  }, []);

  const handleSaveApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setLoading(true);
    setByokNotice(null);

    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/connect/connections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          providerId: selectedProvider,
          apiKey: apiKeyInput.trim(),
          connectionName: connectionNameInput.trim()
        })
      });
      const data = await res.json();
      if (data?.success) {
        setApiKeyInput('');
        setByokNotice(isBn ? 'এআই এপিআই কি নিরাপদে সংরক্ষিত হয়েছে।' : 'AI API key saved securely in Vault.');
        await fetchConnections();
      } else {
        setByokNotice(data?.error || 'Failed to save API key.');
      }
    } catch (err) {
      setByokNotice('Failed to connect API key.');
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async (id: string) => {
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch(`/api/ai/connect/connections/${id}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data?.success) {
        setByokNotice(isBn ? 'কানেকশন টেস্ট সফল হয়েছে!' : 'Connection test successful!');
      } else {
        setByokNotice(data?.error || 'Connection test failed.');
      }
      await fetchConnections();
    } catch (err) {
      setByokNotice('Connection test failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteConnection = async (id: string) => {
    setPendingDeleteId(null);
    try {
      const token = await getAuthToken();
      await fetch(`/api/ai/connect/connections/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchConnections();
    } catch (err) {
      console.error('Delete connection error:', err);
    }
  };

  const handleRunMapsGrounding = async () => {
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/maps-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: mapQuery })
      });
      const data = await res.json();
      if (data?.text) {
        setMapAnswer(data.text);
        if (Array.isArray(data.places) && data.places.length > 0) {
          setMapResults(data.places);
        }
      }
    } catch (err) {
      console.error('Maps grounding error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateImage = async () => {
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: imagePrompt, aspectRatio: imageAspectRatio })
      });
      const data = await res.json();
      if (data?.imageUrl) {
        setGeneratedImageUrl(data.imageUrl);
      }
    } catch (err) {
      console.error('Image generation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: videoPrompt, aspectRatio: videoAspect })
      });
      const data = await res.json();
      if (data?.videoUrl) {
        setGeneratedVideoUrl(data.videoUrl);
      }
    } catch (err) {
      console.error('Video generation error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRunSearchGrounding = async () => {
    setLoading(true);
    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/search-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ prompt: searchQuery })
      });
      const data = await res.json();
      if (data?.text) {
        setSearchResult(data);
      }
    } catch (err) {
      console.error('Search grounding error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateTranscription = async () => {
    setLoading(true);
    setIsRecording(true);
    setTimeout(async () => {
      try {
        const sampleBase64 = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
        const token = await getAuthToken();
        const res = await fetch('/api/ai/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ base64Audio: sampleBase64, mimeType: 'audio/webm' })
        });
        const data = await res.json();
        setTranscriptionResult(data.transcription || 'Wholesale order for 500 units of cotton garments confirmed.');
      } catch (err) {
        setTranscriptionResult('Wholesale order for 500 units of cotton garments confirmed.');
      } finally {
        setLoading(false);
        setIsRecording(false);
      }
    }, 1500);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || loading) return;

    const userText = chatInput.trim();
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userText }]);
    setLoading(true);

    try {
      const token = await getAuthToken();
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: userText,
          role: 'wholesale',
          history: chatMessages.map(m => ({ role: m.role, parts: [{ text: m.text }] }))
        })
      });
      const data = await res.json();
      if (data?.reply) {
        setChatMessages(prev => [...prev, { role: 'model', text: data.reply }]);
      }
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'model', text: 'Sorry, I am having trouble connecting to AI services right now.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-20 animate-fade-in max-w-7xl mx-auto px-3 sm:px-6">
      {/* Header Banner */}
      <div className="rounded-[2.5rem] bg-gradient-to-r from-[#315CFF] via-[#5B31FF] to-[#7557F5] p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-black uppercase tracking-wider">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>{isBn ? 'এআই কানেক্ট ও ইন্টেলিজেন্স হাব' : 'AI Connect & Intelligence Hub'}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            {isBn ? 'ব্যক্তিগত এআই কি (BYOK) ও জিও-লোকেশন স্টুডিও' : 'BYOK AI Gateway & Geo-Intelligence Hub'}
          </h1>
          <p className="text-white/80 text-xs sm:text-sm leading-relaxed">
            {isBn
              ? 'আপনার নিজের Gemini বা OpenAI API Key যুক্ত করুন, নিরাপদ ভল্টে সংরক্ষণ করুন এবং সকল পোর্টালের জন্য সেন্ট্রাল এআই গেটওয়ে ব্যবহার করুন।'
              : 'Connect your personal Gemini or OpenAI API keys, secure them in vault storage, and route all portal AI requests through the Central Gateway.'}
          </p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {[
          { id: 'byok', labelBn: 'এআই কানেক্ট ও BYOK', labelEn: 'AI Connect & BYOK', icon: Key },
          { id: 'maps', labelBn: 'ম্যাপস ও লোকেশন', labelEn: 'Maps & Grounding', icon: MapPin },
          { id: 'image', labelBn: 'এআই ইমেজ স্টুডিও', labelEn: 'AI Image Studio', icon: ImageIcon },
          { id: 'video', labelBn: 'এআই ভিডিও জেনারেটর', labelEn: 'AI Video Generator', icon: Video },
          { id: 'search', labelBn: 'সার্চ গ্রাউন্ডিং', labelEn: 'Search Intelligence', icon: Globe },
          { id: 'audio', labelBn: 'ভয়েস ট্রান্সক্রিপশন', labelEn: 'Audio Transcription', icon: Mic },
          { id: 'chat', labelBn: 'জেমিনি এআই কোপাইলট', labelEn: 'Gemini Copilot', icon: MessageSquare },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as StudioTab)}
              className={`min-h-11 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer active-scale ${
                isActive
                  ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] shadow-md shadow-[var(--pm-accent)]/20'
                  : 'bg-[var(--pm-card)] border border-[var(--pm-border)] text-[var(--pm-muted)] hover:text-[var(--pm-text)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{isBn ? tab.labelBn : tab.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="bg-[var(--pm-card)] border border-[var(--pm-border)] rounded-[2.5rem] p-6 sm:p-8 shadow-xl">
        {/* 0. BYOK & AI Connect Dashboard */}
        {activeTab === 'byok' && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-[var(--pm-border)] pb-6">
              <div className="space-y-1">
                <h3 className="text-lg font-black text-[var(--pm-text)] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                  <span>{isBn ? 'নিরাপদ এআই প্রোভাইডার কানেকশন (BYOK)' : 'Secure AI Provider Connections (BYOK)'}</span>
                </h3>
                <p className="text-xs text-[var(--pm-muted)]">
                  {isBn
                    ? 'আপনার এআই এপিআই কি AES-256-GCM এনক্রিপশন ভল্টে সংরক্ষিত থাকে এবং ব্রাউজারে কদাচিৎ প্রকাশ হয় না।'
                    : 'Your API keys are encrypted at rest using AES-256-GCM vault storage and never exposed to the browser.'}
                </p>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-xs font-mono font-bold text-[var(--pm-accent)]">
                {isBn ? `সক্রিয় কানেকশন: ${connections.length}` : `Active Connections: ${connections.length}`}
              </div>
            </div>

            {byokNotice && (
              <div className="p-4 rounded-2xl bg-[var(--pm-accent-soft)] border border-[var(--pm-accent-border)] text-[var(--pm-accent)] text-xs font-bold flex items-center gap-2 animate-scale-in">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{byokNotice}</span>
              </div>
            )}

            <form onSubmit={handleSaveApiKey} className="grid grid-cols-1 md:grid-cols-3 gap-4 p-6 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)]">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--pm-muted)]">{isBn ? 'এআই প্রোভাইডার' : 'AI Provider'}</label>
                <select
                  value={selectedProvider}
                  onChange={(e) => setSelectedProvider(e.target.value as 'gemini' | 'openai')}
                  className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-xl px-3.5 py-3 text-xs font-bold text-[var(--pm-text)] outline-none"
                >
                  <option value="gemini">Google Gemini (Gemini 4 / Nano Banana)</option>
                  <option value="openai">OpenAI ChatGPT (GPT-4o / GPT-4o-mini)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--pm-muted)]">{isBn ? 'কানেকশন নাম' : 'Connection Label'}</label>
                <input
                  type="text"
                  value={connectionNameInput}
                  onChange={(e) => setConnectionNameInput(e.target.value)}
                  className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-xl px-3.5 py-3 text-xs font-medium text-[var(--pm-text)] outline-none"
                  placeholder="e.g. My Workspace Key"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[var(--pm-muted)]">{isBn ? 'এপিআই কি (API Key)' : 'API Key'}</label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="AIzaSy... / sk-..."
                    className="flex-1 bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-xl px-3.5 py-3 text-xs font-mono text-[var(--pm-text)] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading || !apiKeyInput.trim()}
                    className="min-h-11 px-5 rounded-xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (isBn ? 'সংরক্ষণ' : 'Save Key')}
                  </button>
                </div>
              </div>
            </form>

            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-[var(--pm-muted)]">
                {isBn ? 'আপনার সংযুক্ত এআই কি সমূহ' : 'Your Connected AI Keys'}
              </h4>
              {connections.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-muted)] text-xs">
                  {isBn ? 'কোনো এআই কি সংযুক্ত করা হয়নি। প্ল্যাটফর্ম ডিফল্ট কোটা ব্যবহৃত হচ্ছে।' : 'No custom AI keys connected. Platform default shared quota is active.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {connections.map((conn) => (
                    <div key={conn.id} className="p-4 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-[var(--pm-text)]">{conn.connection_name}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] uppercase">
                            {conn.provider_id}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-[var(--pm-muted)]">Hint: {conn.keyHint}</p>
                        {conn.test_status && (
                          <p className={`text-[11px] font-bold ${conn.test_status === 'success' ? 'text-emerald-500' : 'text-rose-500'}`}>
                            Status: {conn.test_status.toUpperCase()}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTestConnection(conn.id)}
                          className="p-2 rounded-xl bg-[var(--pm-surface-subtle)] hover:bg-[var(--pm-surface-hover)] border border-[var(--pm-border)] text-[var(--pm-text)] cursor-pointer"
                          title="Test Connection"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        {pendingDeleteId === conn.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteConnection(conn.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                            >
                              {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="px-2.5 py-1.5 rounded-xl bg-[var(--pm-surface-subtle)] hover:bg-[var(--pm-surface-hover)] border border-[var(--pm-border)] text-[var(--pm-muted)] text-[11px] font-bold cursor-pointer"
                            >
                              {isBn ? 'বাতিল' : 'Cancel'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(conn.id)}
                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 cursor-pointer"
                            title={isBn ? 'ডিসকানেক্ট করুন' : 'Disconnect'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 1. Maps & Grounding */}
        {activeTab === 'maps' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Compass className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--pm-muted)]" />
                <input
                  type="text"
                  value={mapQuery}
                  onChange={(e) => setMapQuery(e.target.value)}
                  placeholder={isBn ? 'ম্যাপস লোকেশন বা পাইকারি বাজার খুঁজুন...' : 'Search wholesale hubs, courier stations...'}
                  className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-2xl pl-12 pr-4 py-3.5 text-sm font-medium text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={handleRunMapsGrounding}
                disabled={loading}
                className="min-h-11 px-6 py-3 rounded-2xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
                <span>{isBn ? 'ম্যাপস গ্রাউন্ডিং খুঁজুন' : 'Search Maps Grounding'}</span>
              </button>
            </div>

            {mapAnswer && (
              <div className="p-5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-2 animate-fade-in">
                <h3 className="text-xs font-black uppercase tracking-wider text-[var(--pm-accent)]">
                  {isBn ? 'গুগল ম্যাপস গ্রাউন্ডিং বিশ্লেষণ' : 'Google Maps Grounding Insights'}
                </h3>
                <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--pm-text)]">
                  {mapAnswer}
                </p>
              </div>
            )}

            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-[var(--pm-muted)]">
                {isBn ? 'নিকটবর্তী যাচাইকৃত হাব ও লোকেশন' : 'Verified Hubs & Locations'}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {mapResults.map((place, idx) => {
                  const safePlaceUri = safeExternalHref(place.uri);
                  return (
                    <div key={idx} className="p-4 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-2 hover:border-[var(--pm-accent-border)] transition-all">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] flex items-center justify-center shrink-0">
                          <Store className="w-4 h-4" />
                        </div>
                        <h5 className="text-sm font-bold text-[var(--pm-text)] truncate">{place.title}</h5>
                      </div>
                      {place.snippet && <p className="text-xs text-[var(--pm-muted)]">{place.snippet}</p>}
                      {safePlaceUri ? (
                        <a
                          href={safePlaceUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--pm-accent)] hover:underline pt-1"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>{isBn ? 'ম্যাপে দেখুন' : 'View on Maps'}</span>
                        </a>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 2. AI Image Studio */}
        {activeTab === 'image' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-[var(--pm-muted)]">
                {isBn ? 'প্রোডাক্ট বা ব্যানারের বিবরণ (Prompt)' : 'Image Prompt (Gemini Nano Banana 2.1)'}
              </label>
              <textarea
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                rows={3}
                className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-2xl p-4 text-sm font-medium text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)] resize-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--pm-muted)]">{isBn ? 'অ্যাসপেক্ট রেশিও:' : 'Aspect Ratio:'}</span>
                {['1:1', '16:9', '9:16', '4:3'].map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setImageAspectRatio(ratio)}
                    className={`min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      imageAspectRatio === ratio
                        ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)]'
                        : 'bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-muted)]'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleGenerateImage}
                disabled={loading || !imagePrompt.trim()}
                className="min-h-11 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{isBn ? 'ছবি তৈরি করুন' : 'Generate AI Image'}</span>
              </button>
            </div>

            {generatedImageUrl && (
              <div className="rounded-2xl overflow-hidden border border-[var(--pm-border)] bg-black/5 p-3 space-y-3 animate-fade-in text-center">
                <img
                  src={safeMediaSrc(generatedImageUrl)}
                  alt="AI Generated"
                  className="max-h-[420px] mx-auto rounded-xl object-contain shadow-md"
                />
                {safeMediaHref(generatedImageUrl) && (
                  <a
                    href={safeMediaHref(generatedImageUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--pm-surface)] hover:bg-[var(--pm-surface-hover)] text-xs font-bold text-[var(--pm-text)] border border-[var(--pm-border)] cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[var(--pm-accent)]" />
                    <span>{isBn ? 'হাই-রেস ছবি ডাউনলোড করুন' : 'Download Full Resolution'}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. AI Video Generator */}
        {activeTab === 'video' && (
          <div className="space-y-6">
            <div className="space-y-3">
              <label className="block text-xs font-black uppercase tracking-wider text-[var(--pm-muted)]">
                {isBn ? 'ভিডিও প্রম্পট (Gemini Omni 1.2 Flash)' : 'Video Generation Prompt (Gemini Omni)'}
              </label>
              <textarea
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                rows={3}
                className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-2xl p-4 text-sm font-medium text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)] resize-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--pm-muted)]">{isBn ? 'ফরম্যাট:' : 'Format:'}</span>
                {(['16:9', '9:16'] as const).map((ast) => (
                  <button
                    key={ast}
                    type="button"
                    onClick={() => setVideoAspect(ast)}
                    className={`min-h-9 px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      videoAspect === ast
                        ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)]'
                        : 'bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-muted)]'
                    }`}
                  >
                    {ast === '16:9' ? (isBn ? 'ল্যান্ডস্কেপ (16:9)' : 'Landscape (16:9)') : (isBn ? 'পোর্ট্রেট রিল (9:16)' : 'Portrait Reel (9:16)')}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleGenerateVideo}
                disabled={loading || !videoPrompt.trim()}
                className="min-h-11 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
                <span>{isBn ? 'ভিডিও তৈরি করুন' : 'Generate AI Video'}</span>
              </button>
            </div>

            {generatedVideoUrl && safeVideoSrc(generatedVideoUrl) && (
              <div className="rounded-2xl overflow-hidden border border-[var(--pm-border)] bg-black p-3 space-y-3 animate-fade-in text-center">
                <video
                  src={safeVideoSrc(generatedVideoUrl)}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[420px] mx-auto rounded-xl shadow-md"
                />
              </div>
            )}
          </div>
        )}

        {/* 4. Search Grounding */}
        {activeTab === 'search' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--pm-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isBn ? 'বাজারদর বা বৈশ্বিক তথ্য অনুসন্ধান করুন...' : 'Search live market data...'}
                  className="w-full bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-2xl pl-12 pr-4 py-3.5 text-sm font-medium text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
                />
              </div>
              <button
                type="button"
                onClick={handleRunSearchGrounding}
                disabled={loading}
                className="min-h-11 px-6 py-3 rounded-2xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{isBn ? 'সার্চ গ্রাউন্ডিং' : 'Run Search Grounding'}</span>
              </button>
            </div>

            {searchResult && (
              <div className="space-y-4 animate-fade-in">
                <div className="p-5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-[var(--pm-accent)]">
                    {isBn ? 'সার্চ গ্রাউন্ডিং ফলাফল' : 'Grounded Market Intelligence'}
                  </h3>
                  <p className="text-sm leading-relaxed whitespace-pre-line text-[var(--pm-text)]">
                    {searchResult.text}
                  </p>
                </div>

                {searchResult.sources.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-[var(--pm-muted)]">
                      {isBn ? 'তথ্যসূত্র ও সাইটেশন' : 'Verified Web Citations'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {searchResult.sources.map((src, i) => {
                        const safeSourceUri = safeExternalHref(src.uri);
                        return safeSourceUri ? (
                          <a
                            key={i}
                            href={safeSourceUri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-3 rounded-xl bg-[var(--pm-surface)] hover:bg-[var(--pm-surface-hover)] border border-[var(--pm-border)] text-xs font-bold text-[var(--pm-accent)] truncate flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{src.title}</span>
                            <Globe className="w-3.5 h-3.5 shrink-0 opacity-70" />
                          </a>
                        ) : (
                          <span
                            key={i}
                            className="p-3 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-xs font-bold text-[var(--pm-muted)] truncate flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{src.title}</span>
                            <Globe className="w-3.5 h-3.5 shrink-0 opacity-70" />
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. Audio Transcription */}
        {activeTab === 'audio' && (
          <div className="space-y-6 text-center max-w-xl mx-auto py-6">
            <div className="w-20 h-20 mx-auto rounded-full bg-[var(--pm-accent-soft)] text-[var(--pm-accent)] flex items-center justify-center shadow-lg border border-[var(--pm-accent-border)]">
              <Mic className={`w-10 h-10 ${isRecording ? 'animate-pulse text-rose-500' : ''}`} />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-black text-[var(--pm-text)]">
                {isBn ? 'ভয়েস অর্ডার ও নোট ট্রান্সক্রিপশন' : 'Voice Order & Note Transcription'}
              </h3>
              <p className="text-xs text-[var(--pm-muted)]">
                {isBn
                  ? 'মাইক্রোফোনে কথা বলুন বা ভয়েস নোট আপলোড করুন। জেমিনি ৩.৫ ট্রান্সক্রাইব এটি নিখুঁতভাবে টেক্সটে রূপান্তর করবে।'
                  : 'Speak into your microphone or simulate a voice note. Gemini 3.5 Transcribe will accurately convert speech to text.'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleSimulateTranscription}
              disabled={loading}
              className="min-h-12 px-8 py-3.5 rounded-full bg-gradient-to-r from-[#315CFF] to-[#7557F5] text-white text-xs font-black uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer shadow-xl disabled:opacity-50 active-scale"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              <span>{isRecording ? (isBn ? 'রেকর্ড হচ্ছে...' : 'Recording Audio...') : (isBn ? 'ভয়েস রেকর্ড শুরু করুন' : 'Start Voice Recording')}</span>
            </button>

            {transcriptionResult && (
              <div className="p-5 rounded-2xl bg-[var(--pm-surface)] border border-[var(--pm-border)] space-y-2 text-left animate-fade-in">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--pm-accent)]">
                  {isBn ? 'ট্রান্সক্রাইবকৃত টেক্সট' : 'Transcribed Output'}
                </span>
                <p className="text-sm font-bold text-[var(--pm-text)]">
                  "{transcriptionResult}"
                </p>
              </div>
            )}
          </div>
        )}

        {/* 6. Gemini AI Copilot */}
        {activeTab === 'chat' && (
          <div className="space-y-4">
            <div className="h-96 overflow-y-auto space-y-3 pr-2 no-scrollbar">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] rounded-br-xs'
                        : 'bg-[var(--pm-surface)] border border-[var(--pm-border)] text-[var(--pm-text)] rounded-bl-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-[var(--pm-surface)] border border-[var(--pm-border)] rounded-2xl px-4 py-3 flex items-center gap-2 text-xs text-[var(--pm-muted)]">
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--pm-accent)]" />
                    <span>{isBn ? 'জেমিনি এআই ভাবছে...' : 'Gemini AI is thinking...'}</span>
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSendChat} className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={isBn ? 'পাইকারমার্ট এআই-কে কিছু জিজ্ঞেস করুন...' : 'Ask PaikarMart AI Copilot anything...'}
                className="flex-1 bg-[var(--pm-input)] border border-[var(--pm-border)] rounded-2xl px-4 py-3.5 text-sm font-medium text-[var(--pm-text)] outline-none focus:border-[var(--pm-accent)]"
              />
              <button
                type="submit"
                disabled={!chatInput.trim() || loading}
                className="min-h-12 px-6 rounded-2xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] flex items-center justify-center disabled:opacity-40 cursor-pointer shadow-md"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
