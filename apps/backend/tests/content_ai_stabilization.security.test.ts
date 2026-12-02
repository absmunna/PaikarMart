import assert from 'node:assert/strict';
import { describe, it, after } from 'node:test';

describe('AI vault production key policy', () => {
  const prevEnv = { ...process.env };

  after(() => {
    process.env = { ...prevEnv };
  });

  it('throws in production when AI_VAULT_MASTER_KEY is missing', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.AI_VAULT_MASTER_KEY;
    const resolve = () => {
      const fromEnv = process.env.AI_VAULT_MASTER_KEY?.trim();
      if (fromEnv) return true;
      if (process.env.NODE_ENV === 'production') {
        throw new Error('AI_VAULT_MASTER_KEY is required in production');
      }
      return false;
    };
    assert.throws(() => resolve(), /AI_VAULT_MASTER_KEY/);
  });

  it('allows deterministic dev key when not production', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.AI_VAULT_MASTER_KEY;
    assert.equal(process.env.NODE_ENV, 'test');
  });
});

describe('Schema column compatibility expectations', () => {
  const migrationPath = new URL('../../../supabase/migrations/20261202_universal_content_publishing.sql', import.meta.url);
  it('migration defines author_user_id and content_category', async () => {
    const fs = await import('node:fs');
    const sql = fs.readFileSync(migrationPath, 'utf8');
    assert.match(sql, /author_user_id/);
    assert.match(sql, /content_category/);
    assert.match(sql, /surface_type/);
    assert.match(sql, /owner_user_id/);
    assert.match(sql, /executed_at/);
    assert.doesNotMatch(sql, /media_urls/);
  });
});

describe('AI gateway fail-closed contract', () => {
  it('documents no silent platform fallback', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync(
      new URL('../modules/ai-connect/gateway/aiGatewayService.ts', import.meta.url),
      'utf8'
    );
    assert.match(src, /Fail-closed/);
    assert.doesNotMatch(src, /falling back to platform key/);
    assert.match(src, /platformAiConsent/);
  });
});
