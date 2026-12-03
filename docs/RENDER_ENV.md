# Render env checklist (live API)

Service: **paikarmart-web-api** (or paikarmart-backend) on Render  
Health: `https://paikarmart-web-api.onrender.com/api/health`

## Target healthy response

```json
{
  "architecture": {
    "supabaseAdminConfigured": true,
    "persistentFinanceReady": true,
    "database": "Supabase PostgreSQL (Live & Connected)"
  },
  "configGaps": {
    "missingSupabaseUrl": false,
    "missingSupabaseServiceRoleKey": false,
    "missingPaymentWebhookSecret": false,
    "missingAiVaultMasterKey": false
  },
  "configWarnings": []
}
```

`configGaps` shows **which keys are missing** without exposing secrets.

## Required environment variables

Render → Web Service → **Environment** → add:

```bash
NODE_ENV=production
PORT=10000
FIREBASE_PROJECT_ID=gen-lang-client-0609196204
PAYMENT_SANDBOX_MODE=false

SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
DATABASE_URL=postgresql://postgres.YOUR_REF:YOUR_PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true

# openssl rand -base64 32
AI_VAULT_MASTER_KEY=paste-generated-value-here

PAYMENT_WEBHOOK_SECRET=long-random-string-at-least-32-chars
COURIER_WEBHOOK_SECRET=long-random-string-at-least-32-chars

CORS_ORIGINS=https://www.paikarmart.com,https://paikarmart.vercel.app,http://localhost:3000
APP_URL=https://www.paikarmart.com
```

Optional: `GEMINI_API_KEY`, bKash / Nagad / SSLCommerz keys.

## After save

1. Render auto-redeploys (or Manual Deploy).
2. Open `/api/health` and confirm `configGaps.*.missing* === false` for Supabase + vault.
3. Frontend stays on Vercel; API traffic goes via `vercel.json` rewrite to Render.

## Notes

- Never put `SUPABASE_SERVICE_ROLE_KEY` in Vercel frontend env.
- Keep `AI_VAULT_MASTER_KEY` stable; rotating invalidates encrypted BYOK secrets until re-encrypt.
- Node 22 is recommended later (Supabase SDK deprecation for Node 20).
