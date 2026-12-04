# Security Summary

**Reviewed Files**: 350
**Issues Resolved**: 19

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Spoofable CORS Host Lookup | `apps/backend/utils/cors.ts`, `apps/backend/server.ts` | 14 | The CORS origin validator read the client-controlled `X-Forwarded-Host` header directly when checking same-host requests. | High | Fixed | Removed `X-Forwarded-Host` parsing so only Express-resolved `host` and `hostname` are compared against the request `Origin`. |
| Unverified Email Profile Linking | `apps/backend/services/dbService.ts`, `apps/backend/modules/auth/authRoutes.ts` | 384, 134 | Accounts could match or link an existing database profile by email address without verifying that the signed-in email claim was verified. | High | Fixed | Gated `.ilike('email', ...)` lookups and inserts on `emailVerified === true` and used synthetic addresses when provisioning unverified accounts. |
| Unchecked Vendor Analytics Access | `apps/backend/modules/vendors/vendorRoutes.ts` | 126 | Store analytics access did not reject requests fail-closed when the caller did not match the store owner record. | High | Fixed | Enforced fail-closed authorization returning `403` for non-privileged callers unless verified store ownership matches the signed-in user. |
| Empty Cart & Client Total Fallback | `apps/backend/modules/orders/orderRoutes.ts` | 322 | Order creation and reorders could accept empty item lists or fall back to client-supplied subtotal amounts. | High | Fixed | Rejected empty order and reorder item arrays with `400` and removed client subtotal fallback pricing. |
| Missing Courier Assignment Authorization | `apps/backend/modules/logistics/logisticsRoutes.ts` | 489 | Shipment courier assignment bypassed authorization and database validation when no assignee ID was passed. | High | Fixed | Enforced privileged role or store owner authorization unconditionally alongside database existence checks. |
| Unscoped Return Pickup Creation | `apps/backend/modules/logistics/logisticsRoutes.ts` | 558 | Any signed-in user could submit a return pickup request referencing an arbitrary order ID. | Medium | Fixed | Verified order or shipment ownership (or privileged role) before allowing return pickup creation. |
| Public Fleet PII Exposure | `apps/backend/modules/logistics/logisticsService.ts`, `apps/backend/modules/logistics/logisticsRoutes.ts` | 148, 604 | Public nearby-vehicle and fleet endpoints returned driver phone numbers and license plate numbers. | Medium | Fixed | Added `toPublicFleetVehicle` projection removing `driverPhone`, `licensePlate`, and `ownerUid` from public responses. |
| Unowned Fleet Status Updates | `apps/backend/modules/logistics/logisticsRoutes.ts` | 656 | Any vendor or driver role account could modify availability for any fleet vehicle regardless of ownership. | Medium | Fixed | Persisted `ownerUid` during registration and restricted availability updates to the vehicle owner, logistics staff, or admins. |
| Production In-Memory Fallback (AI Connect) | `apps/backend/modules/ai-connect/security/aiConnectRepository.ts` | 240 | AI provider connections and portal permissions could silently fall back to process memory on database errors in production. | High | Fixed | Configured production runtime to throw explicit database errors and roll back partial connection rows if secret persistence fails. |
| Production In-Memory Fallback (Moderation) | `apps/backend/modules/ai/moderationRepository.ts` | 70 | Flagged post moderation silently read from or wrote to volatile memory when database queries were unavailable in production. | Medium | Fixed | Enforced `MODERATION_DB_REQUIRED` and explicit database error propagation when running in production mode. |
| Unfiltered Catalog & Chat Media URLs | `apps/backend/modules/catalog/catalogRoutes.ts`, `apps/backend/modules/messaging/messagingRoutes.ts` | 13, 327 | Catalog photos, proposed images, and conversation participant avatars accepted arbitrary unvalidated URL strings. | Medium | Fixed | Sanitized all persisted and rendered catalog image arrays and chat avatars through `isSafeMediaUrl`. |
| Unvalidated Verification Path IDs | `apps/backend/modules/identity/identityService.ts` | 57 | Verification record IDs from request bodies and URL parameters were passed downstream without character validation. | Medium | Fixed | Added `VALID_VERIFICATION_ID_RE` (`^[a-zA-Z0-9_-]{1,128}$`) validation returning `400` on malformed IDs. |
| Unbounded Analytics Metadata | `apps/backend/modules/analytics/analyticsRoutes.ts` | 37 | Analytics event logging accepted unbounded nested `metadata` objects from public callers. | Low | Fixed | Added `sanitizeMetadata` capping key count (`20`), string length (`240`), and serialized payload size (`2048` bytes). |
| Unwrapped Async Express Handlers | `apps/backend/modules/auth/authRoutes.ts`, `apps/backend/modules/orders/orderRoutes.ts`, `apps/backend/modules/vendors/vendorRoutes.ts`, `apps/backend/modules/logistics/logisticsRoutes.ts`, `apps/backend/modules/catalog/catalogRoutes.ts`, `apps/backend/modules/analytics/analyticsRoutes.ts` | 45 | Uncaught promise rejections in async Express 4 handlers could hang responses or crash the Node process. | Medium | Fixed | Wrapped asynchronous route handlers with `asyncRoute` so errors always forward cleanly to Express error handling. |
| Unsanitized External & Download Links | `apps/frontend/src/features/ai/components/MapsGroundingWidget.tsx`, `apps/frontend/src/features/ai/components/SearchGroundingWidget.tsx`, `apps/frontend/src/features/governance/components/SuperAdminControlModal.tsx`, `apps/frontend/src/portals/utilities/seller-central/components/DocumentsVault.tsx`, `apps/frontend/src/components/shared/ImageLightbox.tsx` | 122 | External grounding sources, verification documents, and lightbox download links did not consistently enforce safe protocols. | High | Fixed | Guarded anchor tags with `safeExternalHref` (`http:`/`https:` only) and `safeMediaHref`. |
| Unsanitized DOM Image & Video Sources | `apps/frontend/src/portals/utilities/ai-maps-studio/pages/AiMapsStudioPortal.tsx`, `apps/frontend/src/features/content-publishing/components/UniversalComposerModal.tsx`, `apps/frontend/src/features/inventory/components/InventoryProductCard.tsx`, `apps/frontend/src/portals/utilities/seller-central/components/QuickAttachCatalogModal.tsx` | 657 | Dynamically supplied image and video URLs were assigned directly to `<img>` and `<video>` elements. | Medium | Fixed | Validated all media `src` values through `safeMediaSrc` and `safeVideoSrc` before rendering. |
| Native Browser Confirmation Dialog | `apps/frontend/src/portals/utilities/ai-maps-studio/pages/AiMapsStudioPortal.tsx` | 69 | Deleting a saved AI connection relied on `confirm()`, which fails silently inside embedded iframe previews. | Low | Fixed | Replaced `confirm()` with an inline two-step Confirm/Cancel UI state (`pendingDeleteId`). |
| Unvalidated Phone URI Links | `apps/frontend/src/features/logistics/components/LogisticsLivePanel.tsx`, `apps/frontend/src/features/logistics/LiveTrackingModal.tsx`, `apps/frontend/src/portals/utilities/seller-central/components/ServicesSubDashboard.tsx`, `apps/frontend/src/portals/services/shared/ServiceCategoryPortal.tsx` | 245 | Rider and customer phone numbers were embedded directly into `tel:` anchors without format validation. | Low | Fixed | Added `safeTelHref` validation restricting phone links to normalized numeric phone strings before rendering. |
| Vulnerable Direct Dependency (`ws`) | `package.json` | 46 | The direct `ws` package resolved below `8.23.0` with known denial-of-service advisories. | Medium | Fixed | Upgraded `ws` to `^8.23.0`; verified `ws` is cleared from dependency audit output. Note: transitive advisories inside `@grpc/grpc-js` (`firebase`/`firebase-admin`), `websocket-driver` (`@firebase/database-compat`), and dev-only `cross-spawn` (`eslint`) remain upstream. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Encryption Vault | `apps/backend/modules/ai-connect/security/credentialVault.ts`, `apps/backend/server.ts` | User AI keys use AES-256-GCM authenticated encryption, require `AI_VAULT_MASTER_KEY` in production before accepting connections, and never return plaintext keys after creation. |
| Platform AI Billing Authorization | `apps/backend/modules/composer-ai/composerAiRoutes.ts` | Ignores client flags like `allowPlatformBilling` and `platformAiConsent`, resolving authorization strictly from persisted server consent and business memberships. |
| Checkout Pricing & Promotions | `apps/backend/modules/orders/orderRoutes.ts`, `apps/backend/modules/retail/retailRoutes.ts` | Recomputes item prices, taxes, shipping fees, and active promotional discounts server-side and validates catalog SKUs in production. |
| Background Job Concurrency | `apps/backend/modules/content-jobs/lifecycleJobService.ts` | Uses persistent atomic state claims, idempotency keys, lease recovery for stale jobs, and bounded retry backoff. |
| Authentication & Role Enforcement | `apps/backend/middleware/requireFirebaseAuth.ts` | Verifies Firebase ID tokens server-side, checks verified email claims for allowlisted admins, and enforces least-privilege role gates across protected endpoints. |
| Payment & Wallet Webhooks | `apps/backend/modules/payment/paymentRoutes.ts`, `apps/backend/modules/wallet/walletRoutes.ts` | Validates callback HMAC signatures in constant time and fails closed when webhook secrets are missing. |
| Database Access & Persistence | `apps/backend/modules/content/contentRepository.ts`, `apps/backend/config/env.ts` | Requires live PostgreSQL persistence in production without silent empty fallbacks and rejects malformed identifiers. |

## PoC Verification

### 1. CORS Spoofed `X-Forwarded-Host` Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Origin Request Validation Bypass |
| Impact | High |
| Affected File | `apps/backend/utils/cors.ts:14-38` |
| Test Scenario | `GET /api/orders` with headers `Origin: https://evil-attacker.example`, `Host: api.paikarmart.com`, and spoofed `X-Forwarded-Host: evil-attacker.example` in production mode |

#### How It Was Fixed
Removed direct inspection of `X-Forwarded-Host` from `resolveRequestHosts()` so only the server-resolved `Host` and Express `req.hostname` are compared against incoming `Origin` headers.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches CORS origin callback with spoofed `X-Forwarded-Host: evil-attacker.example` | Passed to `isAllowedApiOrigin` (`apps/backend/utils/cors.ts:20`) |
| 2 | `resolveRequestHosts(req)` reads only `req.get('host')` (`api.paikarmart.com`) and `req.hostname` | Returns `['api.paikarmart.com']`, ignoring `evil-attacker.example` (`apps/backend/utils/cors.ts:14-18`) |
| 3 | `https://evil-attacker.example` fails `isSameHost` and `canonicalFrontendOrigins` checks | **Rejected** (`false`, verified in unit test) |

#### Conclusion
**Fix Verified** - Attackers can no longer spoof `X-Forwarded-Host` to pass same-origin CORS checks.

---

### 2. Unverified Email Account Linking
#### Summary
| Field | Value |
|---|---|
| Issue Type | Identity & Account Takeover via Email Matching |
| Impact | High |
| Affected File | `apps/backend/services/dbService.ts:384-415`, `apps/backend/modules/auth/authRoutes.ts:134,333` |
| Test Scenario | Signed-in token with `{ uid: 'attacker_uid', email: 'victim@paikarmart.com', emailVerified: false }` calling `GET /api/auth/profile` or triggering `ensureProfileUuidForAuth()` |

#### How It Was Fixed
Required `emailVerified === true` before performing `.ilike('email', ...)` lookups or assigning the claimed email during automatic profile provisioning, falling back to a unique `@paikarmart.local` synthetic address if unverified.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unverified token reaches `GET /api/auth/profile` or `ensureProfileUuidForAuth()` | Evaluated with `emailVerified: false` |
| 2 | `canLinkByVerifiedEmail` / `params.emailVerified === true` checks fail | Skips `.ilike('email', ...)` lookup against victim rows (`dbService.ts:384`, `authRoutes.ts:134`) |
| 3 | Profile creation uses synthetic address `user_<uid>@paikarmart.local` | **Isolated Account Provisioned** |

#### Conclusion
**Fix Verified** - Accounts with unverified email claims cannot attach to existing profiles sharing that email address.

---

### 3. Vendor Analytics & Fleet Availability Cross-Tenant Access
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Object Ownership Check |
| Impact | High |
| Affected File | `apps/backend/modules/vendors/vendorRoutes.ts:126`, `apps/backend/modules/logistics/logisticsRoutes.ts:656` |
| Test Scenario | Authenticated vendor `vendor_attacker` requesting `GET /api/vendors/unowned-store-xyz/analytics` and `PATCH /api/logistics/fleet/<id>/availability` for another vendor's vehicle |

#### How It Was Fixed
Switched vendor analytics to fail closed whenever the caller is not privileged and does not match the resolved store owner, and stored `ownerUid` on fleet registrations to restrict availability updates to the owner or logistics/admin staff.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-owner vendor invokes `GET /:vendorId/analytics` or `PATCH /fleet/:vehicleId/availability` | Reaches ownership guard |
| 2 | `!isPrivilegedRole(auth) && (!ownerId || ownerId !== userId)` evaluates true (`vendorRoutes.ts:126`) and `!canManageAllFleet && existing.ownerUid !== auth.uid` evaluates true (`logisticsRoutes.ts:656`) | Execution halts before reading analytics or mutating state |
| 3 | Handler sends HTTP `403` JSON error | **Blocked (`403 Forbidden`)** |

#### Conclusion
**Fix Verified** - Vendors and drivers cannot view other stores' analytics or toggle another operator's fleet vehicles.

---

### 4. Empty Cart Checkout & Courier Assignment Authorization Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Business Logic & Authorization Bypass |
| Impact | High |
| Affected File | `apps/backend/modules/orders/orderRoutes.ts:322`, `apps/backend/modules/logistics/logisticsRoutes.ts:489,558` |
| Test Scenario | `POST /api/orders` with `{ items: [], subtotal: 5000, total: 5000 }` and `POST /api/logistics/shipments/nonexistent-order-123/assign-courier` by an unrelated driver |

#### How It Was Fixed
Added strict validation rejecting empty item lists on orders and reorders with `400`, removed client-subtotal fallback bypasses, and required verified store owner, assigned courier, or privileged staff authorization on courier assignment and return pickups.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Order request arrives with `items: []` at `POST /api/orders` | Reaches item array guard (`orderRoutes.ts:322`) -> returns `400 Bad Request` |
| 2 | Unrelated driver requests `POST /shipments/:orderId/assign-courier` omitting `assignedCourierUid` | Enters authorization check in `logisticsRoutes.ts:465-519` -> denies access |
| 3 | Final response returned before mutating shipment or creating order | **Blocked (`400` / `403`)** |

#### Conclusion
**Fix Verified** - Empty-cart orders are rejected immediately and unauthorized callers cannot reassign shipments or schedule returns for unowned orders.

---

### 5. Unsafe External Links, DOM Media Sources & Unvalidated Phone URIs
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe Protocol Execution in Client Links & Media Tags |
| Impact | High |
| Affected File | `apps/frontend/src/shared/utils/media.ts:17-78`, `apps/frontend/src/features/ai/components/MapsGroundingWidget.tsx:122`, `apps/frontend/src/portals/utilities/ai-maps-studio/pages/AiMapsStudioPortal.tsx:581-778` |
| Test Scenario | Passing `javascript:alert(1)` and `data:text/html,<script>alert(1)</script>` into grounding links, gallery images, video previews, and `tel:` call links |

#### How It Was Fixed
Introduced `safeExternalHref`, `safeMediaHref`, `safeVideoSrc`, and `safeTelHref` in `media.ts`, and routed all grounding links, document vault links, image/video previews, and phone call anchors through those validators before rendering.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Untrusted URL string `javascript:alert(1)` enters `safeExternalHref`, `safeMediaHref`, `safeVideoSrc`, or `safeTelHref` | Checked against strict protocol/character rules (`media.ts:30-78`) |
| 2 | Scheme fails `https:`/`http:`/`/assets/`/`blob:`/image base64 or numeric phone match | Helper returns `undefined` (or safe fallback image for `safeMediaSrc`) |
| 3 | JSX conditional omits unsafe `href`/`src` attributes from the DOM | **Blocked Safely (verified in unit tests)** |

#### Conclusion
**Fix Verified** - Executable URI schemes (`javascript:`, `vbscript:`, `data:text/html`) cannot enter rendered `<a>`, `<img>`, or `<video>` attributes.

---

### 6. Malformed Identity Verification IDs & Production In-Memory Fallbacks
#### Summary
| Field | Value |
|---|---|
| Issue Type | Invalid Identifier Handling & Silent Production Fallback |
| Impact | Medium |
| Affected File | `apps/backend/modules/identity/identityService.ts:57-84`, `apps/backend/modules/ai/moderationRepository.ts:70,99`, `apps/backend/modules/ai-connect/security/aiConnectRepository.ts:240` |
| Test Scenario | Sending `existingVerificationId: "../../etc/passwd"` to `submitVerification` or calling moderation/AI Connect repositories with `NODE_ENV=production` when database client is unconfigured |

#### How It Was Fixed
Enforced `^[a-zA-Z0-9_-]{1,128}$` validation on identity verification identifiers (returning `400` on invalid format) and replaced silent memory fallbacks in production with explicit error throws (`MODERATION_DB_REQUIRED` / database unavailable error).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `submitVerification` receives `existingVerificationId: "../../etc/passwd"` | Tested against `VALID_VERIFICATION_ID_RE` (`identityService.ts:81`) -> returns `400` |
| 2 | `listFlaggedPosts()` or `listUserAiConnections()` runs under `NODE_ENV=production` without a configured database | Hits `isProductionRuntime()` fail-closed branch -> throws explicit database error |
| 3 | Malformed paths and silent production degradation are prevented | **Rejected & Fail-Closed Verified** |

#### Conclusion
**Fix Verified** - Path-like verification IDs are rejected with HTTP `400` and production repositories refuse to silently degrade to memory.
