import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptApiKey, decryptApiKey } from '../modules/ai-connect/security/credentialVault.js';

test('AI Connect Credential Vault security & crypto behavior', async (t) => {
  await t.test('encryptApiKey produces valid encrypted payload and masked keyHint', () => {
    const rawKey = 'AIzaSyAbcd1234567890efgh';
    const encrypted = encryptApiKey(rawKey);

    assert.ok(encrypted.encryptedKey, 'Encrypted key payload should be present');
    assert.ok(encrypted.iv, 'IV should be present');
    assert.equal(encrypted.keyHint, 'AIza...efgh', 'Key hint should mask middle characters');
    assert.notEqual(encrypted.encryptedKey, rawKey, 'Ciphertext should not equal plaintext');

    const decrypted = decryptApiKey(encrypted.encryptedKey, encrypted.iv);
    assert.equal(decrypted, rawKey, 'Decrypted key must match original');
  });

  await t.test('decryptApiKey fails securely if tampered', () => {
    const rawKey = 'AIzaSyTamperTest123456';
    const encrypted = encryptApiKey(rawKey);

    // Tamper with ciphertext
    const parts = encrypted.encryptedKey.split(':');
    const tamperedPayload = `${parts[0].slice(0, -2)}00:${parts[1]}`;

    assert.throws(() => {
      decryptApiKey(tamperedPayload, encrypted.iv);
    }, /Unsupported state or unable to authenticate data|bad decrypt/i);
  });
});
