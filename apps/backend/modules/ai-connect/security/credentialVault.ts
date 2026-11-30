import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const MASTER_KEY_HEX = process.env.AI_VAULT_MASTER_KEY || crypto.randomBytes(32).toString('hex');
const KEY = Buffer.from(MASTER_KEY_HEX.slice(0, 64), 'hex');

export interface EncryptedSecret {
  encryptedKey: string;
  iv: string;
  keyHint: string;
}

export function encryptApiKey(apiKey: string): EncryptedSecret {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  let encrypted = cipher.update(apiKey.trim(), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  const trimmed = apiKey.trim();
  const keyHint = trimmed.length > 8 
    ? `${trimmed.slice(0, 4)}...${trimmed.slice(-4)}`
    : '****key';

  return {
    encryptedKey: `${encrypted}:${authTag}`,
    iv: iv.toString('hex'),
    keyHint
  };
}

export function decryptApiKey(encryptedData: string, ivHex: string): string {
  const [encrypted, authTagHex] = encryptedData.split(':');
  if (!encrypted || !authTagHex) {
    throw new Error('Invalid encrypted secret payload format.');
  }
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
