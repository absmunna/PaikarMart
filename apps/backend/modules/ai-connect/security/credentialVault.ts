import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';

/**
 * Production requires AI_VAULT_MASTER_KEY.
 * Prefer 64 hex chars (32 bytes). Any non-empty string is accepted via SHA-256 derivation.
 * Never generate a random key in production.
 *
 * Key rotation procedure (documented):
 * 1. Deploy dual-read support (future: AI_VAULT_MASTER_KEY_PREVIOUS).
 * 2. Set new AI_VAULT_MASTER_KEY; keep previous until all secrets re-encrypted.
 * 3. Batch job: decrypt with previous, encrypt with new, update rows.
 * 4. Remove previous key from env.
 * Current implementation: single primary key only — rotate only with offline re-encrypt.
 */
function resolveVaultKey(): Buffer {
  const fromEnv = process.env.AI_VAULT_MASTER_KEY?.trim();
  if (fromEnv) {
    if (/^[0-9a-fA-F]{64}$/.test(fromEnv)) {
      return Buffer.from(fromEnv, 'hex');
    }
    return crypto.createHash('sha256').update(fromEnv).digest();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AI_VAULT_MASTER_KEY is required in production. Set a stable secret before process start.'
    );
  }

  return crypto
    .createHash('sha256')
    .update('paikarmart-dev-ai-vault-not-for-production')
    .digest();
}

let KEY: Buffer | null = null;

/** Call before app.listen in production — fails closed if key missing/invalid. */
export function assertAiVaultReadyForProduction(): void {
  if (process.env.NODE_ENV !== 'production') {
    KEY = resolveVaultKey();
    return;
  }
  const raw = process.env.AI_VAULT_MASTER_KEY?.trim();
  if (!raw) {
    throw new Error(
      'FATAL: AI_VAULT_MASTER_KEY missing in production. Server will not start.'
    );
  }
  KEY = resolveVaultKey();
  if (!KEY || KEY.length !== 32) {
    throw new Error('FATAL: AI_VAULT_MASTER_KEY resolved to invalid key material.');
  }
}

function getKey(): Buffer {
  if (!KEY) {
    KEY = resolveVaultKey();
  }
  return KEY;
}

export function encryptApiKey(apiKey: string): { encryptedKey: string; iv: string; keyHint: string } {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(apiKey.trim(), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  const trimmed = apiKey.trim();
  const keyHint =
    trimmed.length > 8 ? `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}` : '****key';
  return {
    encryptedKey: `${encrypted}:${authTag}`,
    iv: iv.toString('hex'),
    keyHint,
  };
}

export function decryptApiKey(encryptedData: string, ivHex: string): string {
  const key = getKey();
  const [encrypted, authTagHex] = encryptedData.split(':');
  if (!encrypted || !authTagHex) {
    throw new Error('Invalid encrypted secret payload format.');
  }
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export function isVaultConfiguredForProduction(): boolean {
  return Boolean(process.env.AI_VAULT_MASTER_KEY?.trim()) || process.env.NODE_ENV !== 'production';
}
