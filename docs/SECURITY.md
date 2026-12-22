# Security & Privacy Architecture

KanoonKOSH implements layered application controls aligned with India's **Digital Personal Data Protection (DPDP) Act, 2023** and **Bar Council of India (BCI) Rule 36**.

## 1. Authentication & Credential Protection

- **Google OAuth 2.0 / OIDC (`convex/auth.ts`, `convex/lib/authPolicy.ts`, `convex/http.ts`):** Enforces `PKCE`, `state`, and `nonce` checks alongside `emailVerified === true` validation before authenticating or auto-linking to a matching email record. Cancelled and invalid OAuth callbacks are intercepted cleanly in `convex/http.ts` with non-technical `?oauthError=...` redirects.
- **Fast Password Hashing & Legacy Migration (`convex/lib/passwordCrypto.ts`, `convex/nodeScrypt.ts`):** Uses Web Crypto `PBKDF2-HMAC-SHA256` (`100,000` iterations, random 16-byte salt) inside fast mutations (~3 ms), while transparently verifying older Lucia Scrypt credentials inside an isolated OpenSSL C++ Node action (`convex/nodeScrypt.ts`) and upgrading them cleanly without timeouts.
- **Session & Recovery Safeguards:** Login throttling (`checkLoginThrottleAndRecordFailure`), password reset attempt lockouts (`passwordResetTokens`), active session listing, single-session revocation, and global sign-out (`revokeAllSessions`).

## 2. Authorization & Tenant Isolation

- **Portal & Role Guards:** Strict separation between `citizen`, `advocate`, law-firm roles (`firm_admin` / `lawyer`), and platform admin roles (`super_admin`, `verification_officer`, `compliance_auditor`).
- **Marketplace Isolation (`convex/marketplace.ts`, `convex/publicDiscovery.ts`):** Verified platform advocates require KYC & admin approval before booking is enabled; external directory entries remain strictly read-only and non-bookable.

## 3. Document Upload & API Security

- **Node Extraction Route (`app/api/extract-document/route.ts`):**
  - Maximum upload size enforced (`<= 12 MB`, HTTP `413`).
  - Binary magic-byte header validation blocks spoofed executables (`415 Unsupported Media Type`, `lib/uploadSecurity.ts`).
  - Persistent Convex `rateLimits` throttling returns HTTP `429` with `Retry-After` headers.

## 4. PII Masking, Telemetry & User-Facing Errors

- **LLM Privacy Routing:** Citizen prompts undergo Aadhaar/PAN/email/phone redaction (`convex/lib/pii.ts`), while privileged advocate workflows prohibit free training endpoints (`convex/lib/llm.ts`).
- **Telemetry Scrubbing (`lib/sentry.ts`):** Strips Aadhaar, PAN, phone, email, API keys, and document contents prior to external reporting.
- **Error Sanitization (`lib/errorMessage.ts`):** Converts internal server/network exceptions into calm bilingual guidance (`Title + Explanation + What to do next + Reference ID`), stripping environment keys, file paths, and internal implementation details.

## 5. HTTP Response Headers (`next.config.mjs`)

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`
- Strict `Content-Security-Policy` (`object-src 'none'`, `frame-ancestors 'none'`)
- HTTPS-conditional `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`)
