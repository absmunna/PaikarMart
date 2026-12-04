import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_BYTES = 32;
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;

const WEAK_PLACEHOLDER_VALUES = new Set([
  'changeme',
  'change-me',
  'default',
  'secret',
  'password',
  'test',
  'dev',
  'paikarmart-dev-ai-vault-not-for-production',
  'your-master-key',
]);

/**
 * Production requires AI_VAULT_MASTER_KEY.
 * - Validated at startup via assertAiVaultReadyForProduction() before app.listen().
 * - Preferred format: 64 hex characters (32 bytes) or 32-byte base64 string.
 * - UTF-8 passphrases >= 32 bytes are also accepted (via SHA-256) unless trivial/placeholder.
 * - Never generates random keys or falls back to SESSION_SECRET / SUPABASE_SERVICE_ROLE_KEY in production.
 * - Offline rotation only in v1 (see docs/AI_VAULT_KEY_ROTATION.md).
 */
export function validateVaultMasterKey(
  rawKey: string | undefined,
  nodeEnv: string = process.env.NODE_ENV || 'development'
): { valid: boolean; reason?: string; keyBuffer?: Buffer } {
  const isProd = nodeEnv === 'production';
  const trimmed = rawKey?.trim() || '';

  if (!trimmed) {
    if (isProd) {
      return {
        valid: false,
        reason: 'FATAL: AI_VAULT_MASTER_KEY is missing in production. Server will not start.',
      };
    }
    return {
      valid: true,
      keyBuffer: crypto
        .createHash('sha256')
        .update('paikarmart-dev-ai-vault-not-for-production')
        .digest(),
    };
  }

  if (WEAK_PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
    return {
      valid: false,
      reason: 'AI_VAULT_MASTER_KEY uses a disallowed placeholder value.',
    };
  }

  // Reject single repeated character keys (e.g., 0000... or aaaa...) in production
  if (isProd && new Set(trimmed).size < 4) {
    return {
      valid: false,
      reason: 'AI_VAULT_MASTER_KEY has insufficient entropy in production.',
    };
  }

  // Exact 32-byte hex key (preferred)
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    const buf = Buffer.from(trimmed, 'hex');
    if (buf.length !== KEY_BYTES) {
      return { valid: false, reason: 'AI_VAULT_MASTER_KEY hex key must decode to 32 bytes.' };
    }
    return { valid: true, keyBuffer: buf };
  }

  // Strict 32-byte base64 key (only when padded/structured as 44-char base64)
  if (/^[A-Za-z0-9+/]{43}=$/.test(trimmed) || /^[A-Za-z0-9+/]{44}$/.test(trimmed)) {
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === KEY_BYTES && buf.toString('base64').replace(/=+$/, '') === trimmed.replace(/=+$/, '')) {
      return { valid: true, keyBuffer: buf };
    }
  }

  // Reject malformed hex-looking strings of wrong length
  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length !== 64) {
    return {
      valid: false,
      reason: `AI_VAULT_MASTER_KEY hex format must be exactly 64 characters (got ${trimmed.length}).`,
    };
  }

  // High-entropy passphrase (>= 32 bytes UTF-8)
  if (Buffer.byteLength(trimmed, 'utf8') < KEY_BYTES) {
    return {
      valid: false,
      reason: 'AI_VAULT_MASTER_KEY must be a 64-char hex string (32 bytes), 32-byte base64 key, or at least 32 characters.',
    };
  }

  return {
    valid: true,
    keyBuffer: crypto.createHash('sha256').update(trimmed, 'utf8').digest(),
  };
}

function resolveVaultKey(): Buffer {
  const check = validateVaultMasterKey(process.env.AI_VAULT_MASTER_KEY, process.env.NODE_ENV);
  if (!check.valid || !check.keyBuffer || check.keyBuffer.length !== KEY_BYTES) {
    throw new Error(check.reason || 'AI_VAULT_MASTER_KEY is invalid.');
  }
  return check.keyBuffer;
}

/**
 * Must be invoked and awaited before app.listen().
 * Fails closed in production if AI_VAULT_MASTER_KEY is missing or malformed.
 */
export async function assertAiVaultReadyForProduction(): Promise<void> {
  const check = validateVaultMasterKey(process.env.AI_VAULT_MASTER_KEY, process.env.NODE_ENV);
  if (!check.valid || !check.keyBuffer || check.keyBuffer.length !== KEY_BYTES) {
    throw new Error(check.reason || 'FATAL: AI_VAULT_MASTER_KEY invalid in production.');
  }
  if (!process.env.AI_VAULT_MASTER_KEY?.trim() && process.env.NODE_ENV !== 'production') {
    console.warn('[CredentialVault] Using isolated dev/test vault key (AI_VAULT_MASTER_KEY unset).');
  }
}

export function encryptApiKey(apiKey: string): { encryptedKey: string; iv: string; keyHint: string } {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('Cannot encrypt an empty API key.');
  }
  const key = resolveVaultKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(trimmed, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag();
  if (authTag.length !== AUTH_TAG_BYTES) {
    throw new Error('Unexpected AES-GCM authentication tag size.');
  }
  const keyHint =
    trimmed.length > 8 ? `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}` : '****key';
  return {
    encryptedKey: `${encrypted}:${authTag.toString('hex')}`,
    iv: iv.toString('hex'),
    keyHint,
  };
}

export function decryptApiKey(encryptedData: string, ivHex: string): string {
  const key = resolveVaultKey();
  const parts = String(encryptedData || '').split(':');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error('Invalid encrypted secret payload format.');
  }
  const [encrypted, authTagHex] = parts;
  const iv = Buffer.from(String(ivHex || ''), 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  if (iv.length !== IV_BYTES || authTag.length !== AUTH_TAG_BYTES) {
    throw new Error('Invalid encrypted payload IV or authentication tag length.');
  }
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export function isVaultConfiguredForProduction(): boolean {
  const check = validateVaultMasterKey(process.env.AI_VAULT_MASTER_KEY, 'production');
  return check.valid;
}
