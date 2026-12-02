import React from 'react';
import { ChevronRight } from 'lucide-react';

export interface SettingsGroupEntry {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  iconToneClass: string;
  statusText?: string;
  statusTone?: 'neutral' | 'success' | 'warning' | 'muted';
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

interface SettingsGroupCardProps {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  entries: SettingsGroupEntry[];
}

export const SettingsGroupCard: React.FC<SettingsGroupCardProps> = ({
  title,
  icon: GroupIcon,
  iconClassName = 'text-[#315CFF]',
  entries,
}) => {
  const statusClass = (tone?: SettingsGroupEntry['statusTone']) => {
    switch (tone) {
      case 'success':
        return 'text-[var(--pm-success)]';
      case 'warning':
        return 'text-[var(--pm-warning)]';
      case 'muted':
        return 'text-[var(--pm-subtle)]';
      default:
        return 'text-[var(--pm-muted)]';
    }
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center gap-2 px-1">
        {GroupIcon && <GroupIcon className={`w-4 h-4 shrink-0 ${iconClassName}`} />}
        <h2 className="text-sm font-bold text-[var(--pm-text)] tracking-tight">
          {title}
        </h2>
      </div>

      <div className="overflow-hidden rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] shadow-[0_2px_10px_rgba(15,23,42,0.03)] divide-y divide-[var(--pm-border)]">
        {entries.map((entry) => {
          const Icon = entry.icon;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={entry.onClick}
              className={`w-full min-h-[60px] px-4 py-3 flex items-center gap-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#315CFF] ${
                entry.disabled
                  ? 'opacity-75 hover:bg-[var(--pm-surface)] cursor-pointer'
                  : 'hover:bg-[var(--pm-card-hover)] cursor-pointer'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${entry.iconToneClass}`}
              >
                <Icon className="w-[18px] h-[18px]" />
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-semibold leading-5 truncate ${
                    entry.danger ? 'text-[var(--pm-danger)]' : 'text-[var(--pm-text)]'
                  }`}
                >
                  {entry.label}
                </p>
                <p className="text-xs leading-4 text-[var(--pm-muted)] line-clamp-1 mt-0.5">
                  {entry.description}
                </p>
              </div>

              {entry.statusText && (
                <span
                  className={`text-xs font-medium whitespace-nowrap shrink-0 ${statusClass(
                    entry.statusTone
                  )}`}
                >
                  {entry.statusText}
                </span>
              )}

              <ChevronRight className="w-4 h-4 text-[var(--pm-subtle)] shrink-0" />
            </button>
          );
        })}
      </div>
    </section>
  );
};
