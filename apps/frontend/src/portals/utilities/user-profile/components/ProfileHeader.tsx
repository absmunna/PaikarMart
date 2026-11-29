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
    <section className="rounded-t-[22px] border border-b-0 border-[var(--pm-border)] bg-[var(--pm-card)] shadow-sm overflow-hidden">
      <div className="relative h-36 overflow-hidden bg-gradient-to-r from-[#315CFF] to-[#7557F5] sm:h-56">
        {coverImage?.trim() ? (
          <img
            src={safeMediaSrc(coverImage, DEFAULT_AVATAR_URL)}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover"
          />
        ) : (
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-gradient-to-r from-[#315CFF] to-[#7557F5]">
            <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent" />
            <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border-[32px] border-white/10" />
            <div className="absolute bottom-6 right-20 h-20 w-20 rounded-full border border-white/20" />
            <span className="absolute right-6 top-5 text-sm font-extrabold tracking-wide text-white/90">PaikarMart</span>
          </div>
        )}
      </div>

      <div className="relative px-4 sm:px-7">
        <div className="absolute -top-12 left-4 z-10 sm:-top-16 sm:left-7 p-1 rounded-full bg-gradient-to-tr from-[#315CFF] via-[#7557F5] to-pink-500 shadow-xl">
          <img
            src={safeMediaSrc(avatar, DEFAULT_AVATAR_URL)}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="h-24 w-24 rounded-full border-4 border-[var(--pm-card)] bg-[var(--pm-card)] object-cover sm:h-32 sm:w-32"
          />
        </div>

        <div className="border-b border-[var(--pm-border)] pb-4 pt-16 sm:min-h-[5.5rem] sm:pl-44 sm:pt-4">
          <div className="min-w-0 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="break-words text-2xl font-black text-[var(--pm-text)] sm:text-3xl tracking-tight">{displayName}</h1>
              {verifiedLabel && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pm-success-soft)] px-2.5 py-1 text-xs font-bold text-[var(--pm-success)]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>{verifiedLabel}</span>
                </span>
              )}
              {badge}
            </div>
            {(handle || location) && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-[var(--pm-muted)] sm:justify-start">
                {handle && <span className="font-bold text-[#315CFF]">{handle}</span>}
                {handle && location && <span aria-hidden="true">·</span>}
                {location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {location}
                  </span>
                )}
              </div>
            )}
            {secondaryMeta && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-[var(--pm-muted)] sm:justify-start">
                {secondaryMeta}
              </div>
            )}
            {bio && <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-[var(--pm-muted)] sm:mx-0">{bio}</p>}
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-2 sm:flex sm:justify-end">{actions}</div>
        </div>
        <div className="min-h-12">{stats}</div>
      </div>
    </section>

    <div className="sticky top-14 z-30 -mt-2 rounded-b-[22px] border-x border-b border-t border-[var(--pm-border)] bg-[var(--pm-card)]/95 backdrop-blur-xl shadow-sm md:top-16">
      {tabs}
    </div>
    {belowTabs}
  </>
);
