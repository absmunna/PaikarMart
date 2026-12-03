export const backendEnv = {
  port: Number(process.env.PORT || (process.env.NODE_ENV === 'production' ? 5000 : 3000)),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  corsOriginsRaw: process.env.CORS_ORIGINS || process.env.APP_URL || '',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || 'gen-lang-client-0609196204',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  // Prefer server-side names; allow accidental VITE_ copy on Render for URL only
  supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey:
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '',
  databaseUrl: process.env.DATABASE_URL || '',
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || '',
  courierWebhookSecret: process.env.COURIER_WEBHOOK_SECRET || '',
  aiVaultMasterKey: process.env.AI_VAULT_MASTER_KEY || '',
};

/** Non-secret boolean gaps for /api/health (never include secret values). */
export function getConfigGaps(): Record<string, boolean> {
  return {
    missingSupabaseUrl: !backendEnv.supabaseUrl || backendEnv.supabaseUrl.includes('xyzcompany'),
    missingSupabaseServiceRoleKey: !backendEnv.supabaseServiceRoleKey,
    missingSupabaseAnonKey: !backendEnv.supabaseAnonKey,
    missingDatabaseUrl: !backendEnv.databaseUrl,
    missingCorsOrigins: !backendEnv.corsOriginsRaw,
    missingPaymentWebhookSecret: !backendEnv.paymentWebhookSecret,
    missingCourierWebhookSecret: !backendEnv.courierWebhookSecret,
    missingAiVaultMasterKey: !backendEnv.aiVaultMasterKey.trim(),
    missingGeminiApiKey: !backendEnv.geminiApiKey,
  };
}

/** Log non-secret configuration gaps once at boot (production). */
export function assertProductionConfig(): string[] {
  const warnings: string[] = [];
  if (!backendEnv.isProduction) return warnings;

  const gaps = getConfigGaps();
  if (gaps.missingCorsOrigins) {
    warnings.push('CORS_ORIGINS / APP_URL is empty — browser calls from Vercel may be blocked.');
  }
  if (gaps.missingSupabaseUrl || gaps.missingSupabaseServiceRoleKey) {
    warnings.push('Supabase admin not fully configured — SQL/storage features degrade (set SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).');
  }
  if (gaps.missingPaymentWebhookSecret) {
    warnings.push('PAYMENT_WEBHOOK_SECRET missing — persistent payment webhooks disabled.');
  }
  if (gaps.missingAiVaultMasterKey) {
    warnings.push('AI_VAULT_MASTER_KEY missing — AI credential encryption uses derived fallback (set a stable key on Render).');
  }
  if (process.env.PAYMENT_SANDBOX_MODE === 'true') {
    warnings.push('PAYMENT_SANDBOX_MODE=true in production is unsafe; force-disabled by isPaymentSandboxAllowed().');
  }
  return warnings;
}

export function getConfiguredCorsOrigins(): Set<string> {
  return new Set(
    backendEnv.corsOriginsRaw
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
  );
}

export function isLiveDatabaseConfigured(): boolean {
  return Boolean(
    backendEnv.supabaseUrl &&
      !backendEnv.supabaseUrl.includes('xyzcompany') &&
      backendEnv.supabaseServiceRoleKey
  );
}

export function isPersistentFinanceEnabled(): boolean {
  return Boolean(isLiveDatabaseConfigured() && backendEnv.paymentWebhookSecret);
}

export function isCourierWebhookConfigured(): boolean {
  return Boolean(backendEnv.courierWebhookSecret);
}

/** Never allow payment sandbox in production. */
export function isPaymentSandboxAllowed(): boolean {
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.PAYMENT_SANDBOX_MODE === 'true') return true;
  if (process.env.PAYMENT_SANDBOX_MODE === 'false') return false;
  return true;
}

export function isBkashConfigured(): boolean {
  return Boolean(
    process.env.BKASH_APP_KEY &&
      process.env.BKASH_APP_SECRET &&
      process.env.BKASH_USERNAME &&
      process.env.BKASH_PASSWORD
  );
}

export function isNagadConfigured(): boolean {
  return Boolean(
    process.env.NAGAD_MERCHANT_ID &&
      process.env.NAGAD_PUBLIC_KEY &&
      process.env.NAGAD_PRIVATE_KEY
  );
}

export function isSslcommerzConfigured(): boolean {
  return Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
}
