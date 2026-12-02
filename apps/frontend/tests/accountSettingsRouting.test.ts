import assert from 'node:assert/strict';
import test from 'node:test';
import { ROUTE_PATHS } from '../src/shared/constants/routes';
import { PORTAL_TAB_ROUTES, resolveTabFromPath } from '../src/app/router/routeIds';
import {
  VALID_ACCOUNT_SECTIONS,
  buildAccountSectionUrl,
  getAccountSectionMeta,
  resolveAccountSection,
} from '../src/portals/utilities/settings-center/accountSectionRouting';

test('My Account Settings keeps a dedicated /account route separate from /portal/profile and /settings', () => {
  assert.equal(ROUTE_PATHS.ACCOUNT, '/account');
  assert.equal(ROUTE_PATHS.PROFILE, '/portal/profile');
  assert.equal(ROUTE_PATHS.SETTINGS, '/settings');

  assert.equal(PORTAL_TAB_ROUTES.account, '/account');
  assert.equal(PORTAL_TAB_ROUTES.profile, '/portal/profile');
  assert.equal(PORTAL_TAB_ROUTES.settings, '/settings');
});

test('resolveTabFromPath identifies /account and /account/* independently from /settings and /portal/profile', () => {
  assert.equal(resolveTabFromPath('/account'), 'account');
  assert.equal(resolveTabFromPath('/account/'), 'account');
  assert.equal(resolveTabFromPath('/account/personal'), 'account');
  assert.equal(resolveTabFromPath('/account/saved-addresses'), 'account');
  assert.equal(resolveTabFromPath('/settings'), 'settings');
  assert.equal(resolveTabFromPath('/portal/profile'), 'profile');
});

test('resolveAccountSection normalizes canonical keys, kebab-case paths, and friendly aliases', () => {
  assert.equal(resolveAccountSection('personal'), 'personal');
  assert.equal(resolveAccountSection(null, 'saved-addresses'), 'saved_addresses');
  assert.equal(resolveAccountSection('security'), 'security_password');
  assert.equal(resolveAccountSection(null, 'addresses'), 'saved_addresses');
  assert.equal(resolveAccountSection('payments'), 'saved_payments');
  assert.equal(resolveAccountSection('notifications'), 'pref_notifications');
  assert.equal(resolveAccountSection('2fa'), 'security_2fa');
  assert.equal(resolveAccountSection('ai'), 'ai_connections');
  assert.equal(resolveAccountSection('byok'), 'ai_connections');
  assert.equal(resolveAccountSection('saved_payments', 'personal'), 'saved_payments');
  assert.equal(resolveAccountSection('unknown_section_xyz'), 'overview');
  assert.equal(resolveAccountSection(null, null), 'overview');
  assert.ok(VALID_ACCOUNT_SECTIONS.has('ai_connections'));
});

test('buildAccountSectionUrl builds clean canonical URLs and getAccountSectionMeta returns localized labels', () => {
  assert.equal(buildAccountSectionUrl('overview', ROUTE_PATHS.ACCOUNT), '/account');
  assert.equal(
    buildAccountSectionUrl('security_password', ROUTE_PATHS.ACCOUNT),
    '/account?section=security_password'
  );
  assert.equal(
    buildAccountSectionUrl('saved_addresses', ROUTE_PATHS.ACCOUNT),
    '/account?section=saved_addresses'
  );

  const enMeta = getAccountSectionMeta('saved_addresses', false);
  assert.equal(enMeta.label, 'Saved Addresses');
  assert.equal(enMeta.groupLabel, 'Payments & Records');

  const bnMeta = getAccountSectionMeta('security_2fa', true);
  assert.equal(bnMeta.groupLabel, 'নিরাপত্তা');
  assert.ok(bnMeta.label.includes('2FA'));
});
