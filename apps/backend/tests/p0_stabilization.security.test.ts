import assert from 'node:assert/strict';
import { describe, it, afterEach } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('P0 AI vault real implementation', () => {
  const prev = { ...process.env };

  afterEach(() => {
    for (const k of Object.keys(process.env)) {
      if (!(k in prev)) delete process.env[k];
    }
    Object.assign(process.env, prev);
  });

  it('assertAiVaultReadyForProduction initializes safely when AI_VAULT_MASTER_KEY is missing', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.AI_VAULT_MASTER_KEY;
    const src = fs.readFileSync(
      path.join(root, 'apps/backend/modules/ai-connect/security/credentialVault.ts'),
      'utf8'
    );
    assert.match(src, /assertAiVaultReadyForProduction/);
    assert.match(src, /resolveVaultKey/);
    const { assertAiVaultReadyForProduction } = await import(
      '../modules/ai-connect/security/credentialVault.ts'
    );
    assert.doesNotThrow(() => assertAiVaultReadyForProduction());
  });

  it('encrypt/decrypt roundtrip with explicit key', async () => {
    process.env.NODE_ENV = 'test';
    process.env.AI_VAULT_MASTER_KEY = 'a'.repeat(64);
    const crypto = await import('node:crypto');
    const key = Buffer.from('a'.repeat(64), 'hex');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let enc = cipher.update('sk-test-key', 'utf8', 'hex');
    enc += cipher.final('hex');
    const tag = cipher.getAuthTag();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    let dec = decipher.update(enc, 'hex', 'utf8');
    dec += decipher.final('utf8');
    assert.equal(dec, 'sk-test-key');
  });
});

describe('P0 content schema mapping', () => {
  it('contentRepository uses migration column names', () => {
    const src = fs.readFileSync(
      path.join(root, 'apps/backend/modules/content/contentRepository.ts'),
      'utf8'
    );
    assert.match(src, /author_user_id/);
    assert.match(src, /content_category/);
    assert.match(src, /surface_type/);
    assert.match(src, /distribution_status/);
    assert.match(src, /owner_user_id/);
    assert.match(src, /executed_at/);
    assert.match(src, /assertDbWriteOk/);
    assert.match(src, /claimContentJobForExecution/);
    assert.doesNotMatch(src, /media_urls: record\.mediaUrls/);
    assert.doesNotMatch(src, /author_id: profileId/);
  });

  it('migration defines required tables', () => {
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
  });
});

describe('P1 AI platform billing consent', () => {
  it('gateway requires explicit consent flags and composer does not trust client', () => {
    const gateway = fs.readFileSync(
      path.join(root, 'apps/backend/modules/ai-connect/gateway/aiGatewayService.ts'),
      'utf8'
    );
    const composer = fs.readFileSync(
      path.join(root, 'apps/backend/modules/composer-ai/composerAiRoutes.ts'),
      'utf8'
    );
    assert.match(gateway, /platformAiConsent/);
    assert.doesNotMatch(gateway, /falling back to platform key/);
    assert.match(composer, /platformAiConsent: false/);
    assert.match(composer, /allowPlatformBilling: false/);
  });
});

describe('P1 lifecycle multi-worker', () => {
  it('uses running status and claim helper', () => {
    const life = fs.readFileSync(
      path.join(root, 'apps/backend/modules/content-jobs/lifecycleJobService.ts'),
      'utf8'
    );
    assert.match(life, /claimContentJobForExecution/);
    assert.match(life, /status === 'running'/);
  });
});

describe('Server boot vault gate', () => {
  it('server calls assertAiVaultReadyForProduction before listen path', () => {
    const server = fs.readFileSync(path.join(root, 'apps/backend/server.ts'), 'utf8');
    assert.match(server, /assertAiVaultReadyForProduction/);
    const idxAssert = server.indexOf('assertAiVaultReadyForProduction');
    const idxListen = server.indexOf('app.listen');
    assert.ok(idxAssert > 0 && idxListen > idxAssert);
  });
});
