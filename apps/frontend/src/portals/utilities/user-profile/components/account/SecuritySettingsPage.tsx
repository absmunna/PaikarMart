import React, { useState } from 'react';
import { Clock, KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { AccountSecurityPanel, useAuth } from '@/features/auth';

export const SecuritySettingsPage: React.FC = () => {
  const { language } = useLanguage();
  const { firebaseUser } = useAuth();
  const isBn = language === 'bn';
  const [statusBanner, setStatusBanner] = useState<{ text: string; isError?: boolean } | null>(null);

  const upcomingOptions = [
    {
      icon: ShieldCheck,
      label: isBn ? 'টু-ফ্যাক্টর অথেনটিকেশন (2FA)' : 'Two-factor authentication (2FA)',
      description: isBn
        ? 'অথেনটিকেটর অ্যাপ বা অতিরিক্ত MFA যাচাই যুক্ত করা।'
        : 'TOTP or SMS multi-factor enrollment check.',
    },
    {
      icon: Clock,
      label: isBn ? 'লগইন অ্যাক্টিভিটি' : 'Login activity history',
      description: isBn
        ? 'সাম্প্রতিক সাইন-ইন তারিখ, সময় ও আইপি ইতিহাস।'
        : 'Recent sign-in timestamps and location logs.',
    },
    {
      icon: Smartphone,
      label: isBn ? 'ট্রাস্টেড ডিভাইস তালিকা' : 'Per-device trusted list',
      description: isBn
        ? 'আলাদা আলাদা ডিভাইস দেখা ও রিমুভ করা।'
        : 'Inspect and revoke individual trusted devices.',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-lg font-bold text-[var(--pm-text)]">
          {isBn ? 'লগইন ও অ্যাকাউন্ট নিরাপত্তা' : 'Login & Account Security'}
        </h3>
        <p className="mt-1 text-sm text-[var(--pm-muted)]">
          {isBn
            ? 'পাসওয়ার্ড পরিবর্তন, Google ও ফোন OTP লিঙ্ক এবং সব সেশন রিভোক এখান থেকে পরিচালনা করুন।'
            : 'Update your account password, manage linked sign-in methods, and revoke active sessions.'}
        </p>
      </div>

      {statusBanner && (
        <div
          role={statusBanner.isError ? 'alert' : 'status'}
          className={`p-3.5 rounded-2xl border text-xs font-semibold ${
            statusBanner.isError
              ? 'bg-[var(--pm-danger-soft)] border-[var(--pm-danger)]/30 text-[var(--pm-danger)]'
              : 'bg-[var(--pm-success-soft)] border-[var(--pm-success)]/30 text-[var(--pm-success)]'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {firebaseUser ? (
        <AccountSecurityPanel
          onStatusChange={(text, isError) => setStatusBanner({ text, isError })}
        />
      ) : (
        <div
          role="status"
          className="flex items-start gap-3 rounded-[var(--pm-premium-card-radius,22px)] border border-[var(--pm-border)] bg-[var(--pm-surface)] p-4"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--pm-accent-soft)] text-[var(--pm-accent)]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--pm-text)]">
              {isBn ? 'নিরাপত্তা সেটিংস দেখতে সাইন-ইন করুন' : 'Sign in required for security controls'}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--pm-muted)]">
              {isBn
                ? 'পাসওয়ার্ড ও লিঙ্ক করা সাইন-ইন মাধ্যম দেখতে আগে অ্যাকাউন্টে লগইন করুন।'
                : 'Sign in with your account to change passwords or revoke active sessions.'}
            </p>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-[var(--pm-premium-card-radius,22px)] border border-[var(--pm-border)] bg-[var(--pm-card)] divide-y divide-[var(--pm-border)]">
        {upcomingOptions.map(({ icon: Icon, label, description }) => (
          <div key={label} className="flex min-h-14 items-center gap-3 p-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--pm-surface)] text-[var(--pm-muted)]">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--pm-text)]">{label}</p>
              <p className="mt-0.5 text-xs leading-4 text-[var(--pm-muted)]">{description}</p>
            </div>
            <span className="shrink-0 text-xs font-medium text-[var(--pm-muted)] whitespace-nowrap">
              {isBn ? 'শীঘ্রই আসছে' : 'Coming Soon'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
