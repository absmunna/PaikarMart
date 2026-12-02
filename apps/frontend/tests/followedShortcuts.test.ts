import assert from 'node:assert/strict';
import test from 'node:test';
import type { CommerceItem, SocialPost } from '../src/types';
import {
  deriveLiveCatalogShortcuts,
  matchesShortcut,
  toggleFollowedShortcutList,
  type FollowedShortcut,
} from '../src/features/social/hooks/useFollowedShortcuts';

test('toggleFollowedShortcutList adds and removes followed shops, services, creators, and subscriptions', () => {
  const initial: FollowedShortcut[] = [];
  const shopTarget = {
    id: 'store_101',
    name: 'Nativora Organics',
    handle: '@nativora',
    kind: 'shop' as const,
    route: '/store/store_101',
    categoryLabel: 'Grocery',
  };

  const added = toggleFollowedShortcutList(initial, shopTarget);
  assert.equal(added.isNowFollowing, true);
  assert.equal(added.next.length, 1);
  assert.equal(added.next[0].name, 'Nativora Organics');
  assert.ok(matchesShortcut(added.next[0], ['@nativora']));
  assert.ok(matchesShortcut(added.next[0], ['store_101']));

  const removed = toggleFollowedShortcutList(added.next, shopTarget);
  assert.equal(removed.isNowFollowing, false);
  assert.equal(removed.next.length, 0);
});

test('deriveLiveCatalogShortcuts classifies shops, service stores, creators, and subscriptions without duplicates', () => {
  const items: CommerceItem[] = [
    {
      id: 'p1',
      title: 'Organic Honey',
      description: 'Pure honey',
      price: 550,
      type: 'retail',
      category: 'Grocery',
      imageUrl: 'https://example.com/honey.jpg',
      storeName: 'Nativora Foods',
      storeId: 'store_nativora',
      storeHandle: 'nativorafoods',
      rating: 4.8,
      reviewsCount: 12,
      deliveryEta: '1-2 days',
      inStock: true,
    },
    {
      id: 'p2',
      title: 'AC Servicing',
      description: 'Home AC repair',
      price: 1200,
      type: 'service',
      category: 'Home Repair',
      imageUrl: 'https://example.com/ac.jpg',
      storeName: 'Dhaka Fixers',
      storeId: 'srv_dhakafix',
      rating: 4.9,
      reviewsCount: 30,
      deliveryEta: '2 hrs',
      inStock: true,
    },
    {
      id: 'p3',
      title: 'Mustard Oil',
      description: 'Cold pressed',
      price: 380,
      type: 'retail',
      category: 'Grocery',
      imageUrl: 'https://example.com/oil.jpg',
      storeName: 'Nativora Foods',
      storeId: 'store_nativora',
      storeHandle: 'nativorafoods',
      rating: 4.7,
      reviewsCount: 8,
      deliveryEta: '1-2 days',
      inStock: true,
    },
  ];

  const posts: SocialPost[] = [
    {
      id: 'post_1',
      authorId: 'creator_1',
      authorName: 'Tech Review BD',
      authorHandle: '@techreviewbd',
      authorAvatar: 'https://example.com/avatar1.jpg',
      content: 'Weekly wholesale electronics breakdown',
      timestamp: '1h',
      reactionsCount: { like: 10, love: 2, care: 0 },
      comments: [],
      sharesCount: 0,
    },
    {
      id: 'post_2',
      authorId: 'sub_1',
      authorName: 'B2B Trade Digest',
      authorHandle: '@b2bdigest',
      authorAvatar: 'https://example.com/avatar2.jpg',
      content: 'Monthly supplier directory membership',
      contentType: 'news_article',
      timestamp: '2h',
      reactionsCount: { like: 5, love: 1, care: 0 },
      comments: [],
      sharesCount: 0,
    },
  ];

  const shortcuts = deriveLiveCatalogShortcuts(items, posts, 10);
  assert.equal(shortcuts.length, 4);
  assert.equal(shortcuts[0].kind, 'shop');
  assert.equal(shortcuts[0].route, '/store/store_nativora');
  assert.equal(shortcuts[1].kind, 'service');
  assert.equal(shortcuts[1].route, '/store/srv_dhakafix');
  assert.equal(shortcuts[2].kind, 'creator');
  assert.equal(shortcuts[2].route, '/u/techreviewbd');
  assert.equal(shortcuts[3].kind, 'subscription');
  assert.equal(shortcuts[3].route, '/u/b2bdigest');
});
