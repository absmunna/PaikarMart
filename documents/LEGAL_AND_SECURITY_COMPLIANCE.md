# Legal & Security Compliance Framework

PaikarMart operates at the intersection of social networking and global ecommerce. This document outlines the regulatory rules and security implementations required for various jurisdictions.

## 1. Global Ecommerce Regulatory Rules
To ensure multi-country compliance, PaikarMart implements the following:
- **Consumer Protection Laws**: Transparent pricing, clear refund policies, and verified seller badges.
- **Tax Compliance**: Support for Tax Identification Numbers (TIN/VAT/EIN) during vendor onboarding.
- **Trade Licensing**: Mandatory trade license validation for wholesale and B2B entities.

## 2. Social Network Laws & Privacy
- **GDPR (EU) & CCPA (California)**:
  - User-controlled data (Delete account functionality).
  - Explicit consent for marketing communications.
- **Content Moderation**: Terms of Service agreements for all vendors to prevent illegal or counterfeit goods.

## 3. Security & Verification Separation Rules (Master Plan §11)
- **Supabase Row Level Security (RLS) & Firestore Default Deny:**
  - All 29 active PostgreSQL tables enforce RLS; sensitive KYC/tax/payout fields stay isolated in `private_user_details`.
  - Public catalog queries serve only active/verified stores and products.
- **Personal KYC, Business KYC & Content Moderation Separation:**
  - Never treat a single `is_verified` boolean as proof of all identity, business, and content permissions.
  - A **Student ID** is not equivalent to adult identity verification and must be evaluated separately for age/eligibility-restricted flows.
  - Admin access to sensitive KYC records requires explicit governance permission and audit logging.
- **Fail-Closed AI Moderation:**
  - Gemini AI moderation (`/api/ai/moderate-post`) is advisory/risk classification only; AI or API failures must **never** auto-approve content (fail closed or route to human review via `flagged_posts`).
- **Financial Integrity:**
  - Wallet, escrow, and payouts require server-side validation, idempotency keys, atomic RPCs (`service_role`), and compensating ledger entries (immutable audit history).
- **Firebase Authentication & Transport:**
  - Secure JWT-based sessions (`requireFirebaseAuth`), HTTPS TLS across Vercel/Render.

## 4. Localized Compliance Checklist
- [ ] **Bangladesh**: Support for local mobile wallets (bKash/Nagad) and VAT registration validation.
- [ ] **United States**: State-specific sales tax calculation and LLC verification.
- [ ] **European Union**: VAT OSS compliance and "Right to be Forgotten" implementation.

---

*PaikarMart is designed to be "Legally Secure by Default". Any new feature must be audited against this framework.*
