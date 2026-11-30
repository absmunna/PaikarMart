import React, { ReactNode } from 'react';
import { MapPin, ShieldCheck } from 'lucide-react';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';

interface ProfileHeaderProps {
  displayName: string;
  avatar?: string | null;
  coverImage?: string | null;
  handle?: string;
  location?: string;
  bio?: string;
  verifiedLabel?: string;
  badge?: ReactNode;
  secondaryMeta?: ReactNode;
  actions: ReactNode;
  stats: ReactNode;
  tabs: ReactNode;
  belowTabs?: ReactNode;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  displayName,
  avatar,
  coverImage,
  handle,
  location,
  bio,
  verifiedLabel,
  badge,
  secondaryMeta,
  actions,
  stats,
  tabs,
  belowTabs,
}) => (
  <>
    <section className="rounded-[26px] border border-[var(--pm-border)] bg-[var(--pm-card)] shadow-sm overflow-hidden">
      {/* Banner / Cover */}
      <div className="relative h-28 sm:h-44 overflow-hidden bg-gradient-to-r from-[#315CFF] to-[#7557F5]">
        {coverImage?.trim() ? (
          <img
            src={safeMediaSrc(coverImage, DEFAULT_AVATAR_URL)}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-gradient-to-r from-[#315CFF] to-[#7557F5]">
            <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/25 to-transparent" />
            <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[28px] border-white/10" />
            <div className="absolute bottom-5 right-20 h-20 w-20 rounded-full border border-white/20" />
          </div>
        )}
      </div>

      {/* Identity, Stats, Actions & Tabs */}
      <div className="relative px-4 sm:px-6 pb-1">
        {/* Centered-on-mobile, clean-aligned Avatar with signature gradient ring */}
        <div className="flex justify-center sm:justify-start -mt-12 sm:-mt-14 mb-3">
          <div className="relative inline-block">
            <div className="p-[3px] rounded-full bg-gradient-to-tr from-[#315CFF] via-[#7557F5] to-pink-500 shadow-lg">
              <img
                src={safeMediaSrc(avatar, DEFAULT_AVATAR_URL)}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-24 w-24 sm:h-28 sm:w-28 rounded-full border-[3px] border-[var(--pm-card)] bg-[var(--pm-card)] object-cover"
              />
            </div>
            {verifiedLabel && (
              <span
                title={verifiedLabel}
                className="absolute bottom-1 right-1 w-6 h-6 rounded-full bg-[var(--pm-success)] text-white border-2 border-[var(--pm-card)] flex items-center justify-center shadow-sm"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
            )}
          </div>
        </div>

        {/* Name, Handle, Location, Bio */}
        <div className="text-center sm:text-left space-y-1.5 pb-4">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <h1 className="break-words text-xl sm:text-2xl font-extrabold text-[var(--pm-text)] tracking-tight text-balance">
              {displayName}
            </h1>
            {verifiedLabel && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--pm-success)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{verifiedLabel}</span>
              </span>
            )}
            {badge}
          </div>

          {(handle || location || secondaryMeta) && (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-xs sm:text-sm text-[var(--pm-muted)]">
              {handle && <span className="font-semibold text-[#315CFF]">{handle}</span>}
              {handle && location && <span aria-hidden="true">·</span>}
              {location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>{location}</span>
                </span>
              )}
              {(handle || location) && secondaryMeta && <span aria-hidden="true">·</span>}
              {secondaryMeta}
            </div>
          )}

          {bio && (
            <p className="mx-auto sm:mx-0 max-w-2xl text-xs sm:text-sm leading-relaxed text-[var(--pm-muted)] pt-0.5">
              {bio}
            </p>
          )}
        </div>

        {/* Stats Block */}
        <div className="pb-4">{stats}</div>

        {/* Primary CTA Row */}
        <div className="pb-4">{actions}</div>

        {/* Underline Tabs */}
        <div className="border-t border-[var(--pm-border)] -mx-4 sm:-mx-6 px-4 sm:px-6 bg-[var(--pm-card)]">
          {tabs}
        </div>
      </div>
    </section>

    {belowTabs}
  </>
);
