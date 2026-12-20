# KanoonKOSH — Cloud Infrastructure, Deployment & Operations Runbook (Phase 6)

## 1. Environment Separation (Dev vs Staging vs Production)

| Layer | Development / Preview | Production |
| :--- | :--- | :--- |
| **Next.js Hosting** | Vercel Preview / Local (`http://localhost:3000`) | Vercel Production (`main` branch only) |
| **Convex Backend** | Dev deployment (`confident-tiger-448.convex.cloud`) | Dedicated Production Convex deployment (`npx convex deploy`) |
| **Payments** | Razorpay Test Keys (`rzp_test_*`) | Razorpay Live Keys (`rzp_live_*`) + dedicated `RAZORPAY_WEBHOOK_SECRET` |
| **OTP Delivery** | Sandbox / `OTP_PROVIDER_ENABLED=false` in CI | `OTP_PROVIDER_ENABLED=true` + verified Resend & Twilio senders |
| **Observability** | Scrubbed local / staging events | `SENTRY_DSN` + `NEXT_PUBLIC_SENTRY_DSN` with PII scrubber active |

**Non-negotiable isolation rule:** Never point Vercel Preview deployments or local `.env.local` scripts at the Production Convex URL or Live Razorpay keys.

---

## 2. Production Convex & Vercel Release Procedure

1. Verify GitHub Actions workflow `.github/workflows/ci.yml` passes completely on PR / `main`:
   - `npm run typecheck` (`tsc --noEmit`)
   - `npm run typecheck:convex` (`tsc --noEmit -p convex/tsconfig.json`)
   - `npm run lint` (`ignoreDuringBuilds: false`)
   - `npm run test` (Vitest unit, security, billing & AI benchmark suite)
   - `npm run build`
   - `npm run test:e2e` (Playwright smoke & route security tests)
2. Deploy backend schema & functions explicitly to Production Convex before cutting over traffic:
   ```bash
   npx convex deploy
   ```
3. Configure production environment variables via `npx convex env set`:
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `OTP_PROVIDER_ENABLED=true`, `RESEND_API_KEY`, `OTP_FROM_EMAIL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`
   - `ADMIN_EMAILS`, `DISABLE_LEGACY_ADMIN_KEY=true`, `RATE_LIMIT_SHARED_SECRET`, `SITE_URL`
   - Optional central plan override JSON: `SAAS_PLAN_OVERRIDES`
4. Push `main` so Vercel builds and deploys the matching frontend bundle cleanly.

---

## 3. Razorpay Webhook Endpoint & Reconciliation

- **Webhook URL:** `https://<YOUR-CONVEX-SITE>.convex.site/webhooks/razorpay`
- **Subscribed Events:**
  - `payment.captured`
  - `order.paid`
  - `payment.failed`
  - `subscription.charged`
  - `subscription.cancelled`
  - `subscription.halted`
  - `refund.created`
  - `refund.processed`
- Every webhook request validates `x-razorpay-signature` using constant-time HMAC-SHA256 verification before mutating any state (`401` on invalid signature, `503` if webhook secret unconfigured, `200` duplicate on replay).

---

## 4. Automated Backups & Restore Verification

Run locally or via scheduled CI/cron:
```bash
# 1. Create SHA-256 signed snapshot (+ AES-256-GCM encryption if BACKUP_ENCRYPTION_PASSPHRASE is set)
node scripts/backup_convex.mjs            # Or --live-convex against deployed target

# 2. Verify checksum & restore into isolated ./backups/_restore_staging/ (never mutates live DB)
node scripts/restore_convex_verify.mjs
```
- **S3 / Cloudflare R2 Storage:** Configure `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, and `BACKUP_ENCRYPTION_PASSPHRASE` before automating off-site retention.
- **RPO / RTO Target (Documented Operational Baseline):** Daily automated encrypted snapshots (`RPO <= 24h`), isolated restore test verified weekly (`RTO <= 2h` target once S3/R2 bucket credentials are attached).

---

## 5. Privacy-Safe Error Tracking & DPDP Retention

- `lib/sentry.ts` strips Aadhaar IDs, PAN numbers, Indian mobile numbers, emails, API keys/webhook secrets, and document body fields before forwarding error envelopes.
- **DPDP Erasure Pending Owner Sign-Off:** Approved erasure requests immediately scrub PII, de-list lawyer profiles, and delete ephemeral chats/OTPs/MFA approvals while preserving statutory invoices and audit trails. Scheduled 30-day cold-archive hard purge policy requires final legal counsel sign-off before automated batch deletion is activated.

---

## 6. Rollback Procedure

1. In Vercel Deployments, select the prior healthy production deployment and click **Promote to Production**.
2. Since Phase 6 database changes in `convex/schema.ts` are strictly additive, prior application revisions continue operating cleanly against additive schema tables while any faulty code commit is reverted on `main`.
