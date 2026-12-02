import { useCallback, useEffect, useState } from 'react';
import type { CommerceItem, SocialPost } from '@/types';

function toSlugHandle(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export type ShortcutEntityKind = 'shop' | 'service' | 'creator' | 'subscription';

export interface FollowedShortcut {
  id: string;
  name: string;
  handle?: string;
  logoUrl?: string;
  kind: ShortcutEntityKind;
  route: string;
  categoryLabel?: string;
  followedAt: string;
}

export const FOLLOWED_SHORTCUTS_STORAGE_KEY = 'paikarmart_followed_shortcuts_v1';
const FOLLOWED_SHORTCUTS_EVENT = 'pm:followed-shortcuts-updated';
const MAX_FOLLOWED_SHORTCUTS = 40;

function isValidKind(kind: unknown): kind is ShortcutEntityKind {
  return kind === 'shop' || kind === 'service' || kind === 'creator' || kind === 'subscription';
}

export function normalizeShortcutKey(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/^@/, '');
}

function isValidFollowedShortcut(candidate: unknown): candidate is FollowedShortcut {
  if (!candidate || typeof candidate !== 'object') return false;
  const item = candidate as Partial<FollowedShortcut>;
  if (typeof item.id !== 'string' || !item.id.trim()) return false;
  if (typeof item.name !== 'string' || !item.name.trim()) return false;
  if (typeof item.route !== 'string' || !item.route.startsWith('/')) return false;
  if (!isValidKind(item.kind)) return false;
  return true;
}

export function loadFollowedShortcuts(): FollowedShortcut[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FOLLOWED_SHORTCUTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidFollowedShortcut).slice(0, MAX_FOLLOWED_SHORTCUTS);
  } catch {
    return [];
  }
}

export function saveFollowedShortcuts(items: FollowedShortcut[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      FOLLOWED_SHORTCUTS_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_FOLLOWED_SHORTCUTS))
    );
    window.dispatchEvent(new CustomEvent(FOLLOWED_SHORTCUTS_EVENT));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function matchesShortcut(shortcut: FollowedShortcut, keys: Array<string | undefined | null>): boolean {
  const shortcutKeys = new Set(
    [
      normalizeShortcutKey(shortcut.id),
      normalizeShortcutKey(shortcut.handle),
      normalizeShortcutKey(shortcut.name),
      normalizeShortcutKey(shortcut.route),
    ].filter(Boolean)
  );
  return keys.some((key) => {
    const normalized = normalizeShortcutKey(key);
    return normalized ? shortcutKeys.has(normalized) : false;
  });
}

export function toggleFollowedShortcutList(
  current: FollowedShortcut[],
  target: Omit<FollowedShortcut, 'followedAt'>,
  matchKeys: Array<string | undefined | null> = []
): { next: FollowedShortcut[]; isNowFollowing: boolean } {
  const keys = [target.id, target.handle, target.route, ...matchKeys];
  const exists = current.some((entry) => matchesShortcut(entry, keys));
  if (exists) {
    return {
      next: current.filter((entry) => !matchesShortcut(entry, keys)),
      isNowFollowing: false,
    };
  }
  const entry: FollowedShortcut = {
    ...target,
    followedAt: new Date().toISOString(),
  };
  return {
    next: [entry, ...current.filter((item) => item.id !== entry.id)].slice(0, MAX_FOLLOWED_SHORTCUTS),
    isNowFollowing: true,
  };
}

export function deriveLiveCatalogShortcuts(
  commerceItems: CommerceItem[] = [],
  posts: SocialPost[] = [],
  limit = 12
): Omit<FollowedShortcut, 'followedAt'>[] {
  const seenKeys = new Set<string>();
  const results: Omit<FollowedShortcut, 'followedAt'>[] = [];

  for (const item of commerceItems) {
    if (results.length >= limit) break;
    if (!item.storeName?.trim()) continue;
    const slug = toSlugHandle(item.storeHandle || item.storeName);
    const id = item.storeId?.trim() || slug;
    const dedupeKey = normalizeShortcutKey(slug || id);
    if (!dedupeKey || seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const isService = item.type === 'service' || item.type === 'rides';
    results.push({
      id,
      name: item.storeName.trim(),
      handle: item.storeHandle || slug,
      logoUrl: item.imageUrl,
      kind: isService ? 'service' : 'shop',
      route: item.storeId
        ? `/store/${encodeURIComponent(item.storeId)}`
        : `/u/${encodeURIComponent(slug)}`,
      categoryLabel: item.category || (isService ? 'Service Store' : 'Shop'),
    });
  }

  for (const post of posts) {
    if (results.length >= limit) break;
    if (!post.authorName?.trim()) continue;
    const slug = toSlugHandle(post.authorHandle || post.authorName);
    const dedupeKey = normalizeShortcutKey(slug || post.authorId);
    if (!dedupeKey || seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const isSubscription =
      post.contentType === 'news_article' || post.contentType === 'blog_article';
    results.push({
      id: post.authorId || slug,
      name: post.authorName.trim(),
      handle: post.authorHandle || slug,
      logoUrl: post.authorAvatar,
      kind: isSubscription ? 'subscription' : 'creator',
      route: `/u/${encodeURIComponent(slug)}`,
      categoryLabel: isSubscription ? 'Subscription' : 'Creator',
    });
  }

  return results;
}

export function useFollowedShortcuts() {
  const [followedShortcuts, setFollowedShortcuts] = useState<FollowedShortcut[]>(() =>
    loadFollowedShortcuts()
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sync = () => {
      setFollowedShortcuts(loadFollowedShortcuts());
    };
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === FOLLOWED_SHORTCUTS_STORAGE_KEY) {
        sync();
      }
    };
    window.addEventListener(FOLLOWED_SHORTCUTS_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(FOLLOWED_SHORTCUTS_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const isFollowed = useCallback(
    (keys: Array<string | undefined | null>) =>
      followedShortcuts.some((entry) => matchesShortcut(entry, keys)),
    [followedShortcuts]
  );

  const toggleFollow = useCallback(
    (
      target: Omit<FollowedShortcut, 'followedAt'>,
      matchKeys: Array<string | undefined | null> = []
    ): boolean => {
      const current = loadFollowedShortcuts();
      const { next, isNowFollowing } = toggleFollowedShortcutList(current, target, matchKeys);
      setFollowedShortcuts(next);
      saveFollowedShortcuts(next);
      return isNowFollowing;
    },
    []
  );

  const removeFollow = useCallback((id: string) => {
    const current = loadFollowedShortcuts();
    const next = current.filter((item) => item.id !== id);
    setFollowedShortcuts(next);
    saveFollowedShortcuts(next);
  }, []);

  return {
    followedShortcuts,
    isFollowed,
    toggleFollow,
    removeFollow,
  };
}
