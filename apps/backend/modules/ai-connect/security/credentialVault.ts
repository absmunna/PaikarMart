import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';

/**
 * Production requires AI_VAULT_MASTER_KEY (64 hex chars = 32 bytes).
 * Never generate a random key in production — restart would make all secrets undecryptable.
 * Dev/test may use a deterministic local key only when NODE_ENV !== production.
 */
function resolveVaultKey(): Buffer {
  const fromEnv = process.env.AI_VAULT_MASTER_KEY?.trim();
  if (fromEnv) {
    if (/^[0-9a-fA-F]{64}$/.test(fromEnv)) {
      return Buffer.from(fromEnv, 'hex');
    }
    // Accept any string — derive 32 bytes via SHA-256 for operational flexibility
    return crypto.createHash('sha256').update(fromEnv).digest();
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AI_VAULT_MASTER_KEY is required in production. Set a stable 64-char hex secret; do not rotate without a decryption migration plan.'
    );
  }

  // Deterministic non-production key so local restarts remain decrypt-compatible
  return crypto
    .createHash('sha256')
    .update('paikarmart-dev-ai-vault-not-for-production')
    .digest();
}

let KEY: Buffer;
try {
  KEY = resolveVaultKey();
} catch (err) {
  // Lazy fail on first encrypt/decrypt in case module loads before env is ready
  KEY = null as unknown as Buffer;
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

/** For rotation planning: attempt decrypt with primary key only (v1). */
export function isVaultConfiguredForProduction(): boolean {
  return Boolean(process.env.AI_VAULT_MASTER_KEY?.trim()) || process.env.NODE_ENV !== 'production';
}
