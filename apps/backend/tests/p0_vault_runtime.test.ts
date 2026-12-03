import assert from 'node:assert/strict';
import { describe, it, afterEach } from 'node:test';

describe('credentialVault runtime', () => {
  const prev = { ...process.env };

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in prev)) delete (process.env as any)[k];
    }
    Object.assign(process.env, prev);
  });

  it('roundtrip encrypt/decrypt with configured key', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const { encryptApiKey, decryptApiKey, assertAiVaultReadyForProduction } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    assertAiVaultReadyForProduction();
    const { encryptedKey, iv } = encryptApiKey('sk-live-test-secret-value');
    const plain = decryptApiKey(encryptedKey, iv);
    assert.equal(plain, 'sk-live-test-secret-value');
  });

  it('rejects tampered ciphertext', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const { encryptApiKey, decryptApiKey } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    const { encryptedKey, iv } = encryptApiKey('secret-data');
    const [enc, tag] = encryptedKey.split(':');
    const tampered = `${enc.slice(0, -2)}ff:${tag}`;
    assert.throws(() => decryptApiKey(tampered, iv));
  });
});
