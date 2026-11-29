import React from 'react';
import { Clock } from 'lucide-react';
import { useTimeRemaining } from '@/shared/utils/useTimeRemaining';
import { useLanguage } from '@/contexts/LanguageContext';

interface ExpiringBadgeProps {
  expiryTimestamp?: string;
  expiresAt?: string;
  postType?: string;
  className?: string;
}

/**
 * Reusable ExpiringBadge component with color coding:
 * - Red (rose-500) for < 1 hour remaining
 * - Yellow (amber-500) for < 24 hours remaining
 * - Gray / Neutral for > 24 hours remaining
 */
export const ExpiringBadge: React.FC<ExpiringBadgeProps> = ({
  expiryTimestamp,
  expiresAt,
  postType = 'story',
  className = '',
}) => {
  const { language } = useLanguage();
  const isBn = language === 'bn';
  const { timeLeftLabel, isExpired, totalSecondsRemaining } = useTimeRemaining(
    expiryTimestamp,
    postType,
    isBn,
    expiresAt
  );

  if (isExpired || !timeLeftLabel) {
    return null;
  }

  // Color coding logic
  let colorClasses = 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
  if (totalSecondsRemaining > 0 && totalSecondsRemaining < 3600) {
    // Less than 1 hour -> Red urgency
    colorClasses = 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30 animate-pulse';
  } else if (totalSecondsRemaining > 0 && totalSecondsRemaining < 24 * 3600) {
    // Less than 24 hours -> Yellow caution
    colorClasses = 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black border tracking-tight ${colorClasses} ${className}`}
      title={isBn ? 'মেয়াদ শেষের সময়' : 'Time remaining until expiration'}
    >
      <Clock className="w-3 h-3 shrink-0" />
      <span>{timeLeftLabel}</span>
    </span>
  );
};
