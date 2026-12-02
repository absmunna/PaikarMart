import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Ban,
  Bot,
  ChevronRight,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  HelpCircle,
  Home,
  KeyRound,
  Languages,
  Link2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Palette,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  User as UserIcon,
  UserCheck,
  UserCog,
  UserX,
  Wallet,
  Receipt,
  Briefcase,
  History,
} from 'lucide-react';
import { PortalTab, SettingsSectionId, User } from '@/types';
import { useAuth } from '@/features/auth';
import { AccountSecurityPanel } from '@/features/auth/components/AccountSecurityPanel';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useLocationSettings } from '@/contexts/LocationContext';
import { DEFAULT_AVATAR_URL, safeMediaSrc } from '@/shared/utils';
import { ROUTE_PATHS } from '@/shared/constants/routes';
import {
  PersonalProfilePage,
  SecuritySettingsPage,
  SavedAddressesPage,
  PaymentMethodsPage,
  NotificationPreferencesPage,
} from '@/portals/utilities/user-profile/components/account';
import { LocationPreferences } from '@/portals/utilities/settings-center/components/LocationPreferences';
import { AiConnectionsComponent } from '@/portals/utilities/settings-center/components/AiConnectionsComponent';
import { SettingsGroupCard, SettingsGroupEntry } from '@/portals/utilities/settings-center/components/account-settings/SettingsGroupCard';
import { LogoutConfirmDialog } from '@/portals/utilities/settings-center/components/account-settings/LogoutConfirmDialog';
import {
  AppearanceSubView,
  EmailAndPhoneSubView,
  HonestUnavailableSubView,
  LanguageSubView,
  ProfessionalInfoSubView,
  PublicProfileSettingsSubView,
} from '@/portals/utilities/settings-center/components/account-settings/AccountSubViews';

import {
  type AccountSectionKey,
  buildAccountSectionUrl,
  getAccountSectionMeta,
  resolveAccountSection,
} from '@/portals/utilities/settings-center/accountSectionRouting';

export type { AccountSectionKey };

interface MyAccountSettingsPageProps {
  currentUser: User;
  onUpdateUser: (updated: User) => void;
  onSelectTab: (tab: PortalTab) => void;
  onOpenNotifications: () => void;
  onOpenSettingsPortal: (section?: SettingsSectionId) => void;
  unreadNotificationsCount?: number;
}

export const MyAccountSettingsPage: React.FC<MyAccountSettingsPageProps> = ({
  currentUser,
  onUpdateUser,
  onSelectTab,
  onOpenNotifications,
  onOpenSettingsPortal,
  unreadNotificationsCount = 0,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const routeParams = useParams<{ section?: string }>();
  const [searchParams] = useSearchParams();
  const { firebaseUser, signOut } = useAuth();
  const { themeMode } = useTheme();
  const { language } = useLanguage();
  const { activeLocation } = useLocationSettings();
  const isBn = language === 'bn';

  const activeSection: AccountSectionKey = resolveAccountSection(
    searchParams.get('section'),
    routeParams.section
  );
  const activeSectionMeta = getAccountSectionMeta(activeSection, isBn);

  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [linkedAccountMsg, setLinkedAccountMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  useEffect(() => {
    const canonicalUrl = buildAccountSectionUrl(activeSection, ROUTE_PATHS.ACCOUNT);
    const currentUrl = `${location.pathname}${location.search}`;
    if (currentUrl !== canonicalUrl) {
      navigate(canonicalUrl, { replace: true });
    }
  }, [activeSection, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeSection]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const prevTitle = document.title;
    const baseLabel = isBn ? 'আমার অ্যাকাউন্ট সেটিংস' : 'My Account Settings';
    document.title =
      activeSection === 'overview'
        ? `${baseLabel} | PaikarMart`
        : `${activeSectionMeta.label} · ${baseLabel} | PaikarMart`;
    return () => {
      document.title = prevTitle;
    };
  }, [activeSection, activeSectionMeta.label, isBn]);

  const openSection = (section: AccountSectionKey) => {
    navigate(buildAccountSectionUrl(section, ROUTE_PATHS.ACCOUNT));
  };

  const handleConfirmLogout = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      setIsLogoutOpen(false);
      navigate(ROUTE_PATHS.SOCIAL);
    } finally {
      setIsSigningOut(false);
    }
  };

  const isEmailVerified = Boolean(firebaseUser?.emailVerified);
  const isCitizenVerified = currentUser.personalVerification?.status === 'verified';
  const verificationLabel = isCitizenVerified
    ? isBn ? 'ভেরিফাইড নাগরিক' : 'Verified Citizen'
    : isEmailVerified
      ? isBn ? 'ইমেইল ভেরিফাইড' : 'Email Verified'
      : isBn ? 'ভেরিফাইড নয়' : 'Unverified';

  const themeLabel =
    themeMode === 'dark' || themeMode === 'deepDark' || themeMode === 'greenField'
      ? isBn ? 'ডার্ক' : 'Dark'
      : themeMode === 'system'
        ? isBn ? 'সিস্টেম' : 'System'
        : isBn ? 'লাইট' : 'Light';

  const providerIds = useMemo(
    () => new Set((firebaseUser?.providerData || []).map((p) => p.providerId)),
    [firebaseUser]
  );
  const connectedProviderCount =
    (providerIds.has('password') ? 1 : 0) +
    (providerIds.has('google.com') ? 1 : 0) +
    (providerIds.has('phone') || Boolean(firebaseUser?.phoneNumber) ? 1 : 0);

  const accountEntries: SettingsGroupEntry[] = [
    {
      id: 'personal',
      label: isBn ? 'ব্যক্তিগত তথ্য' : 'Personal Information',
      description: isBn ? 'নাম, প্রোফাইল ছবি, হ্যান্ডেল এবং বিবরণ আপডেট করুন' : 'Update name, profile photo, handle and details',
      icon: UserIcon,
      iconToneClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
      onClick: () => openSection('personal'),
    },
    {
      id: 'contact',
      label: isBn ? 'ইমেইল ও মোবাইল নম্বর' : 'Email & Phone',
      description: isBn ? 'যোগাযোগের তথ্য ও ভেরিফিকেশন অবস্থা দেখুন' : 'Manage contact info and verification status',
      icon: Mail,
      iconToneClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
      statusText: isEmailVerified ? (isBn ? 'ভেরিফাইড' : 'Verified') : (isBn ? 'যাচাই বাকি' : 'Unverified'),
      statusTone: isEmailVerified ? 'success' : 'warning',
      onClick: () => openSection('contact'),
    },
    {
      id: 'location',
      label: isBn ? 'লোকেশন সেটিংস' : 'Location Settings',
      description: activeLocation || currentUser.location || (isBn ? 'পছন্দের ডেলিভারি ও সার্চ এলাকা নির্ধারণ করুন' : 'Country, division, district, upazila & preferred area'),
      icon: MapPin,
      iconToneClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
      onClick: () => openSection('location'),
    },
    {
      id: 'professional',
      label: isBn ? 'পেশাগত তথ্য' : 'Professional Information',
      description: isBn ? 'শিক্ষা, পেশা ও দক্ষতা যুক্ত করুন' : 'Education, occupation and skills',
      icon: Briefcase,
      iconToneClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      onClick: () => openSection('professional'),
    },
    {
      id: 'public_profile',
      label: isBn ? 'পাবলিক প্রোফাইল' : 'Public Profile',
      description: isBn ? 'অন্যরা কী দেখতে পাবে ও পাবলিক প্রিভিউ' : 'Public profile preview and visibility controls',
      icon: Globe,
      iconToneClass: 'bg-purple-500/12 text-purple-600 dark:text-purple-400',
      onClick: () => openSection('public_profile'),
    },
  ];

  const securityEntries: SettingsGroupEntry[] = [
    {
      id: 'security_password',
      label: isBn ? 'পাসওয়ার্ড পরিবর্তন' : 'Change Password',
      description: isBn ? 'আপনার অ্যাকাউন্টের পাসওয়ার্ড আপডেট করুন' : 'Keep your account password secure',
      icon: KeyRound,
      iconToneClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
      onClick: () => openSection('security_password'),
    },
    {
      id: 'security_2fa',
      label: isBn ? 'টু-ফ্যাক্টর অথেনটিকেশন (2FA)' : 'Two-Factor Authentication',
      description: isBn ? 'অতিরিক্ত নিরাপত্তা স্তর যুক্ত করা' : 'Extra sign-in verification check',
      icon: Smartphone,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('security_2fa'),
    },
    {
      id: 'security_activity',
      label: isBn ? 'লগইন অ্যাক্টিভিটি' : 'Login Activity',
      description: isBn ? 'সাম্প্রতিক সাইন-ইন ইতিহাস দেখুন' : 'Review recent account sign-in events',
      icon: History,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('security_activity'),
    },
    {
      id: 'security_devices',
      label: isBn ? 'সক্রিয় সেশন ও ডিভাইস' : 'Manage Devices & Active Sessions',
      description: isBn ? 'সকল ডিভাইস থেকে সেশন রিভোক করুন' : 'Sign out and revoke refresh tokens across devices',
      icon: ShieldCheck,
      iconToneClass: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
      onClick: () => openSection('security_devices'),
    },
  ];

  const preferenceEntries: SettingsGroupEntry[] = [
    {
      id: 'pref_notifications',
      label: isBn ? 'নোটিফিকেশন সেটিংস' : 'Notification Settings',
      description: isBn ? 'কোন ধরনের অ্যালার্ট পাবেন তা নির্ধারণ করুন' : 'Notification preferences & inbox shortcut',
      icon: Bell,
      iconToneClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('pref_notifications'),
    },
    {
      id: 'pref_appearance',
      label: isBn ? 'অ্যাপিয়ারেন্স' : 'Appearance',
      description: isBn ? 'লাইট, ডার্ক অথবা সিস্টেম থিম বেছে নিন' : 'Light, Dark or System display mode',
      icon: Palette,
      iconToneClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
      statusText: themeLabel,
      statusTone: 'neutral',
      onClick: () => openSection('pref_appearance'),
    },
    {
      id: 'pref_language',
      label: isBn ? 'ভাষা' : 'Language',
      description: isBn ? 'পছন্দের ভাষা নির্বাচন করুন' : 'Select বাংলা or English interface',
      icon: Languages,
      iconToneClass: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
      statusText: isBn ? 'বাংলা' : 'English',
      statusTone: 'neutral',
      onClick: () => openSection('pref_language'),
    },
    {
      id: 'pref_privacy',
      label: isBn ? 'প্রাইভেসি সেটিংস' : 'Privacy Settings',
      description: isBn ? 'আপনার ডেটা ও প্রাইভেসি নিয়ন্ত্রণ' : 'Control account data and privacy preferences',
      icon: Shield,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('pref_privacy'),
    },
    {
      id: 'pref_blocked',
      label: isBn ? 'ব্লক করা ব্যবহারকারী' : 'Blocked Users',
      description: isBn ? 'ব্লক লিস্ট পরিচালনা করুন' : 'Manage accounts you have blocked',
      icon: Ban,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('pref_blocked'),
    },
    {
      id: 'pref_content',
      label: isBn ? 'কন্টেন্ট পছন্দ' : 'Content Preferences',
      description: isBn ? 'ফিড ও ক্যাটাগরি পছন্দ নির্ধারণ' : 'Customize feed topics and regional highlights',
      icon: SlidersHorizontal,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('pref_content'),
    },
  ];

  const paymentEntries: SettingsGroupEntry[] = [
    {
      id: 'wallet_balance',
      label: isBn ? 'ওয়ালেট ও ব্যালেন্স' : 'Wallet & Balance',
      description: isBn ? 'BDT ব্যালেন্স, PK কয়েন ও এসক্রো দেখুন' : 'View BDT balance, PK coins and escrow holds',
      icon: Wallet,
      iconToneClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
      onClick: () => onSelectTab('wallet'),
    },
    {
      id: 'saved_payments',
      label: isBn ? 'সংরক্ষিত পেমেন্ট মাধ্যম' : 'Saved Payment Methods',
      description: isBn ? 'কার্ড ও মোবাইল ব্যাংকিং মাধ্যম' : 'Manage cards and mobile banking wallets',
      icon: CreditCard,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('saved_payments'),
    },
    {
      id: 'saved_addresses',
      label: isBn ? 'সংরক্ষিত ঠিকানা' : 'Saved Addresses',
      description: isBn ? 'হোম, অফিস ও ডেলিভারি ঠিকানা পরিচালনা' : 'Manage delivery destinations & default address',
      icon: Home,
      iconToneClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
      onClick: () => openSection('saved_addresses'),
    },
    {
      id: 'transaction_history',
      label: isBn ? 'লেনদেন ও অর্ডার ইতিহাস' : 'Transaction History',
      description: isBn ? 'ওয়ালেট লেজার ও পেমেন্ট রেকর্ড দেখুন' : 'Open wallet ledger and order payment records',
      icon: Receipt,
      iconToneClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
      onClick: () => onSelectTab('wallet'),
    },
  ];

  const connectedEntries: SettingsGroupEntry[] = [
    {
      id: 'connected_accounts',
      label: isBn ? 'সংযুক্ত অ্যাকাউন্ট' : 'Connected & Linked Accounts',
      description: isBn ? 'Google, ফোন OTP এবং ইমেইল লগইন সংযোগ পরিচালনা' : 'Manage Google, Phone OTP and Email sign-in links',
      icon: Link2,
      iconToneClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
      statusText: `${connectedProviderCount}/3`,
      statusTone: 'neutral',
      onClick: () => openSection('connected_accounts'),
    },
    {
      id: 'ai_connections',
      label: isBn ? 'AI কানেকশন (BYOK)' : 'AI Connections & API Keys',
      description: isBn ? 'আপনার নিজস্ব AI API কী ও পোর্টাল পারমিশন' : 'Manage personal AI keys and portal permissions',
      icon: Sparkles,
      iconToneClass: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
      onClick: () => openSection('ai_connections'),
    },
    {
      id: 'authorized_apps',
      label: isBn ? 'অনুমোদিত অ্যাপ্লিকেশন' : 'Authorized Applications',
      description: isBn ? 'তৃতীয় পক্ষের অ্যাপ পারমিশন দেখুন' : 'Review external OAuth applications',
      icon: ShieldAlert,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('authorized_apps'),
    },
  ];

  const supportEntries: SettingsGroupEntry[] = [
    {
      id: 'help_support',
      label: isBn ? 'সাহায্য ও সহায়তা' : 'Help & Support',
      description: isBn ? 'ব্যবহারকারী গাইড ও সাপোর্ট রিসোর্স' : 'Open PaikarMart User Guide and assistance',
      icon: HelpCircle,
      iconToneClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
      onClick: () => onSelectTab('guide'),
    },
    {
      id: 'report_problem',
      label: isBn ? 'সমস্যা রিপোর্ট করুন' : 'Report a Problem',
      description: isBn ? 'বাগ বা প্রযুক্তিগত সমস্যা জানান' : 'Submit an issue or bug report',
      icon: Flag,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('report_problem'),
    },
    {
      id: 'terms',
      label: isBn ? 'শর্তাবলী (Terms & Conditions)' : 'Terms & Conditions',
      description: isBn ? 'প্ল্যাটফর্ম ব্যবহারের নীতিমালা দেখুন' : 'Platform usage terms status',
      icon: FileText,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      onClick: () => openSection('terms'),
    },
    {
      id: 'privacy_policy',
      label: isBn ? 'গোপনীয়তা নীতি (Privacy Policy)' : 'Privacy Policy',
      description: isBn ? 'ডেটা সুরক্ষা ও প্রাইভেসি নীতিমালা' : 'Data handling & privacy policy status',
      icon: Lock,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      onClick: () => openSection('privacy_policy'),
    },
    {
      id: 'download_data',
      label: isBn ? 'আমার ডেটা ডাউনলোড করুন' : 'Download My Data',
      description: isBn ? 'আপনার অ্যাকাউন্ট ডেটার কপি সংগ্রহ' : 'Request an export archive of your account data',
      icon: Download,
      iconToneClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('download_data'),
    },
    {
      id: 'deactivate_account',
      label: isBn ? 'অ্যাকাউন্ট ডিঅ্যাক্টিভেট করুন' : 'Deactivate Account',
      description: isBn ? 'সাময়িকভাবে অ্যাকাউন্ট নিষ্ক্রিয় করুন' : 'Temporarily disable your account profile',
      icon: UserCog,
      iconToneClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('deactivate_account'),
    },
    {
      id: 'delete_account',
      label: isBn ? 'অ্যাকাউন্ট ডিলিট করুন' : 'Delete Account',
      description: isBn ? 'স্থায়ীভাবে অ্যাকাউন্ট ও ডেটা মুছে ফেলুন' : 'Permanently delete your PaikarMart account',
      icon: UserX,
      iconToneClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
      danger: true,
      statusText: isBn ? 'শীঘ্রই আসছে' : 'Coming Soon',
      statusTone: 'muted',
      onClick: () => openSection('delete_account'),
    },
    {
      id: 'logout',
      label: isBn ? 'লগআউট' : 'Logout',
      description: isBn ? 'নিরাপদভাবে বর্তমান সেশন থেকে বের হন' : 'Sign out of your account on this device',
      icon: LogOut,
      iconToneClass: 'bg-[var(--pm-danger-soft)] text-[var(--pm-danger)]',
      danger: true,
      onClick: () => setIsLogoutOpen(true),
    },
  ];

  const renderActiveSubView = () => {
    switch (activeSection) {
      case 'personal':
        return <PersonalProfilePage currentUser={currentUser} onUpdateUser={onUpdateUser} />;
      case 'contact':
        return <EmailAndPhoneSubView currentUser={currentUser} />;
      case 'location':
        return <LocationPreferences />;
      case 'professional':
        return <ProfessionalInfoSubView currentUser={currentUser} onUpdateUser={onUpdateUser} />;
      case 'public_profile':
        return (
          <PublicProfileSettingsSubView
            currentUser={currentUser}
            onOpenPublicProfile={() => onSelectTab('profile')}
          />
        );
      case 'security_password':
      case 'security_devices':
        return <SecuritySettingsPage />;
      case 'security_2fa':
        return (
          <HonestUnavailableSubView
            icon="shield"
            title={isBn ? 'টু-ফ্যাক্টর অথেনটিকেশন (2FA)' : 'Two-Factor Authentication'}
            description={isBn ? 'অতিরিক্ত OTP বা অথেনটিকেটর যাচাইকরণ যুক্ত করা।' : 'Add a second verification step when signing in.'}
            reason={
              isBn
                ? 'Firebase MFA / TOTP এনরোলমেন্ট এখনো এই অ্যাপে সক্রিয় করা হয়নি। এখন আপনার অ্যাকাউন্ট নিরাপদ রাখতে পাসওয়ার্ড পরিবর্তন ও Google/ফোন সাইন-ইন ব্যবহার করুন।'
                : 'TOTP or SMS multi-factor enrollment is not wired to the backend yet. You can manage your password, linked Google/Phone providers, and active sessions under Login & Security.'
            }
            secondaryAction={{
              label: isBn ? 'লগইন ও নিরাপত্তা খুলুন' : 'Open Login & Security',
              onClick: () => openSection('security_password'),
            }}
          />
        );
      case 'security_activity':
        return (
          <HonestUnavailableSubView
            icon="clock"
            title={isBn ? 'লগইন অ্যাক্টিভিটি' : 'Login Activity'}
            description={isBn ? 'সাম্প্রতিক সাইন-ইন ও ডিভাইসের তালিকা।' : 'View recent sign-in timestamps and IP locations.'}
            reason={
              isBn
                ? 'ব্যক্তিগত লগইন হিস্ট্রি API এখনো ডাটাবেসে সংযুক্ত হয়নি। সন্দেহজনক কোনো পরিবর্তন মনে হলে সকল সেশন রিভোক করুন।'
                : 'User-scoped sign-in history logs are not exposed by the backend yet. If you suspect unauthorized access, you can revoke all active sessions immediately.'
            }
            secondaryAction={{
              label: isBn ? 'সব সেশন রিভোক দেখুন' : 'Review Active Sessions',
              onClick: () => openSection('security_devices'),
            }}
          />
        );
      case 'pref_notifications':
        return (
          <div className="space-y-4">
            <NotificationPreferencesPage />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onSelectTab('notifications')}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)] text-xs font-semibold text-[var(--pm-text)] flex items-center gap-2 cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#315CFF]" />
                <span>{isBn ? 'নোটিফিকেশন ইনবক্স খুলুন' : 'Open Notifications Inbox'}</span>
              </button>
            </div>
          </div>
        );
      case 'pref_appearance':
        return <AppearanceSubView />;
      case 'pref_language':
        return <LanguageSubView />;
      case 'pref_privacy':
        return (
          <HonestUnavailableSubView
            icon="privacy"
            title={isBn ? 'প্রাইভেসি সেটিংস' : 'Privacy Settings'}
            description={isBn ? 'অ্যাকাউন্ট প্রাইভেসি ও দৃশ্যমানতা নিয়ন্ত্রণ।' : 'Control account data sharing and discoverability.'}
            reason={
              isBn
                ? 'প্রাইভেসি প্রিফারেন্স সেভ করার ব্যাকএন্ড এন্ডপয়েন্ট এখনো যুক্ত হয়নি। বর্তমানে পাবলিক হ্যান্ডেল প্রোফাইলে ইমেইল, ফোন ও ওয়ালেট তথ্য গোপন রাখা হয়।'
                : 'Account privacy preference storage is not connected to the backend yet. Your public handle card automatically excludes email, phone, and financial records.'
            }
          />
        );
      case 'pref_blocked':
        return (
          <HonestUnavailableSubView
            icon="privacy"
            title={isBn ? 'ব্লক করা ব্যবহারকারী' : 'Blocked Users'}
            description={isBn ? 'আপনি যাদের ব্লক করেছেন তাদের তালিকা।' : 'View and unblock restricted accounts.'}
            reason={
              isBn
                ? 'ব্যবহারকারী ব্লক/আনব্লক করার তালিকা এখনো ব্যাকএন্ডে তৈরি হয়নি।'
                : 'User blocking lists and moderation controls are not connected to a backend endpoint yet.'
            }
          />
        );
      case 'pref_content':
        return (
          <HonestUnavailableSubView
            icon="clock"
            title={isBn ? 'কন্টেন্ট পছন্দ' : 'Content Preferences'}
            description={isBn ? 'ফিড, ভাষা ও আগ্রহ অনুযায়ী সাজানো।' : 'Tune feed categories and regional content filters.'}
            reason={
              isBn
                ? 'ব্যক্তিগত কন্টেন্ট ফিড প্রিফারেন্স এখনো সার্ভারের সাথে সংযুক্ত নয়।'
                : 'Server-persisted content feed preferences are not connected yet.'
            }
          />
        );
      case 'saved_addresses':
        return <SavedAddressesPage />;
      case 'saved_payments':
        return <PaymentMethodsPage />;
      case 'connected_accounts':
        return (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-[var(--pm-text)]">
                {isBn ? 'সংযুক্ত লগইন অ্যাকাউন্ট' : 'Connected Sign-In Accounts'}
              </h3>
              <p className="mt-1 text-sm text-[var(--pm-muted)]">
                {isBn
                  ? 'আপনার PaikarMart অ্যাকাউন্টে সংযুক্ত Google, ফোন OTP ও ইমেইল মাধ্যম পরিচালনা করুন।'
                  : 'Link or unlink Google, Phone OTP, and Email authentication providers on your account.'}
              </p>
            </div>
            {linkedAccountMsg && (
              <div
                role={linkedAccountMsg.isError ? 'alert' : 'status'}
                className={`p-3.5 rounded-2xl border text-xs font-semibold ${
                  linkedAccountMsg.isError
                    ? 'bg-[var(--pm-danger-soft)] border-[var(--pm-danger)]/30 text-[var(--pm-danger)]'
                    : 'bg-[var(--pm-success-soft)] border-[var(--pm-success)]/30 text-[var(--pm-success)]'
                }`}
              >
                {linkedAccountMsg.text}
              </div>
            )}
            <AccountSecurityPanel
              onStatusChange={(text, isError) => setLinkedAccountMsg({ text, isError })}
            />
          </div>
        );
      case 'ai_connections':
        return <AiConnectionsComponent />;
      case 'authorized_apps':
        return (
          <HonestUnavailableSubView
            icon="apps"
            title={isBn ? 'অনুমোদিত অ্যাপ্লিকেশন' : 'Authorized Applications'}
            description={isBn ? 'তৃতীয় পক্ষের OAuth অ্যাপ অ্যাক্সেস।' : 'Third-party applications connected to your account.'}
            reason={
              isBn
                ? 'তৃতীয় পক্ষের কোনো OAuth অ্যাপ ইন্টিগ্রেশন এখনো সক্রিয় নেই। শুধু Firebase সাইন-ইন ও BYOK AI কী কানেকশন সক্রিয় আছে।'
                : 'No third-party OAuth application registry is active yet. You can manage your personal AI keys in AI Connections or Google/Phone sign-in links.'
            }
            secondaryAction={{
              label: isBn ? 'AI কানেকশন দেখুন' : 'Manage AI Connections',
              onClick: () => openSection('ai_connections'),
            }}
          />
        );
      case 'report_problem':
        return (
          <HonestUnavailableSubView
            icon="support"
            title={isBn ? 'সমস্যা রিপোর্ট করুন' : 'Report a Problem'}
            description={isBn ? 'প্ল্যাটফর্মে কোনো ত্রুটি পেলে আমাদের জানান।' : 'Send a bug report or account issue.'}
            reason={
              isBn
                ? 'ইন-অ্যাপ সাপোর্ট টিকেট জমা দেওয়ার ব্যাকএন্ড এখনো যুক্ত হয়নি। নির্দেশিকার জন্য ইউজার গাইড বা মেসেজ ব্যবহার করতে পারেন।'
                : 'In-app issue ticket submission is not connected to a support backend yet. Visit User Guide for troubleshooting steps.'
            }
            secondaryAction={{
              label: isBn ? 'ইউজার গাইড দেখুন' : 'Open User Guide',
              onClick: () => onSelectTab('guide'),
            }}
          />
        );
      case 'terms':
        return (
          <HonestUnavailableSubView
            icon="legal"
            title={isBn ? 'শর্তাবলী (Terms & Conditions)' : 'Terms & Conditions'}
            description={isBn ? 'PaikarMart ব্যবহারের নিয়ম ও শর্তাবলী।' : 'PaikarMart platform terms of service.'}
            reason={
              isBn
                ? 'আনুষ্ঠানিক শর্তাবলীর দলিল এখনো এই প্রিভিউতে প্রকাশিত হয়নি।'
                : 'Formal Terms & Conditions documents are not published in this preview yet.'
            }
          />
        );
      case 'privacy_policy':
        return (
          <HonestUnavailableSubView
            icon="legal"
            title={isBn ? 'গোপনীয়তা নীতি (Privacy Policy)' : 'Privacy Policy'}
            description={isBn ? 'আপনার ব্যক্তিগত তথ্য সংরক্ষণ ও ব্যবহারের নীতি।' : 'How PaikarMart protects and processes account data.'}
            reason={
              isBn
                ? 'আনুষ্ঠানিক গোপনীয়তা নীতিমালা এখনো এই প্রিভিউতে প্রকাশিত হয়নি।'
                : 'Formal Privacy Policy documents are not published in this preview yet.'
            }
          />
        );
      case 'download_data':
        return (
          <HonestUnavailableSubView
            icon="export"
            title={isBn ? 'আমার ডেটা ডাউনলোড করুন' : 'Download My Data'}
            description={isBn ? 'অ্যাকাউন্ট প্রোফাইল, অর্ডার ও ঠিকানার একটি কপি নিন।' : 'Export a portable archive of your personal records.'}
            reason={
              isBn
                ? 'নিরাপদ ডেটা এক্সপোর্ট জেনারেটর এখনো ব্যাকএন্ডে যুক্ত হয়নি। সার্ভার এন্ডপয়েন্ট সক্রিয় হলে এখান থেকে ডাউনলোড করা যাবে।'
                : 'Self-service data archive export is not available on the server yet. Once a verified export endpoint is enabled, you will be able to download your records here.'
            }
          />
        );
      case 'deactivate_account':
        return (
          <HonestUnavailableSubView
            icon="delete"
            title={isBn ? 'অ্যাকাউন্ট ডিঅ্যাক্টিভেট করুন' : 'Deactivate Account'}
            description={isBn ? 'সাময়িকভাবে অ্যাকাউন্ট নিষ্ক্রিয় রাখুন যাতে পরে ফিরে আসতে পারেন।' : 'Temporarily pause your account without erasing order or escrow records.'}
            reason={
              isBn
                ? 'অ্যাকাউন্ট ডিঅ্যাক্টিভেশন API এখনো তৈরি হয়নি। সক্রিয় অর্ডার বা এসক্রো লেনদেন সুরক্ষিত রাখতে এটি সার্ভারের মাধ্যমেই সম্পন্ন হবে।'
                : 'Self-serve account deactivation is not connected to a backend lifecycle endpoint yet, ensuring active orders and escrow ledgers are never left inconsistent.'
            }
          />
        );
      case 'delete_account':
        return (
          <HonestUnavailableSubView
            icon="delete"
            title={isBn ? 'স্থায়ীভাবে অ্যাকাউন্ট ডিলিট করুন' : 'Delete Account'}
            description={isBn ? 'অ্যাকাউন্ট ডিলিট করলে প্রোফাইল ও সংরক্ষিত তথ্য স্থায়ীভাবে মুছে যাবে।' : 'Permanent account deletion removes profile data after all financial/escrow settlements complete.'}
            reason={
              isBn
                ? 'নিরাপত্তা নীতিমালা ও এসক্রো কমপ্লায়েন্সের জন্য সেলফ-সার্ভ ডিলিশন এখনো চালু নয়। অ্যাডমিনিস্ট্রেটর রিভিউ বা নির্দিষ্ট ব্যাকএন্ড এন্ডপয়েন্ট যুক্ত হলে এটি সক্রিয় হবে।'
                : 'Self-service permanent account deletion is not enabled yet due to escrow ledger retention rules and security rules restrictions.'
            }
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 md:pb-14 space-y-5">
      {/* Compact Header (Title/Back bar shown on desktop; mobile uses sticky TopNavMobileBar) */}
      <div className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-card)] p-4 sm:p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] space-y-4">
        <div className="hidden md:flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (activeSection !== 'overview') {
                  openSection('overview');
                } else if (window.history.length > 1) {
                  navigate(-1);
                } else {
                  onSelectTab('feed');
                }
              }}
              aria-label={isBn ? 'ফিরে যান' : 'Go back'}
              className="min-h-[44px] min-w-[44px] rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] flex items-center justify-center text-[var(--pm-text)] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-[18px] h-[18px]" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#315CFF] to-[#7557F5] text-white text-xs font-black shrink-0">
                  P
                </span>
                <span className="text-xs font-bold text-[#315CFF] truncate">PaikarMart</span>
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-[var(--pm-text)] tracking-tight truncate">
                {isBn ? 'আমার অ্যাকাউন্ট সেটিংস' : 'My Account Settings'}
              </h1>
              <p className="text-xs text-[var(--pm-muted)] truncate">
                {isBn
                  ? 'আপনার অ্যাকাউন্ট, নিরাপত্তা ও প্রাইভেসি নিয়ন্ত্রণ করুন'
                  : 'Manage your private account, security and preferences'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={isBn ? 'নোটিফিকেশন' : 'Notifications'}
              title={isBn ? 'নোটিফিকেশন' : 'Notifications'}
              className="relative min-h-[44px] min-w-[44px] rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] flex items-center justify-center text-[var(--pm-text)] transition-colors cursor-pointer"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#315CFF] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[var(--pm-card)] tabular-nums">
                  {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenSettingsPortal('appearance')}
              aria-label={isBn ? 'সাধারণ সেটিংস' : 'General Settings'}
              title={isBn ? 'সাধারণ সেটিংস' : 'General Settings'}
              className="min-h-[44px] min-w-[44px] rounded-full border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] flex items-center justify-center text-[var(--pm-text)] transition-colors cursor-pointer"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>

        {/* Optional compact identity indicator (NOT a profile dashboard or stats hero) */}
        <div className="md:pt-3 md:border-t md:border-[var(--pm-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={safeMediaSrc(currentUser.avatar, DEFAULT_AVATAR_URL)}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-[var(--pm-border)] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--pm-text)] truncate">{currentUser.name}</p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--pm-muted)]">
                <span className="font-mono truncate">@{currentUser.handle?.replace(/^@+/, '')}</span>
                <span aria-hidden="true">·</span>
                <span className={isCitizenVerified || isEmailVerified ? 'text-[var(--pm-success)] font-medium' : ''}>
                  {verificationLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenSettingsPortal('appearance')}
              aria-label={isBn ? 'সাধারণ সেটিংস' : 'General Settings'}
              title={isBn ? 'সাধারণ সেটিংস' : 'General Settings'}
              className="md:hidden min-h-[40px] min-w-[40px] rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] flex items-center justify-center text-[var(--pm-text)] transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-surface)] hover:bg-[var(--pm-card-hover)] text-xs font-semibold text-[var(--pm-text)] flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#315CFF]" />
              <span>{isBn ? 'প্রোফাইল দেখুন' : 'View Profile'}</span>
              <ExternalLink className="w-3 h-3 text-[var(--pm-muted)]" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Overview Groups or Active Sub-View */}
      {activeSection !== 'overview' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => openSection('overview')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--pm-border)] bg-[var(--pm-card)] hover:bg-[var(--pm-card-hover)] text-xs font-bold text-[#315CFF] flex items-center gap-2 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isBn ? 'সব অ্যাকাউন্ট সেটিংসে ফিরুন' : 'All Account Settings'}</span>
            </button>

            <nav
              aria-label={isBn ? 'অ্যাকাউন্ট ব্রেডক্রাম্ব' : 'Account breadcrumb'}
              className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--pm-muted)] min-w-0"
            >
              <button
                type="button"
                onClick={() => openSection('overview')}
                className="hover:text-[var(--pm-text)] transition-colors cursor-pointer truncate"
              >
                {isBn ? 'অ্যাকাউন্ট' : 'Account Settings'}
              </button>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{activeSectionMeta.groupLabel}</span>
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold text-[var(--pm-text)] truncate">
                {activeSectionMeta.label}
              </span>
            </nav>
          </div>

          <div className="rounded-[22px] border border-[var(--pm-border)] bg-[var(--pm-surface)]/50 p-4 sm:p-6">
            {renderActiveSubView()}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <SettingsGroupCard
            title={isBn ? 'অ্যাকাউন্ট' : 'Account'}
            icon={UserIcon}
            iconClassName="text-[#315CFF]"
            entries={accountEntries}
          />

          <SettingsGroupCard
            title={isBn ? 'নিরাপত্তা (Security)' : 'Security'}
            icon={ShieldCheck}
            iconClassName="text-indigo-500"
            entries={securityEntries}
          />

          <SettingsGroupCard
            title={isBn ? 'পছন্দসমূহ (Preferences)' : 'Preferences'}
            icon={SlidersHorizontal}
            iconClassName="text-purple-500"
            entries={preferenceEntries}
          />

          <SettingsGroupCard
            title={isBn ? 'পেমেন্ট ও ব্যক্তিগত রেকর্ড' : 'Payments & Personal Records'}
            icon={Wallet}
            iconClassName="text-emerald-500"
            entries={paymentEntries}
          />

          <SettingsGroupCard
            title={isBn ? 'সংযুক্ত অ্যাকাউন্ট ও অ্যাপ' : 'Connected Accounts'}
            icon={Bot}
            iconClassName="text-blue-500"
            entries={connectedEntries}
          />

          <SettingsGroupCard
            title={isBn ? 'সাহায্য ও অ্যাকাউন্ট ব্যবস্থাপনা' : 'Support & Account Management'}
            icon={HelpCircle}
            iconClassName="text-slate-500"
            entries={supportEntries}
          />
        </div>
      )}

      <LogoutConfirmDialog
        isOpen={isLogoutOpen}
        isBusy={isSigningOut}
        onCancel={() => setIsLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
};
