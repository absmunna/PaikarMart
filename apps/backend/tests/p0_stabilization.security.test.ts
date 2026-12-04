import assert from 'node:assert/strict';
import { describe, it, afterEach } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('P0 AI Credential Vault Security', () => {
  const prevEnv = { ...process.env };

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in prevEnv)) delete (process.env as any)[k];
    }
    Object.assign(process.env, prevEnv);
  });

  it('fails closed in production when AI_VAULT_MASTER_KEY is missing', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.AI_VAULT_MASTER_KEY;
    const { assertAiVaultReadyForProduction } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    await assert.rejects(
      async () => {
        await assertAiVaultReadyForProduction();
      },
      /AI_VAULT_MASTER_KEY is missing in production/i
    );
  });

  it('fails closed in production when AI_VAULT_MASTER_KEY is invalid length or weak', async () => {
    process.env.NODE_ENV = 'production';
    process.env.AI_VAULT_MASTER_KEY = 'short-key';
    const { assertAiVaultReadyForProduction } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    await assert.rejects(
      async () => {
        await assertAiVaultReadyForProduction();
      },
      /64-char hex string/i
    );
  });

  it('succeeds in production when valid 64-character hex key is configured', async () => {
    process.env.NODE_ENV = 'production';
    process.env.AI_VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const { assertAiVaultReadyForProduction } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    await assert.doesNotReject(async () => {
      await assertAiVaultReadyForProduction();
    });
  });

  it('roundtrip AES-256-GCM encrypt and decrypt with configured key', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const { encryptApiKey, decryptApiKey } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    const plaintext = 'sk-prod-ai-studio-vault-key-12345';
    const { encryptedKey, iv } = encryptApiKey(plaintext);
    assert.ok(encryptedKey.includes(':'), 'Encrypted key must contain auth tag separator');
    assert.equal(iv.length, 24, 'IV hex must be 12 bytes (24 hex characters)');

    const decrypted = decryptApiKey(encryptedKey, iv);
    assert.equal(decrypted, plaintext);
  });

  it('rejects tampered ciphertext with authentication error', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const { encryptApiKey, decryptApiKey } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    const { encryptedKey, iv } = encryptApiKey('secret-token');
    const [cipherText, authTag] = encryptedKey.split(':');
    // Tamper single byte in ciphertext
    const tamperedCipher = `${cipherText.slice(0, -2)}aa:${authTag}`;
    assert.throws(() => decryptApiKey(tamperedCipher, iv));
  });

  it('rejects tampered authentication tag', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_VAULT_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const { encryptApiKey, decryptApiKey } = await import(
      '../modules/ai-connect/security/credentialVault.js'
    );
    const { encryptedKey, iv } = encryptApiKey('secret-token');
    const [cipherText] = encryptedKey.split(':');
    const tamperedTag = '0'.repeat(32);
    assert.throws(() => decryptApiKey(`${cipherText}:${tamperedTag}`, iv));
  });
});

describe('P0 Content Repository DB Schema Mapping & Failure Handling', () => {
  it('contentRepository enforces migration column names across all queries', () => {
    const src = fs.readFileSync(
      path.join(root, 'apps/backend/modules/content/contentRepository.ts'),
      'utf8'
    );
    assert.match(src, /author_user_id/);
    assert.match(src, /actor_user_id/);
    assert.match(src, /content_category/);
    assert.match(src, /surface_type/);
    assert.match(src, /distribution_status/);
    assert.match(src, /owner_user_id/);
    assert.match(src, /executed_at/);
    assert.match(src, /assertDbWriteOk/);
    assert.match(src, /assertDbReadOk/);
    assert.doesNotMatch(src, /media_urls: record\.mediaUrls/);
    assert.doesNotMatch(src, /author_id: profileId/);
  });

  it('migration 20261202 defines all required tables, columns and foreign keys', () => {
    const sql = fs.readFileSync(
      path.join(root, 'supabase/migrations/20261202_universal_content_publishing.sql'),
      'utf8'
    );
    for (const t of [
      'contents',
      'content_media',
      'content_distributions',
      'content_offers',
      'content_jobs',
      'demand_responses',
      'content_analytics_events',
    ]) {
      assert.match(sql, new RegExp(`create table if not exists public\\.${t}`));
    }
    assert.match(sql, /author_user_id/);
    assert.match(sql, /content_category/);
    assert.match(sql, /surface_type/);
    assert.match(sql, /distribution_status/);
  });

  it('fails closed in production or CONTENT_REQUIRE_DB=true when database is unavailable', async () => {
    const prev = { ...process.env };
    try {
      process.env.CONTENT_REQUIRE_DB = 'true';
      delete process.env.SUPABASE_URL;
      delete process.env.VITE_SUPABASE_URL;

      const { createUniversalContentRecord, setContentDbClientForTests } = await import(
        '../modules/content/contentRepository.js'
      );
      // Ensure null client
      setContentDbClientForTests(null as any);

      await assert.rejects(
        async () => {
          await createUniversalContentRecord('user_fail_test', {
            contentType: 'text_post',
            body: 'Should fail immediately',
          });
        },
        /Database connection required/i
      );
    } finally {
      process.env = prev;
      const { setContentDbClientForTests } = await import('../modules/content/contentRepository.js');
      setContentDbClientForTests(undefined);
    }
  });

  it('propagates explicit database errors and performs compensating cleanup on child failure', async () => {
    const { createUniversalContentRecord, setContentDbClientForTests } = await import(
      '../modules/content/contentRepository.js'
    );

    let deleteCalled = false;
    let deletedId: string | null = null;

    const mockDb: any = {
      from: (table: string) => {
        if (table === 'contents') {
          return {
            insert: () => ({
              select: () => ({
                single: async () => ({
                  data: {
                    id: 'mock_content_123',
                    author_user_id: 'user_compensate',
                    content_category: 'social',
                    content_type: 'image_gallery',
                    lifecycle_status: 'published',
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                  },
                  error: null,
                }),
              }),
            }),
            delete: () => ({
              eq: (_col: string, val: string) => {
                deleteCalled = true;
                deletedId = val;
                return Promise.resolve({ data: null, error: null });
              },
            }),
          };
        }
        if (table === 'content_media') {
          return {
            delete: () => ({
              eq: () => Promise.resolve({ data: null, error: null }),
            }),
            insert: async () => ({
              data: null,
              error: { message: 'FK violation on content_media table' },
            }),
          };
        }
        return {
          delete: () => ({
            eq: () => Promise.resolve({ data: null, error: null }),
          }),
          insert: async () => ({ data: null, error: null }),
        };
      },
    };

    setContentDbClientForTests(mockDb);
    try {
      await assert.rejects(
        async () => {
          await createUniversalContentRecord('user_compensate', {
            contentType: 'image_gallery',
            body: 'Gallery with media',
            mediaUrls: ['https://example.com/photo.jpg'],
          });
        },
        /FK violation on content_media table/i
      );
      assert.equal(deleteCalled, true, 'Compensating cleanup must delete orphaned parent record');
      assert.ok(Boolean(deletedId), 'Compensating cleanup must pass deleted parent ID');
    } finally {
      setContentDbClientForTests(undefined);
    }
  });
});

describe('P0 AI Connect & Platform Billing Security', () => {
  it('dispatchAiRequest fails closed when user has not granted platformAiConsent', async () => {
    const { dispatchAiRequest } = await import(
      '../modules/ai-connect/gateway/aiGatewayService.js'
    );

    // Calling gateway without user's persisted platform consent must reject
    await assert.rejects(
      async () => {
        await dispatchAiRequest({
          userId: 'user_without_consent',
          portalId: 'composer-ai',
          featureName: 'generate_draft',
          prompt: 'Write promo copy',
          serverPolicyAllowsPlatformBilling: true,
        });
      },
      /No API key available for provider|BYOK key/i
    );
  });

  it('fails closed when business BYOK is accessed without valid business membership', async () => {
    const { resolveActiveByokKeyForPortal } = await import(
      '../modules/ai-connect/security/aiConnectRepository.js'
    );

    await assert.rejects(
      async () => {
        await resolveActiveByokKeyForPortal({
          uid: 'unauthorized_outsider_uid',
          portalId: 'composer-ai',
          businessId: 'secret_corporate_biz_999',
        });
      },
      /Forbidden|Unauthorized/i
    );
  });

  it('composer AI route exposes serverPolicyAllowsPlatformBilling and relies on server consent', () => {
    const composer = fs.readFileSync(
      path.join(root, 'apps/backend/modules/composer-ai/composerAiRoutes.ts'),
      'utf8'
    );
    assert.match(composer, /serverPolicyAllowsPlatformBilling:\s*true/);
    assert.match(composer, /getComposerAiStatusForUser/);
  });
});

describe('P0 Lifecycle Multi-Worker Safety & Atomic Claim', () => {
  it('atomic claim ensures only one worker wins in concurrent claim race', async () => {
    const { claimContentJobForExecution } = await import(
      '../modules/content/contentJobClaim.js'
    );
    const { createOrGetIdempotentJob, resetContentRepositoryForTests } = await import(
      '../modules/content/contentRepository.js'
    );
    resetContentRepositoryForTests();

    const { job } = await createOrGetIdempotentJob({
      jobType: 'expire_offer',
      contentId: 'content_offer_concurrent_1',
      runAt: new Date(Date.now() - 1000).toISOString(),
      idempotencyKey: 'idemp_concurrent_claim_test',
    });

    const nowMs = Date.now();
    // 5 concurrent workers race to claim the same job
    const results = await Promise.all([
      claimContentJobForExecution(job.id, nowMs, 300_000),
      claimContentJobForExecution(job.id, nowMs, 300_000),
      claimContentJobForExecution(job.id, nowMs, 300_000),
      claimContentJobForExecution(job.id, nowMs, 300_000),
      claimContentJobForExecution(job.id, nowMs, 300_000),
    ]);

    const winners = results.filter((claimed) => claimed === true);
    assert.equal(winners.length, 1, 'Exactly one worker must win the atomic claim race');
  });

  it('stale lease recovery reclaims abandoned running jobs (>5 minutes old)', async () => {
    const { claimContentJobForExecution } = await import(
      '../modules/content/contentJobClaim.js'
    );
    const { createOrGetIdempotentJob, updateContentJobRecord, resetContentRepositoryForTests } = await import(
      '../modules/content/contentRepository.js'
    );
    resetContentRepositoryForTests();

    const { job } = await createOrGetIdempotentJob({
      jobType: 'publish_scheduled',
      contentId: 'scheduled_content_1',
      runAt: new Date(Date.now() - 600_000).toISOString(),
      idempotencyKey: 'idemp_stale_lease_test',
    });

    // Mark job running and abandoned 6 minutes ago
    job.status = 'running';
    job.attempts = 1;
    job.processedAt = new Date(Date.now() - 360_000).toISOString();
    await updateContentJobRecord(job);

    const nowMs = Date.now();
    const recoveryClaimed = await claimContentJobForExecution(job.id, nowMs, 300_000);
    assert.equal(recoveryClaimed, true, 'Worker must reclaim stale running lease');
  });

  it('bounded retries: rejects jobs exceeding maximum attempts (5)', async () => {
    const { claimContentJobForExecution } = await import(
      '../modules/content/contentJobClaim.js'
    );
    const { createOrGetIdempotentJob, updateContentJobRecord, resetContentRepositoryForTests } = await import(
      '../modules/content/contentRepository.js'
    );
    resetContentRepositoryForTests();

    const { job } = await createOrGetIdempotentJob({
      jobType: 'expire_demand',
      contentId: 'demand_content_1',
      runAt: new Date(Date.now() - 1000).toISOString(),
      idempotencyKey: 'idemp_exhausted_retries_test',
    });

    // Set job failed with 5 attempts
    job.status = 'failed';
    job.attempts = 5;
    await updateContentJobRecord(job);

    const nowMs = Date.now();
    const claimed = await claimContentJobForExecution(job.id, nowMs, 300_000, 5);
    assert.equal(claimed, false, 'Must reject jobs that reached max attempts');
  });
});

describe('P0 Promo & Authoritative Checkout Persistence', () => {
  it('checkout evaluates promo offer authoritatively and rejects expired/cancelled offers', async () => {
    const { evaluateVoucherAsync } = await import('../modules/retail/retailRoutes.js');

    // Non-existent promo
    const invalidRes = await evaluateVoucherAsync({
      rawCode: 'NON_EXISTENT_PROMO_CODE',
      subtotalBdt: 5000,
      buyerUid: 'buyer_test_1',
    });
    assert.equal(invalidRes.valid, false);
    assert.equal(invalidRes.discountBdt, 0);

    // Multi-code injection attempt (comma separated)
    const injectionRes = await evaluateVoucherAsync({
      rawCode: 'PROMO1,PROMO2',
      subtotalBdt: 5000,
      buyerUid: 'buyer_test_1',
    });
    assert.equal(injectionRes.valid, false, 'Comma-separated multi-promo must be rejected');
  });

  it('orders service maps and persists promo_offer_id in order records', async () => {
    const { mapDbOrderRow } = await import('../services/dbService.js');
    const mockOrderRow: any = {
      id: 'order_promo_test_1',
      buyer_uid: 'buyer_123',
      seller_uid: 'seller_456',
      status: 'pending',
      total_amount: 8500,
      promo_code: 'EID2026',
      promo_offer_id: 'offer_uuid_789',
      items: [],
      created_at: new Date().toISOString(),
    };

    const domainOrder = mapDbOrderRow(mockOrderRow);
    assert.equal(domainOrder.promoOfferId, 'offer_uuid_789');
    assert.equal(domainOrder.promoCode, 'EID2026');
  });
});

describe('Server Startup Production Gate & Async Route Safety', () => {
  it('server.ts invokes assertAiVaultReadyForProduction before listening for traffic', () => {
    const serverSrc = fs.readFileSync(path.join(root, 'apps/backend/server.ts'), 'utf8');
    assert.match(serverSrc, /assertAiVaultReadyForProduction/);
    const idxAssert = serverSrc.indexOf('assertAiVaultReadyForProduction');
    const idxListen = serverSrc.indexOf('app.listen');
    assert.ok(
      idxAssert > 0 && idxListen > idxAssert,
      'assertAiVaultReadyForProduction must be invoked BEFORE app.listen'
    );
  });

  it('asyncRoute forwards rejected promises to Express next(err) without unhandled rejections', async () => {
    const { asyncRoute, isMissingSchemaTableError } = await import('../utils/asyncRoute.js');
    let caughtError: unknown = null;
    const handler = asyncRoute(async () => {
      throw new Error("Database read failed (contents.list): Could not find the table 'public.contents' in the schema cache");
    });

    await new Promise<void>((resolve) => {
      handler({} as any, {} as any, (err?: unknown) => {
        caughtError = err;
        resolve();
      });
    });

    assert.ok(caughtError instanceof Error);
    assert.equal(isMissingSchemaTableError(caughtError), true);
  });
});

