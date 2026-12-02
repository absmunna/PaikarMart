-- ==============================================================================
-- PaikarMart AI Connect & Intelligence Hub — Database Schema & RLS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS ai_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL CHECK (provider_type IN ('byok', 'oauth', 'subscription', 'platform')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  icon_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_provider_capabilities (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL REFERENCES ai_providers(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL,
  capability_name TEXT NOT NULL, -- text_generation, image_generation, speech_to_text, etc.
  max_tokens INTEGER,
  is_supported BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_provider_connections (
  id TEXT PRIMARY KEY,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('user', 'business', 'platform')),
  owner_id TEXT NOT NULL, -- auth.uid() or business_id
  provider_id TEXT NOT NULL REFERENCES ai_providers(id) ON DELETE CASCADE,
  connection_name TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  last_tested_at TIMESTAMPTZ,
  test_status TEXT CHECK (test_status in ('success', 'failed', 'pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_connection_secrets (
  connection_id TEXT PRIMARY KEY REFERENCES ai_provider_connections(id) ON DELETE CASCADE,
  encrypted_api_key TEXT NOT NULL,
  key_hint TEXT NOT NULL, -- e.g. sk-...1234
  iv TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_usage_ledger (
  id TEXT PRIMARY KEY,
  connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL,
  user_id TEXT NOT NULL,
  business_id TEXT,
  portal_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  feature_name TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_budget_policies (
  id TEXT PRIMARY KEY,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('user', 'business', 'platform')),
  scope_id TEXT NOT NULL,
  daily_token_limit INTEGER NOT NULL DEFAULT 100000,
  monthly_token_limit INTEGER NOT NULL DEFAULT 2000000,
  current_daily_usage INTEGER NOT NULL DEFAULT 0,
  current_monthly_usage INTEGER NOT NULL DEFAULT 0,
  last_reset_date DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  action TEXT NOT NULL,
  provider_id TEXT,
  details JSONB,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_portal_permissions (
  user_id TEXT NOT NULL,
  portal_id TEXT NOT NULL,
  allowed BOOLEAN NOT NULL DEFAULT true,
  preferred_provider TEXT NOT NULL DEFAULT 'auto' CHECK (preferred_provider IN ('auto', 'gemini', 'openai', 'anthropic')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, portal_id)
);

ALTER TABLE ai_provider_connections
  ADD COLUMN IF NOT EXISTS scope TEXT NOT NULL DEFAULT 'personal' CHECK (scope IN ('personal', 'business'));

-- Seed supported AI providers
INSERT INTO ai_providers (id, name, provider_type, is_active)
VALUES
  ('gemini', 'Google Gemini', 'byok', true),
  ('openai', 'OpenAI ChatGPT', 'byok', true),
  ('anthropic', 'Anthropic Claude', 'byok', true)
ON CONFLICT (id) DO NOTHING;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_ai_connections_owner ON ai_provider_connections(owner_type, owner_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user ON ai_usage_ledger(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_audit_user ON ai_audit_logs(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_portal_perms_user ON ai_portal_permissions(user_id);

-- Enable RLS
ALTER TABLE ai_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_provider_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_provider_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_connection_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_budget_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_portal_permissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Public read active ai providers" ON ai_providers FOR SELECT USING (true);
CREATE POLICY "Public read ai capabilities" ON ai_provider_capabilities FOR SELECT USING (true);

CREATE POLICY "Users manage own connections" ON ai_provider_connections
  FOR ALL USING (owner_type = 'user' AND owner_id = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Service role full access secrets" ON ai_connection_secrets
  FOR ALL USING (current_setting('role', true) = 'service_role');

CREATE POLICY "Users view own usage" ON ai_usage_ledger
  FOR SELECT USING (user_id = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Users manage own budget" ON ai_budget_policies
  FOR ALL USING (scope_id = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Users view own audit logs" ON ai_audit_logs
  FOR SELECT USING (user_id = current_setting('request.jwt.claim.sub', true));

CREATE POLICY "Users manage own portal permissions" ON ai_portal_permissions
  FOR ALL USING (user_id = current_setting('request.jwt.claim.sub', true));

