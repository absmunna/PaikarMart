import React, { useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ExternalLink,
  Plus,
  Search,
  Store,
  Video,
  Wrench,
  X,
} from 'lucide-react';
import { normalizeHandle } from '@paikarmart/shared';
import type { CommerceItem, SocialPost } from '@/types';
import type {
  FollowedShortcut,
  ShortcutEntityKind,
} from '@/features/social/hooks/useFollowedShortcuts';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';

export type QuickViewShortcutCandidate = Omit<FollowedShortcut, 'followedAt'> & {
  followedAt?: string;
};

interface SidebarQuickViewModalProps {
  isOpen: boolean;
  isBn: boolean;
  initialShortcut: QuickViewShortcutCandidate | null;
  followedShortcuts: FollowedShortcut[];
  suggestedShortcuts: QuickViewShortcutCandidate[];
  commerceItems: CommerceItem[];
  posts: SocialPost[];
  isFollowed: (keys: Array<string | undefined | null>) => boolean;
  onToggleFollow: (
    target: Omit<FollowedShortcut, 'followedAt'>,
    matchKeys?: Array<string | undefined | null>
  ) => boolean;
  onOpenRoute: (route: string) => void;
  onClose: () => void;
}

export function getShortcutKindMeta(kind: ShortcutEntityKind, isBn: boolean) {
  switch (kind) {
    case 'service':
      return {
        label: isBn ? 'সার্ভিস স্টোর' : 'Service Store',
        Icon: Wrench,
        toneClass: 'text-emerald-500 bg-emerald-500/12',
      };
    case 'creator':
      return {
        label: isBn ? 'কন্টেন্ট ক্রিয়েটর' : 'Content Creator',
        Icon: Video,
        toneClass: 'text-purple-500 bg-purple-500/12',
      };
    case 'subscription':
      return {
        label: isBn ? 'সাবস্ক্রিপশন পেজ' : 'Subscription Page',
        Icon: BookmarkCheck,
        toneClass: 'text-amber-500 bg-amber-500/12',
      };
    case 'shop':
    default:
      return {
        label: isBn ? 'শপ ও স্টোর' : 'Shop & Store',
        Icon: Store,
        toneClass: 'text-[#315CFF] bg-[#315CFF]/12',
      };
  }
}

export const SidebarQuickViewModal: React.FC<SidebarQuickViewModalProps> = ({
  isOpen,
  isBn,
  initialShortcut,
  followedShortcuts,
  suggestedShortcuts,
  commerceItems,
  posts,
  isFollowed,
  onToggleFollow,
  onOpenRoute,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(initialShortcut?.id || null);
  const [filterKind, setFilterKind] = useState<'all' | 'followed' | ShortcutEntityKind>('all');
  const [query, setQuery] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setSelectedId(initialShortcut?.id || null);
      setQuery('');
      setFilterKind('all');
    }
  }, [isOpen, initialShortcut?.id]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const combinedDirectory = useMemo(() => {
    const map = new Map<string, QuickViewShortcutCandidate>();
    for (const item of followedShortcuts) {
      map.set(item.id, item);
    }
    if (initialShortcut && !map.has(initialShortcut.id)) {
      map.set(initialShortcut.id, initialShortcut);
    }
    for (const item of suggestedShortcuts) {
      if (!map.has(item.id)) {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  }, [followedShortcuts, initialShortcut, suggestedShortcuts]);

  const filteredDirectory = useMemo(() => {
    const q = query.trim().toLowerCase();
    return combinedDirectory.filter((entry) => {
      if (filterKind === 'followed' && !isFollowed([entry.id, entry.handle, entry.route])) {
        return false;
      }
      if (
        filterKind !== 'all' &&
        filterKind !== 'followed' &&
        entry.kind !== filterKind
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        (entry.handle || '').toLowerCase().includes(q) ||
        (entry.categoryLabel || '').toLowerCase().includes(q)
      );
    });
  }, [combinedDirectory, filterKind, isFollowed, query]);

  const activeEntry = useMemo(() => {
    if (selectedId) {
      return combinedDirectory.find((item) => item.id === selectedId) || combinedDirectory[0] || null;
    }
    return initialShortcut || combinedDirectory[0] || null;
  }, [combinedDirectory, initialShortcut, selectedId]);

  const previewItems = useMemo(() => {
    if (!activeEntry) return [];
    const entrySlug = normalizeHandle(activeEntry.handle || activeEntry.name);
    return commerceItems
      .filter((item) => {
        const itemSlug = normalizeHandle(item.storeHandle || item.storeName);
        return (
          item.storeId === activeEntry.id ||
          (entrySlug && itemSlug === entrySlug) ||
          item.storeName.toLowerCase() === activeEntry.name.toLowerCase()
        );
      })
      .slice(0, 4);
  }, [activeEntry, commerceItems]);

  const previewPosts = useMemo(() => {
    if (!activeEntry) return [];
    const entrySlug = normalizeHandle(activeEntry.handle || activeEntry.name);
    return posts
      .filter((post) => {
        const authorSlug = normalizeHandle(post.authorHandle || post.authorName);
        return (
          post.authorId === activeEntry.id ||
          (entrySlug && authorSlug === entrySlug) ||
          post.authorName.toLowerCase() === activeEntry.name.toLowerCase()
        );
      })
      .slice(0, 3);
  }, [activeEntry, posts]);

  if (!isOpen) return null;

  const activeFollowed = activeEntry
    ? isFollowed([activeEntry.id, activeEntry.handle, activeEntry.route])
    : false;
  const activeKindMeta = activeEntry ? getShortcutKindMeta(activeEntry.kind, isBn) : null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isBn ? 'কুইক ভিউ স্টোর ও ক্রিয়েটর কম্পোজার' : 'Quick view entry composer'}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl bg-[var(--pm-card)] text-[var(--pm-text)] border border-[var(--pm-border)] shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--pm-border)] bg-[var(--pm-surface)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-[var(--pm-text)] truncate">
              {isBn ? 'কুইক ভিউ · স্টোর ও ক্রিয়েটর' : 'Quick View · Stores & Creators'}
            </h3>
            <p className="text-[11px] text-[var(--pm-muted)] truncate">
              {isBn
                ? 'ফলো করা শপ, সার্ভিস স্টোর, ক্রিয়েটর ও পেজ দ্রুত দেখুন এবং প্রবেশ করুন'
                : 'Preview and jump into followed shops, service stores, creators, and pages'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close quick view'}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-[var(--pm-border)] bg-[var(--pm-card)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filter Row */}
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--pm-border)] space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--pm-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isBn
                  ? 'স্টোর, সার্ভিস বা ক্রিয়েটর খুঁজুন...'
                  : 'Search followed shops, services, or creators...'
              }
              className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-xs font-medium text-[var(--pm-text)] placeholder:text-[var(--pm-muted)] focus:outline-none focus:border-[#315CFF]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', labelEn: 'All', labelBn: 'সব' },
                { id: 'followed', labelEn: `Following (${followedShortcuts.length})`, labelBn: `ফলোয়িং (${followedShortcuts.length})` },
                { id: 'shop', labelEn: 'Shops', labelBn: 'শপ' },
                { id: 'service', labelEn: 'Services', labelBn: 'সার্ভিস' },
                { id: 'creator', labelEn: 'Creators', labelBn: 'ক্রিয়েটর' },
                { id: 'subscription', labelEn: 'Subscriptions', labelBn: 'সাবস্ক্রিপশন' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterKind(tab.id)}
                aria-pressed={filterKind === tab.id}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filterKind === tab.id
                    ? 'bg-[#315CFF] text-white'
                    : 'bg-[var(--pm-surface)] text-[var(--pm-muted)] hover:text-[var(--pm-text)] border border-[var(--pm-border)]'
                }`}
              >
                {isBn ? tab.labelBn : tab.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[var(--pm-border)]">
          {/* Left Logo Directory */}
          <div className="md:col-span-2 p-3 space-y-1.5 max-h-[240px] md:max-h-none overflow-y-auto">
            {filteredDirectory.length === 0 ? (
              <p className="p-4 text-center text-xs text-[var(--pm-muted)]">
                {isBn ? 'কোনো স্টোর বা ক্রিয়েটর পাওয়া যায়নি।' : 'No matching stores or creators found.'}
              </p>
            ) : (
              filteredDirectory.map((entry) => {
                const KindMeta = getShortcutKindMeta(entry.kind, isBn);
                const KindIcon = KindMeta.Icon;
                const isSelected = activeEntry?.id === entry.id;
                const followed = isFollowed([entry.id, entry.handle, entry.route]);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedId(entry.id)}
                    className={`w-full min-h-[52px] p-2.5 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#315CFF]/10 border border-[#315CFF]/35'
                        : 'bg-[var(--pm-surface)]/60 hover:bg-[var(--pm-card-hover)] border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-[var(--pm-surface)] border border-[var(--pm-border)] shrink-0 flex items-center justify-center">
                        {entry.logoUrl ? (
                          <img
                            src={safeMediaSrc(entry.logoUrl, DEFAULT_AVATAR_URL)}
                            alt={entry.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <KindIcon className="w-4 h-4 text-[var(--pm-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[var(--pm-text)] block truncate">
                          {entry.name}
                        </span>
                        <span className="text-[11px] text-[var(--pm-muted)] block truncate">
                          {KindMeta.label}
                          {followed ? (isBn ? ' · ফলো করা' : ' · Following') : ''}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Quick View Panel */}
          <div className="md:col-span-3 p-4 sm:p-5 space-y-4">
            {activeEntry && activeKindMeta ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[var(--pm-surface)] border border-[var(--pm-border)] shrink-0 flex items-center justify-center">
                      {activeEntry.logoUrl ? (
                        <img
                          src={safeMediaSrc(activeEntry.logoUrl, DEFAULT_AVATAR_URL)}
                          alt={activeEntry.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <activeKindMeta.Icon className="w-6 h-6 text-[var(--pm-muted)]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-base font-extrabold text-[var(--pm-text)] truncate">
                        {activeEntry.name}
                      </h4>
                      <p className="text-xs text-[var(--pm-muted)] truncate">
                        {activeKindMeta.label}
                        {activeEntry.categoryLabel ? ` · ${activeEntry.categoryLabel}` : ''}
                      </p>
                      {activeEntry.handle && (
                        <p className="text-[11px] text-[var(--pm-muted)] truncate mt-0.5">
                          @{activeEntry.handle.replace(/^@/, '')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenRoute(activeEntry.route);
                      onClose();
                    }}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#315CFF] hover:bg-[#274DE0] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>
                      {activeEntry.kind === 'creator'
                        ? isBn
                          ? 'প্রোফাইল দেখুন'
                          : 'Open Creator Page'
                        : isBn
                          ? 'স্টোর ও পেজে যান'
                          : 'Open Storefront'}
                    </span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onToggleFollow({
                        id: activeEntry.id,
                        name: activeEntry.name,
                        handle: activeEntry.handle,
                        logoUrl: activeEntry.logoUrl,
                        kind: activeEntry.kind,
                        route: activeEntry.route,
                        categoryLabel: activeEntry.categoryLabel,
                      })
                    }
                    aria-pressed={activeFollowed}
                    className={`min-h-[44px] px-4 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                      activeFollowed
                        ? 'bg-[var(--pm-surface)] border-[var(--pm-border-strong)] text-[var(--pm-text)] hover:bg-[var(--pm-card-hover)]'
                        : 'bg-[var(--pm-surface)] border-[#315CFF]/35 text-[#315CFF] hover:bg-[#315CFF]/10'
                    }`}
                  >
                    {activeFollowed ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{isBn ? 'ফলো করা' : 'Following'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ফলো করুন' : 'Follow'}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Catalog / Posts Quick Preview */}
                {previewItems.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--pm-border)]">
                    <h5 className="text-xs font-bold text-[var(--pm-muted)]">
                      {isBn ? 'সাম্প্রতিক পণ্য ও সার্ভিস' : 'Recent listings'}
                    </h5>
                    <div className="grid grid-cols-2 gap-2">
                      {previewItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onOpenRoute(
                              item.type === 'service'
                                ? activeEntry.route
                                : `/hub/marketplace/product/${item.id}`
                            );
                            onClose();
                          }}
                          className="p-2 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] hover:border-[#315CFF]/40 flex items-center gap-2 text-left transition-colors cursor-pointer"
                        >
                          <img
                            src={safeMediaSrc(item.imageUrl, DEFAULT_AVATAR_URL)}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover shrink-0 bg-[var(--pm-card)]"
                          />
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-[var(--pm-text)] block truncate">
                              {item.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#315CFF] font-semibold">
                              ৳{item.price.toLocaleString()}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {previewItems.length === 0 && previewPosts.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[var(--pm-border)]">
                    <h5 className="text-xs font-bold text-[var(--pm-muted)]">
                      {isBn ? 'সাম্প্রতিক আপডেট' : 'Recent updates'}
                    </h5>
                    <div className="space-y-2">
                      {previewPosts.map((post) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => {
                            onOpenRoute(activeEntry.route);
                            onClose();
                          }}
                          className="w-full p-2.5 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] hover:border-[#315CFF]/40 text-left transition-colors cursor-pointer"
                        >
                          <p className="text-xs text-[var(--pm-text)] line-clamp-2">
                            {post.content}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {previewItems.length === 0 && previewPosts.length === 0 && (
                  <div className="p-3.5 rounded-xl bg-[var(--pm-surface)] border border-[var(--pm-border)] text-xs text-[var(--pm-muted)]">
                    {isBn
                      ? 'এই স্টোর বা পেজের সব বিস্তারিত দেখতে "স্টোর ও পেজে যান" বাটনে ক্লিক করুন।'
                      : 'Open the storefront or creator page to view all available listings and updates.'}
                  </div>
                )}
              </>
            ) : (
              <div className="py-10 text-center text-xs text-[var(--pm-muted)]">
                {isBn
                  ? 'বাম দিক থেকে একটি স্টোর বা ক্রিয়েটর নির্বাচন করুন।'
                  : 'Select a store, service, or creator from the list.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
