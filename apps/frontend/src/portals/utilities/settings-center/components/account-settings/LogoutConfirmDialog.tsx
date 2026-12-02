import React, { useEffect } from 'react';
import { LogOut, X, Loader2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface LogoutConfirmDialogProps {
  isOpen: boolean;
  isBusy?: boolean;
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}

export const LogoutConfirmDialog: React.FC<LogoutConfirmDialogProps> = ({
  isOpen,
  isBusy = false,
  onConfirm,
  onCancel,
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      onClick={() => {
        if (!isBusy) onCancel();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="pm-logout-dialog-title"
        aria-describedby="pm-logout-dialog-desc"
        className="w-full max-w-sm rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--pm-danger-soft)] text-[var(--pm-danger)] flex items-center justify-center shrink-0">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 id="pm-logout-dialog-title" className="text-base font-bold text-[var(--pm-text)]">
                {isBn ? 'অ্যাকাউন্ট থেকে লগআউট করবেন?' : 'Log out of PaikarMart?'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close dialog'}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[var(--pm-muted)] hover:text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p id="pm-logout-dialog-desc" className="text-sm leading-relaxed text-[var(--pm-muted)]">
          {isBn
            ? 'লগআউট করলে এই ডিভাইস থেকে আপনার বর্তমান সেশন বন্ধ হয়ে যাবে। অ্যাকাউন্ট সেটিংস, অর্ডার বা ওয়ালেট ব্যবহার করতে আবার সাইন ইন করতে হবে।'
            : 'Signing out ends your active session on this browser. You will need to sign in again to manage account settings, orders, or your wallet.'}
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] text-sm font-semibold text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isBn ? 'বাতিল করুন' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onConfirm()}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--pm-danger)] text-white text-sm font-semibold hover:opacity-95 flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-60"
          >
            {isBusy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isBn ? 'হ্যাঁ, লগআউট করুন' : 'Log out'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
