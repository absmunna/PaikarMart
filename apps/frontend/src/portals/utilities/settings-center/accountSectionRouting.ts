export type AccountSectionKey =
  | 'overview'
  | 'personal'
  | 'contact'
  | 'location'
  | 'professional'
  | 'public_profile'
  | 'security_password'
  | 'security_2fa'
  | 'security_activity'
  | 'security_devices'
  | 'pref_notifications'
  | 'pref_appearance'
  | 'pref_language'
  | 'pref_privacy'
  | 'pref_blocked'
  | 'pref_content'
  | 'saved_addresses'
  | 'saved_payments'
  | 'connected_accounts'
  | 'ai_connections'
  | 'authorized_apps'
  | 'report_problem'
  | 'terms'
  | 'privacy_policy'
  | 'download_data'
  | 'deactivate_account'
  | 'delete_account';

export const VALID_ACCOUNT_SECTIONS = new Set<AccountSectionKey>([
  'overview',
  'personal',
  'contact',
  'location',
  'professional',
  'public_profile',
  'security_password',
  'security_2fa',
  'security_activity',
  'security_devices',
  'pref_notifications',
  'pref_appearance',
  'pref_language',
  'pref_privacy',
  'pref_blocked',
  'pref_content',
  'saved_addresses',
  'saved_payments',
  'connected_accounts',
  'ai_connections',
  'authorized_apps',
  'report_problem',
  'terms',
  'privacy_policy',
  'download_data',
  'deactivate_account',
  'delete_account',
]);

const ACCOUNT_SECTION_ALIASES: Record<string, AccountSectionKey> = {
  profile: 'personal',
  personal_info: 'personal',
  personal_information: 'personal',
  email: 'contact',
  phone: 'contact',
  email_phone: 'contact',
  work: 'professional',
  education: 'professional',
  skills: 'professional',
  security: 'security_password',
  password: 'security_password',
  change_password: 'security_password',
  '2fa': 'security_2fa',
  two_factor: 'security_2fa',
  activity: 'security_activity',
  login_activity: 'security_activity',
  devices: 'security_devices',
  sessions: 'security_devices',
  active_sessions: 'security_devices',
  notifications: 'pref_notifications',
  notification_preferences: 'pref_notifications',
  appearance: 'pref_appearance',
  theme: 'pref_appearance',
  language: 'pref_language',
  privacy: 'pref_privacy',
  blocked: 'pref_blocked',
  blocked_users: 'pref_blocked',
  content: 'pref_content',
  content_preferences: 'pref_content',
  addresses: 'saved_addresses',
  address: 'saved_addresses',
  payments: 'saved_payments',
  payment: 'saved_payments',
  payment_methods: 'saved_payments',
  connected: 'connected_accounts',
  linked_accounts: 'connected_accounts',
  ai: 'ai_connections',
  ai_connect: 'ai_connections',
  byok: 'ai_connections',
  apps: 'authorized_apps',
  authorized: 'authorized_apps',
  support: 'report_problem',
  report: 'report_problem',
  legal_terms: 'terms',
  privacy_notice: 'privacy_policy',
  export: 'download_data',
  data_export: 'download_data',
  deactivate: 'deactivate_account',
  delete: 'delete_account',
};

function normalizeRawSectionToken(value?: string | null): string {
  if (!value || typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

export function resolveAccountSection(
  querySection?: string | null,
  pathSection?: string | null
): AccountSectionKey {
  const candidates = [querySection, pathSection];
  for (const candidate of candidates) {
    const normalized = normalizeRawSectionToken(candidate);
    if (!normalized) continue;
    if (VALID_ACCOUNT_SECTIONS.has(normalized as AccountSectionKey)) {
      return normalized as AccountSectionKey;
    }
    if (ACCOUNT_SECTION_ALIASES[normalized]) {
      return ACCOUNT_SECTION_ALIASES[normalized];
    }
  }
  return 'overview';
}

export function buildAccountSectionUrl(section: AccountSectionKey, basePath = '/account'): string {
  if (section === 'overview') return basePath;
  return `${basePath}?section=${encodeURIComponent(section)}`;
}

interface SectionLabelDef {
  groupEn: string;
  groupBn: string;
  labelEn: string;
  labelBn: string;
}

const SECTION_META_MAP: Record<AccountSectionKey, SectionLabelDef> = {
  overview: {
    groupEn: 'Account Center',
    groupBn: 'অ্যাকাউন্ট সেন্টার',
    labelEn: 'My Account Settings',
    labelBn: 'আমার অ্যাকাউন্ট সেটিংস',
  },
  personal: {
    groupEn: 'Account',
    groupBn: 'অ্যাকাউন্ট',
    labelEn: 'Personal Information',
    labelBn: 'ব্যক্তিগত তথ্য',
  },
  contact: {
    groupEn: 'Account',
    groupBn: 'অ্যাকাউন্ট',
    labelEn: 'Email & Phone',
    labelBn: 'ইমেইল ও মোবাইল নম্বর',
  },
  location: {
    groupEn: 'Account',
    groupBn: 'অ্যাকাউন্ট',
    labelEn: 'Location Settings',
    labelBn: 'লোকেশন সেটিংস',
  },
  professional: {
    groupEn: 'Account',
    groupBn: 'অ্যাকাউন্ট',
    labelEn: 'Professional Information',
    labelBn: 'পেশাগত তথ্য',
  },
  public_profile: {
    groupEn: 'Account',
    groupBn: 'অ্যাকাউন্ট',
    labelEn: 'Public Profile',
    labelBn: 'পাবলিক প্রোফাইল',
  },
  security_password: {
    groupEn: 'Security',
    groupBn: 'নিরাপত্তা',
    labelEn: 'Change Password',
    labelBn: 'পাসওয়ার্ড পরিবর্তন',
  },
  security_2fa: {
    groupEn: 'Security',
    groupBn: 'নিরাপত্তা',
    labelEn: 'Two-Factor Authentication',
    labelBn: 'টু-ফ্যাক্টর অথেনটিকেশন (2FA)',
  },
  security_activity: {
    groupEn: 'Security',
    groupBn: 'নিরাপত্তা',
    labelEn: 'Login Activity',
    labelBn: 'লগইন অ্যাক্টিভিটি',
  },
  security_devices: {
    groupEn: 'Security',
    groupBn: 'নিরাপত্তা',
    labelEn: 'Active Sessions & Devices',
    labelBn: 'সক্রিয় সেশন ও ডিভাইস',
  },
  pref_notifications: {
    groupEn: 'Preferences',
    groupBn: 'পছন্দসমূহ',
    labelEn: 'Notification Settings',
    labelBn: 'নোটিফিকেশন সেটিংস',
  },
  pref_appearance: {
    groupEn: 'Preferences',
    groupBn: 'পছন্দসমূহ',
    labelEn: 'Appearance',
    labelBn: 'অ্যাপিয়ারেন্স',
  },
  pref_language: {
    groupEn: 'Preferences',
    groupBn: 'পছন্দসমূহ',
    labelEn: 'Language',
    labelBn: 'ভাষা',
  },
  pref_privacy: {
    groupEn: 'Preferences',
    groupBn: 'পছন্দসমূহ',
    labelEn: 'Privacy Settings',
    labelBn: 'প্রাইভেসি সেটিংস',
  },
  pref_blocked: {
    groupEn: 'Preferences',
    groupBn: 'পছন্দসমূহ',
    labelEn: 'Blocked Users',
    labelBn: 'ব্লক করা ব্যবহারকারী',
  },
  pref_content: {
    groupEn: 'Preferences',
    groupBn: 'পছন্দসমূহ',
    labelEn: 'Content Preferences',
    labelBn: 'কন্টেন্ট পছন্দ',
  },
  saved_addresses: {
    groupEn: 'Payments & Records',
    groupBn: 'পেমেন্ট ও রেকর্ড',
    labelEn: 'Saved Addresses',
    labelBn: 'সংরক্ষিত ঠিকানা',
  },
  saved_payments: {
    groupEn: 'Payments & Records',
    groupBn: 'পেমেন্ট ও রেকর্ড',
    labelEn: 'Saved Payment Methods',
    labelBn: 'সংরক্ষিত পেমেন্ট মাধ্যম',
  },
  connected_accounts: {
    groupEn: 'Connected Accounts',
    groupBn: 'সংযুক্ত অ্যাকাউন্ট',
    labelEn: 'Connected & Linked Accounts',
    labelBn: 'সংযুক্ত অ্যাকাউন্ট',
  },
  ai_connections: {
    groupEn: 'Connected Accounts',
    groupBn: 'সংযুক্ত অ্যাকাউন্ট',
    labelEn: 'AI Connections (BYOK)',
    labelBn: 'AI কানেকশন (BYOK)',
  },
  authorized_apps: {
    groupEn: 'Connected Accounts',
    groupBn: 'সংযুক্ত অ্যাকাউন্ট',
    labelEn: 'Authorized Applications',
    labelBn: 'অনুমোদিত অ্যাপ্লিকেশন',
  },
  report_problem: {
    groupEn: 'Support & Management',
    groupBn: 'সাহায্য ও ব্যবস্থাপনা',
    labelEn: 'Report a Problem',
    labelBn: 'সমস্যা রিপোর্ট করুন',
  },
  terms: {
    groupEn: 'Support & Management',
    groupBn: 'সাহায্য ও ব্যবস্থাপনা',
    labelEn: 'Terms & Conditions',
    labelBn: 'শর্তাবলী',
  },
  privacy_policy: {
    groupEn: 'Support & Management',
    groupBn: 'সাহায্য ও ব্যবস্থাপনা',
    labelEn: 'Privacy Policy',
    labelBn: 'গোপনীয়তা নীতি',
  },
  download_data: {
    groupEn: 'Support & Management',
    groupBn: 'সাহায্য ও ব্যবস্থাপনা',
    labelEn: 'Download My Data',
    labelBn: 'আমার ডেটা ডাউনলোড করুন',
  },
  deactivate_account: {
    groupEn: 'Support & Management',
    groupBn: 'সাহায্য ও ব্যবস্থাপনা',
    labelEn: 'Deactivate Account',
    labelBn: 'অ্যাকাউন্ট ডিঅ্যাক্টিভেট করুন',
  },
  delete_account: {
    groupEn: 'Support & Management',
    groupBn: 'সাহায্য ও ব্যবস্থাপনা',
    labelEn: 'Delete Account',
    labelBn: 'অ্যাকাউন্ট ডিলিট করুন',
  },
};

export function getAccountSectionMeta(
  section: AccountSectionKey,
  isBn: boolean
): { groupLabel: string; label: string } {
  const def = SECTION_META_MAP[section] || SECTION_META_MAP.overview;
  return {
    groupLabel: isBn ? def.groupBn : def.groupEn,
    label: isBn ? def.labelBn : def.labelEn,
  };
}
