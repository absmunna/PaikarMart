# PaikarMart Security & Deploy Checklist

Public repo. **No Firebase Hosting required.** Production path:

| Layer | Platform |
|---|---|
| Frontend SPA | Vercel (`paikarmart-web` / `www.paikarmart.com`) |
| API | Render (`paikarmart-web-api`) |
| Auth | Firebase Auth (Spark) — SDK only |
| SQL + files | Supabase (`PaikarMartDB`: 29 RLS tables + 2 buckets) |
| Optional docs | Firestore under strict rules (`firestore.rules`) |

## Never commit

- `.env`, service-account JSON, `SUPABASE_SERVICE_ROLE_KEY`, payment private keys
- Real user passwords or webhook secrets

## Required production env (Render)

- `CORS_ORIGINS` = your Vercel URL(s), comma-separated
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `DATABASE_URL` (if Prisma pooler used)
- `PAYMENT_WEBHOOK_SECRET`, `COURIER_WEBHOOK_SECRET`
- `PAYMENT_SANDBOX_MODE=false` (enforced in code for production)

## Required production env (Vercel)

- `VITE_API_BASE_URL` optional if using `vercel.json` rewrite to Render
- `VITE_FIREBASE_*` or rely on `firebase-applet-config.json`
- **Do not** set service role keys on Vercel

## Console publish (manual)

1. Firebase Console → Firestore → Rules → publish `firestore.rules`
2. If Firebase Storage used: publish `storage.rules`
3. Auth → Settings → Authorized domains: add Vercel domain
4. Google Cloud → restrict Browser API key by HTTP referrer

## Client role rules

- Registration defaults to consumer; seller elevation via backend only
- Firestore blocks client role escalation on `users/{uid}`

## Health

`GET /api/health` returns `configWarnings` when production secrets are missing.
