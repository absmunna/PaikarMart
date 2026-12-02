import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { encryptApiKey, decryptApiKey } from '../modules/ai-connect/security/credentialVault.js';
import { aiConnectRouter } from '../modules/ai-connect/routes/aiConnectRoutes.js';
import { dispatchAiRequest } from '../modules/ai-connect/gateway/aiGatewayService.js';
import {
  createUserAiConnection,
  deleteUserAiConnection,
  getDecryptedUserAiConnection,
  getUserAiUsageSummary,
  listUserAiConnections,
  listUserPortalPermissions,
  logUserAiUsage,
  normalizeProviderId,
  resolveActiveByokKeyForPortal,
  updateUserAiConnection,
  upsertUserPortalPermission,
} from '../modules/ai-connect/security/aiConnectRepository.js';

function startTestServer(app: express.Express): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((resClose) => server.close(() => resClose())),
      });
    });
  });
}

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

    const parts = encrypted.encryptedKey.split(':');
    const tamperedPayload = `${parts[0].slice(0, -2)}00:${parts[1]}`;

    assert.throws(() => {
      decryptApiKey(tamperedPayload, encrypted.iv);
    }, /Unsupported state or unable to authenticate data|bad decrypt/i);
  });
});

test('AI Connect HTTP routes enforce authentication on both /api/ai/connect and /api/v1/ai/connect', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/ai/connect', aiConnectRouter);
  app.use('/api/v1/ai/connect', aiConnectRouter);

  const srv = await startTestServer(app);
  try {
    for (const prefix of ['/api/ai/connect', '/api/v1/ai/connect']) {
      const providersRes = await fetch(`${srv.baseUrl}${prefix}/providers`);
      assert.equal(providersRes.status, 401);

      const listRes = await fetch(`${srv.baseUrl}${prefix}/connections`);
      assert.equal(listRes.status, 401);

      const createRes = await fetch(`${srv.baseUrl}${prefix}/connections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId: 'gemini', apiKey: 'AIzaSyTest1234567890' }),
      });
      assert.equal(createRes.status, 401);

      const patchRes = await fetch(`${srv.baseUrl}${prefix}/connections/conn_1`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isEnabled: false }),
      });
      assert.equal(patchRes.status, 401);

      const testRes = await fetch(`${srv.baseUrl}${prefix}/connections/conn_1/test`, {
        method: 'POST',
      });
      assert.equal(testRes.status, 401);

      const delRes = await fetch(`${srv.baseUrl}${prefix}/connections/conn_1`, {
        method: 'DELETE',
      });
      assert.equal(delRes.status, 401);

      const permsRes = await fetch(`${srv.baseUrl}${prefix}/permissions`);
      assert.equal(permsRes.status, 401);

      const permPutRes = await fetch(`${srv.baseUrl}${prefix}/permissions/seller-central`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ allowed: false }),
      });
      assert.equal(permPutRes.status, 401);

      const usageRes = await fetch(`${srv.baseUrl}${prefix}/usage`);
      assert.equal(usageRes.status, 401);
    }
  } finally {
    await srv.close();
  }
});

test('AI Connect repository enforces key masking, owner isolation, portal permissions, and gateway routing', async () => {
  const userA = `user_a_${Date.now()}`;
  const userB = `user_b_${Date.now()}`;
  const secretKey = 'sk-proj-TestSecretKey9876543210';

  assert.equal(normalizeProviderId('google-gemini'), 'gemini');
  assert.equal(normalizeProviderId('claude'), 'anthropic');
  assert.equal(normalizeProviderId('unknown-llm'), null);

  // Create key for User A
  const created = await createUserAiConnection({
    uid: userA,
    providerId: 'openai',
    apiKey: secretKey,
    connectionName: 'Store OpenAI Key',
    scope: 'business',
  });

  assert.equal(created.provider_id, 'openai');
  assert.equal(created.keyHint, 'sk-p...3210');
  assert.equal((created as any).apiKey, undefined);
  assert.equal((created as any).encrypted_api_key, undefined);

  // Listing returns masked connection without raw secrets
  const userAConns = await listUserAiConnections(userA);
  assert.equal(userAConns.length, 1);
  assert.equal(JSON.stringify(userAConns).includes(secretKey), false);

  // Cross-user isolation: User B cannot see, update, decrypt, or delete User A's connection
  assert.equal((await listUserAiConnections(userB)).length, 0);
  assert.equal(
    await updateUserAiConnection({ uid: userB, connectionId: created.id, isEnabled: false }),
    null
  );
  assert.equal(
    await getDecryptedUserAiConnection({ uid: userB, connectionId: created.id }),
    null
  );
  assert.equal(await deleteUserAiConnection(userB, created.id), false);

  // Invalid portal ID is rejected cleanly
  const invalidPortal = await upsertUserPortalPermission({
    uid: userA,
    portalId: 'non-existent-portal',
    allowed: true,
  });
  assert.equal(invalidPortal, null);

  // Portal permission + preferredProvider routing
  const updatedPerm = await upsertUserPortalPermission({
    uid: userA,
    portalId: 'seller-central',
    allowed: true,
    preferredProvider: 'openai',
  });
  assert.equal(updatedPerm?.allowed, true);
  assert.equal(updatedPerm?.preferredProvider, 'openai');

  const resolvedActive = await resolveActiveByokKeyForPortal({
    uid: userA,
    portalId: 'seller-central',
    requestedProvider: 'gemini',
  });
  assert.equal(resolvedActive.allowed, true);
  assert.equal(resolvedActive.providerId, 'openai');
  assert.equal(resolvedActive.apiKey, secretKey);

  // Pausing connection stops it from being resolved as active key
  await updateUserAiConnection({ uid: userA, connectionId: created.id, isEnabled: false });
  const resolvedPaused = await resolveActiveByokKeyForPortal({
    uid: userA,
    portalId: 'seller-central',
  });
  assert.equal(resolvedPaused.allowed, true);
  assert.equal(resolvedPaused.apiKey, undefined);

  // Disabling portal blocks gateway execution
  await upsertUserPortalPermission({
    uid: userA,
    portalId: 'seller-central',
    allowed: false,
    preferredProvider: 'openai',
  });
  const perms = await listUserPortalPermissions(userA);
  assert.equal(perms.find((p) => p.portalId === 'seller-central')?.allowed, false);

  await assert.rejects(
    () =>
      dispatchAiRequest({
        userId: userA,
        portalId: 'seller-central',
        featureName: 'catalog_copy',
        prompt: 'Generate product description',
      }),
    /AI access is disabled for portal "seller-central"/
  );

  // Usage ledger logging and cleanup
  await logUserAiUsage({
    uid: userA,
    portalId: 'ai-studio',
    providerId: 'openai',
    modelId: 'gpt-4o-mini',
    featureName: 'translation',
    inputTokens: 120,
    outputTokens: 80,
  });
  const usageSummary = await getUserAiUsageSummary(userA);
  assert.equal(usageSummary.totalTokens, 200);
  assert.equal(usageSummary.usage.length, 1);

  assert.equal(await deleteUserAiConnection(userA, created.id), true);
  assert.equal((await listUserAiConnections(userA)).length, 0);
});
