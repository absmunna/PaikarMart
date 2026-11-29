# Render env checklist (live API)

Service: **paikarmart-web-api** on Render  
Health: `https://paikarmart-web-api.onrender.com/api/health`

When healthy and fully configured you want:

```json
"supabaseAdminConfigured": true,
"persistentFinanceReady": true,
"configWarnings": []
```

## Required (fix current warnings)

Copy into Render → Environment:

```bash
NODE_ENV=production
PORT=10000
FIREBASE_PROJECT_ID=gen-lang-client-0609196204
PAYMENT_SANDBOX_MODE=false

# --- fix health warnings ---
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
DATABASE_URL=postgresql://postgres.YOUR_REF:YOUR_PASSWORD@aws-0-REGION.pooler.supabase.com:6543/postgres?pgbouncer=true

PAYMENT_WEBHOOK_SECRET=long-random-string-at-least-32-chars
COURIER_WEBHOOK_SECRET=long-random-string-at-least-32-chars

# Your live Vercel domain(s), comma-separated — no trailing slash
CORS_ORIGINS=https://www.paikarmart.com,https://paikarmart.vercel.app,http://localhost:3000
APP_URL=https://www.paikarmart.com
```

Optional:

```bash
GEMINI_API_KEY=
BKASH_APP_KEY=
BKASH_APP_SECRET=
BKASH_USERNAME=
BKASH_PASSWORD=
NAGAD_MERCHANT_ID=
NAGAD_PUBLIC_KEY=
NAGAD_PRIVATE_KEY=
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
SSLCOMMERZ_IS_LIVE=false
```

## After save

1. Manual Deploy / restart service on Render  
2. Open health URL again  
3. Confirm `configWarnings` is `[]`

**Never** put `SUPABASE_SERVICE_ROLE_KEY` on Vercel frontend env.
