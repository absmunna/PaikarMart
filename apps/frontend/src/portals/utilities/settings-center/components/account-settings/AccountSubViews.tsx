import React, { useState, useEffect } from 'react';
import {
  Briefcase,
  Check,
  Clock,
  Copy,
  ExternalLink,
  EyeOff,
  FileText,
  GraduationCap,
  Languages,
  Loader2,
  Mail,
  Moon,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Laptop,
  UserX,
  Download,
  Flag,
  Award,
} from 'lucide-react';
import { User } from '@/types';
import { useAuth, AccountSecurityPanel } from '@/features/auth';
import { syncAuthenticatedProfile } from '@/features/auth/services/authProfileApi';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';

export const EmailAndPhoneSubView: React.FC<{ currentUser: User }> = ({ currentUser }) => {
  const {
    firebaseUser,
    sendEmailVerificationSignal,
    reloadUser,
  } = useAuth();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [refreshingUser, setRefreshingUser] = useState(false);

  const handleSendVerification = async () => {
    setSendingVerification(true);
    setStatusMessage(null);
    try {
      await sendEmailVerificationSignal();
      setStatusMessage({
        text: isBn
          ? 'ভেরিফিকেশন ইমেইল পাঠানো হয়েছে। ইনবক্স যাচাই করে রিফ্রেশ চাপুন।'
          : 'Verification email sent. Check your inbox, then refresh status.',
      });
    } catch (err: any) {
      setStatusMessage({
        text: err?.message || (isBn ? 'ভেরিফিকেশন ইমেইল পাঠানো যায়নি।' : 'Unable to send verification email.'),
        isError: true,
      });
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshingUser(true);
    setStatusMessage(null);
    try {
      await reloadUser();
      setStatusMessage({
        text: isBn ? 'অ্যাকাউন্ট ভেরিফিকেশন স্ট্যাটাস রিফ্রেশ করা হয়েছে।' : 'Account verification status refreshed.',
      });
    } catch (err: any) {
      setStatusMessage({
        text: err?.message || (isBn ? 'রিফ্রেশ করা যায়নি।' : 'Unable to refresh verification status.'),
        isError: true,
      });
    } finally {
      setRefreshingUser(false);
    }
  };

  const emailValue = firebaseUser?.email || currentUser.email || '';
  const phoneValue = firebaseUser?.phoneNumber || currentUser.phone || '';
  const isEmailVerified = Boolean(firebaseUser?.emailVerified);
  const isPhoneVerified = Boolean(firebaseUser?.phoneNumber);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">
          {isBn ? 'ইমেইল ও মোবাইল নম্বর' : 'Email & Phone Management'}
        </h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">
          {isBn
            ? 'আপনার সাইন-ইন ইমেইল, ভেরিফাইড ফোন নম্বর এবং ভেরিফিকেশন অবস্থা পরিচালনা করুন।'
            : 'View your authenticated sign-in email, verified mobile number, and verification status.'}
        </p>
      </div>

      {statusMessage && (
        <div
          role={statusMessage.isError ? 'alert' : 'status'}
          className={`p-3.5 rounded-2xl border text-xs font-semibold ${
            statusMessage.isError
              ? 'bg-[var(--pm-danger-soft)] border-[var(--pm-danger)]/30 text-[var(--pm-danger)]'
              : 'bg-[var(--pm-success-soft)] border-[var(--pm-success)]/30 text-[var(--pm-success)]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Email card */}
      <div className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--pm-text)]">
                {isBn ? 'প্রাইমারি ইমেইল' : 'Primary Email Address'}
              </p>
              <p className="text-sm text-[var(--pm-muted)] break-all mt-0.5">
                {emailValue || (isBn ? 'যুক্ত করা হয়নি' : 'Not connected')}
              </p>
              <p className={`text-xs font-semibold mt-1 ${isEmailVerified ? 'text-[var(--pm-success)]' : 'text-[var(--pm-warning)]'}`}>
                {isEmailVerified
                  ? isBn ? 'ইমেইল ভেরিফাইড' : 'Email verified'
                  : isBn ? 'ইমেইল ভেরিফাইড নয়' : 'Email not verified'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={refreshingUser}
            onClick={() => void handleRefresh()}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingUser ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {!isEmailVerified && emailValue && (
          <div className="pt-2 border-t border-[var(--pm-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-[var(--pm-muted)]">
              {isBn
                ? 'অ্যাকাউন্ট নিরাপত্তা বাড়াতে আপনার ইমেইল ঠিকানা ভেরিফাই করুন।'
                : 'Verify your email address to protect account recovery and seller tools.'}
            </p>
            <button
              type="button"
              disabled={sendingVerification}
              onClick={() => void handleSendVerification()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
            >
              {sendingVerification && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isBn ? 'ভেরিফিকেশন লিংক পাঠান' : 'Send Verification Email'}</span>
            </button>
          </div>
        )}

        <p className="text-xs text-[var(--pm-subtle)] pt-1 border-t border-[var(--pm-border)]">
          {isBn
            ? 'নিরাপত্তার জন্য এখান থেকে সরাসরি প্রাইমারি ইমেইল পরিবর্তন এখনো চালু হয়নি (শীঘ্রই আসছে)।'
            : 'Self-service primary email replacement is coming soon and cannot be changed from this screen yet.'}
        </p>
      </div>

      {/* Phone & sign-in linking */}
      <div className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Phone className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--pm-text)]">
              {isBn ? 'মোবাইল নম্বর' : 'Mobile Number'}
            </p>
            <p className="text-sm text-[var(--pm-muted)] mt-0.5">
              {phoneValue || (isBn ? 'কোনো নম্বর সংরক্ষিত নেই' : 'No phone number saved')}
            </p>
            <p className={`text-xs font-semibold mt-1 ${isPhoneVerified ? 'text-[var(--pm-success)]' : 'text-[var(--pm-muted)]'}`}>
              {isPhoneVerified
                ? isBn ? 'OTP ভেরিফাইড সাইন-ইন নম্বর' : 'OTP verified sign-in phone'
                : phoneValue
                  ? isBn ? 'প্রোফাইল যোগাযোগ নম্বর (OTP লিঙ্ক করা নেই)' : 'Profile contact number (OTP not linked)'
                  : isBn ? 'নিচের নিরাপত্তা প্যানেল থেকে OTP লিঙ্ক করতে পারেন' : 'Link a phone number via OTP below'}
            </p>
          </div>
        </div>

        <AccountSecurityPanel
          onStatusChange={(msg, isError) => setStatusMessage({ text: msg, isError })}
        />
      </div>
    </div>
  );
};

export const ProfessionalInfoSubView: React.FC<{
  currentUser: User;
  onUpdateUser: (updated: User) => void;
}> = ({ currentUser, onUpdateUser }) => {
  const { firebaseUser, refetchProfile } = useAuth();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const [profession, setProfession] = useState(currentUser.profession || '');
  const [education, setEducation] = useState(currentUser.education || '');
  const [skillsInput, setSkillsInput] = useState((currentUser.skills || []).join(', '));
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isSaving) {
      setProfession(currentUser.profession || '');
      setEducation(currentUser.education || '');
      setSkillsInput((currentUser.skills || []).join(', '));
    }
  }, [currentUser.profession, currentUser.education, currentUser.skills, isSaving]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    const parsedSkills = skillsInput
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 20);

    try {
      await syncAuthenticatedProfile({
        name: currentUser.name,
        handle: currentUser.handle,
        location: currentUser.location,
        phone: currentUser.phone,
        profession: profession.trim() || null,
        education: education.trim() || null,
        skills: parsedSkills,
      });

      if (firebaseUser) {
        await refetchProfile().catch(() => undefined);
      }

      onUpdateUser({
        ...currentUser,
        profession: profession.trim() || undefined,
        education: education.trim() || undefined,
        skills: parsedSkills,
      });

      setFeedback({
        type: 'success',
        message: isBn
          ? 'পেশাগত তথ্য ডাটাবেসে সংরক্ষিত হয়েছে।'
          : 'Professional details saved to your account.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || (isBn ? 'সংরক্ষণ ব্যর্থ হয়েছে।' : 'Failed to save professional information.'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">
          {isBn ? 'পেশাগত ও শিক্ষাগত তথ্য' : 'Professional Information'}
        </h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">
          {isBn
            ? 'আপনার পেশা, শিক্ষা এবং দক্ষতা যুক্ত করুন (পোস্টগ্রেস প্রোফাইলে সংরক্ষিত হয়)।'
            : 'Update your occupation, education, and skills stored on your PaikarMart profile.'}
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'bg-[var(--pm-danger-soft)] border-[var(--pm-danger)]/30 text-[var(--pm-danger)]'
              : 'bg-[var(--pm-success-soft)] border-[var(--pm-success)]/30 text-[var(--pm-success)]'
          }`}
        >
          {feedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-blue-500" />
            <span>{isBn ? 'পেশা / বর্তমান কাজ' : 'Occupation / Profession'}</span>
          </label>
          <input
            type="text"
            maxLength={120}
            value={profession}
            onChange={(e) => setProfession(e.target.value)}
            placeholder={isBn ? 'যেমন: পাইকারি ব্যবসায়ী, শিক্ষক, ডিজাইনার' : 'e.g. Wholesale Merchant, Teacher, Designer'}
            className="w-full min-h-11 px-3.5 py-2.5 rounded-xl bg-[var(--pm-input)] border border-[var(--pm-border)] text-sm text-[var(--pm-text)] focus:outline-none focus:border-[var(--pm-accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
            <span>{isBn ? 'শিক্ষাগত যোগ্যতা' : 'Education'}</span>
          </label>
          <input
            type="text"
            maxLength={160}
            value={education}
            onChange={(e) => setEducation(e.target.value)}
            placeholder={isBn ? 'যেমন: ঢাকা বিশ্ববিদ্যালয়' : 'e.g. University of Dhaka'}
            className="w-full min-h-11 px-3.5 py-2.5 rounded-xl bg-[var(--pm-input)] border border-[var(--pm-border)] text-sm text-[var(--pm-text)] focus:outline-none focus:border-[var(--pm-accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[var(--pm-text)] flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-500" />
            <span>{isBn ? 'দক্ষতা (কমা দিয়ে আলাদা করুন, সর্বোচ্চ ২০টি)' : 'Skills (comma separated, max 20)'}</span>
          </label>
          <input
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            placeholder={isBn ? 'সোর্সিং, সাপ্লাই চেইন, ডিজিটাল মার্কেটিং' : 'Wholesale Sourcing, Logistics, Customer Care'}
            className="w-full min-h-11 px-3.5 py-2.5 rounded-xl bg-[var(--pm-input)] border border-[var(--pm-border)] text-sm text-[var(--pm-text)] focus:outline-none focus:border-[var(--pm-accent)]"
          />
        </div>

        <div className="rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] p-3 text-xs text-[var(--pm-muted)]">
          {isBn
            ? 'পেশাগত বায়ো (Professional Bio) এখনো আলাদা ব্যাকএন্ড কলামে সংরক্ষিত হয় না এবং এটি যুক্ত হলে এখানে পাওয়া যাবে।'
            : 'Separate professional bio storage is not connected on the backend yet and will appear here once supported.'}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 px-5 py-2.5 rounded-xl bg-[var(--pm-accent)] hover:bg-[var(--pm-accent-hover)] text-[var(--pm-accent-fg)] text-sm font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isSaving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : (isBn ? 'সংরক্ষণ করুন' : 'Save Changes')}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export const PublicProfileSettingsSubView: React.FC<{
  currentUser: User;
  onOpenPublicProfile: () => void;
}> = ({ currentUser, onOpenPublicProfile }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const [copied, setCopied] = useState(false);

  const normalizedHandle = (currentUser.handle || '').replace(/^@+/, '');
  const publicUrl =
    typeof window !== 'undefined' && normalizedHandle
      ? `${window.location.origin}/u/${encodeURIComponent(normalizedHandle)}`
      : `/u/${normalizedHandle}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be blocked in restricted frames
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">
          {isBn ? 'পাবলিক প্রোফাইল ও প্রিভিউ' : 'Public Profile & Visibility'}
        </h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">
          {isBn
            ? 'আপনার আলাদা পাবলিক প্রোফাইল পেজ দেখুন এবং শেয়ার লিংক কপি করুন।'
            : 'Preview your separate public PaikarMart profile page or copy your shareable handle link.'}
        </p>
      </div>

      <div className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--pm-text)]">
              {isBn ? 'পাবলিক হ্যান্ডেল লিংক' : 'Public Handle Link'}
            </p>
            <p className="text-xs font-mono text-[var(--pm-muted)] truncate mt-0.5">
              {normalizedHandle ? `/u/${normalizedHandle}` : (isBn ? 'হ্যান্ডেল সেট করা নেই' : 'No handle configured')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!normalizedHandle}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-xs font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--pm-success)]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'লিংক কপি' : 'Copy Link')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenPublicProfile}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--pm-accent)] text-[var(--pm-accent-fg)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isBn ? 'পাবলিক প্রোফাইল দেখুন' : 'Open Public Profile'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--pm-border)] flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-[var(--pm-surface)] text-[var(--pm-muted)] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--pm-text)]">
              {isBn ? 'ফিল্ডভিত্তিক ভিজিবিলিটি নিয়ন্ত্রণ শীঘ্রই আসছে' : 'Granular Visibility Controls Coming Soon'}
            </p>
            <p className="text-xs leading-5 text-[var(--pm-muted)] mt-0.5">
              {isBn
                ? 'কোন তথ্য পাবলিক থাকবে বা প্রাইভেট থাকবে তা নির্ধারণের ব্যাকএন্ড সেটিংস এখনো যুক্ত হয়নি। বর্তমানে পাবলিক হ্যান্ডেল কার্ডে শুধু নাম, হ্যান্ডেল, ছবি ও শহর দেখানো হয় (ইমেইল বা ফোন নয়)।'
                : 'Per-field visibility toggles are not connected to a backend privacy preferences API yet. Your zero-PII public handle showcase currently excludes email, phone, and financial records.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AppearanceSubView: React.FC = () => {
  const { themeMode, setThemeMode, presets } = useTheme();
  const { language } = useLanguage();
  const isBn = language === 'bn';

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">
          {isBn ? 'অ্যাপিয়ারেন্স ও থিম' : 'Appearance'}
        </h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">
          {isBn
            ? 'লাইট, ডার্ক বা সিস্টেম মোড বেছে নিন। পরিবর্তন এই ব্রাউজারে সংরক্ষিত থাকে।'
            : 'Choose Light, Dark, or System mode. Preferences save automatically on this device.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {presets
          .filter((p) => ['light', 'dark', 'system'].includes(p.id))
          .map((preset) => {
            const Icon = preset.id === 'light' ? Sun : preset.id === 'system' ? Laptop : Moon;
            const active = themeMode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => setThemeMode(preset.id)}
                className={`min-h-[88px] p-4 rounded-[22px] border text-left transition-all cursor-pointer relative ${
                  active
                    ? 'border-[var(--pm-accent)] bg-[var(--pm-accent-soft)] ring-2 ring-[var(--pm-accent-border)]'
                    : 'border-[var(--pm-border)] bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center border border-black/10"
                    style={{ backgroundColor: preset.bgHex, color: preset.accentHex }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {active && <Check className="w-4 h-4 text-[var(--pm-accent)]" />}
                </div>
                <p className="text-sm font-bold text-[var(--pm-text)]">
                  {isBn ? preset.nameBn : preset.nameEn}
                </p>
                <p className="text-xs text-[var(--pm-muted)] mt-0.5">
                  {isBn ? preset.descBn : preset.descEn}
                </p>
              </button>
            );
          })}
      </div>
    </div>
  );
};

export const LanguageSubView: React.FC = () => {
  const { language, setLanguage } = useLanguage();
  const isBn = language === 'bn';

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">
          {isBn ? 'অ্যাপের ভাষা' : 'Language'}
        </h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">
          {isBn ? 'বাংলা অথবা ইংরেজি ইন্টারফেস নির্বাচন করুন।' : 'Switch between বাংলা and English interface labels.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          {
            code: 'bn' as const,
            title: 'বাংলা',
            subtitle: 'বাংলাদেশ আঞ্চলিক ইন্টারফেস ও ৳ ফরম্যাট',
          },
          {
            code: 'en' as const,
            title: 'English',
            subtitle: 'Universal English interface',
          },
        ].map((lang) => {
          const active = language === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              aria-pressed={active}
              onClick={() => setLanguage(lang.code)}
              className={`min-h-[88px] p-4 rounded-[22px] border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                active
                  ? 'border-[var(--pm-accent)] bg-[var(--pm-accent-soft)] ring-2 ring-[var(--pm-accent-border)]'
                  : 'border-[var(--pm-border)] bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[var(--pm-surface)] text-[var(--pm-accent)] flex items-center justify-center shrink-0">
                  <Languages className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-base font-bold text-[var(--pm-text)]">{lang.title}</p>
                  <p className="text-xs text-[var(--pm-muted)]">{lang.subtitle}</p>
                </div>
              </div>
              {active && <Check className="w-4 h-4 text-[var(--pm-accent)] shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const HonestUnavailableSubView: React.FC<{
  title: string;
  description: string;
  reason: string;
  icon: 'clock' | 'shield' | 'privacy' | 'export' | 'delete' | 'support' | 'apps' | 'legal';
  secondaryAction?: { label: string; onClick: () => void };
}> = ({ title, description, reason, icon, secondaryAction }) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  const IconComponent =
    icon === 'shield'
      ? ShieldCheck
      : icon === 'privacy'
        ? EyeOff
        : icon === 'export'
          ? Download
          : icon === 'delete'
            ? UserX
            : icon === 'support'
              ? Flag
              : icon === 'apps'
                ? Sparkles
                : icon === 'legal'
                  ? FileText
                  : Clock;

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">{title}</h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">{description}</p>
      </div>

      <div
        role="status"
        className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 space-y-4"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-full bg-[var(--pm-surface)] text-[var(--pm-muted)] flex items-center justify-center shrink-0">
            <IconComponent className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-[var(--pm-text)]">
              {isBn ? 'এই সুবিধাটি এখনো চালু হয়নি (Coming Soon)' : 'Not Yet Connected (Coming Soon)'}
            </p>
            <p className="text-sm leading-6 text-[var(--pm-muted)]">{reason}</p>
          </div>
        </div>

        {secondaryAction && (
          <div className="pt-2 border-t border-[var(--pm-border)] flex justify-end">
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] text-xs font-semibold text-[var(--pm-text)] flex items-center gap-2 cursor-pointer"
            >
              <span>{secondaryAction.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
