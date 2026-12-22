# Deployment Guide (Convex + Vercel)

This guide uses placeholder values only. Store real API secrets exclusively inside the Convex Dashboard / CLI and Vercel Environment Settings — never commit them to Git.

## 1. Environment Separation

- Maintain separate **Development/Preview** and **Production** Convex deployments (`npx convex dev` vs. `npx convex deploy`).
- Never point local `.env.local` scripts or Vercel Preview deployments at live payment keys or production databases.

## 2. Convex Production Deployment

1. Deploy schema and functions to your Convex production target:
   ```bash
   npx convex deploy
   ```
2. Configure required backend environment variables on Convex (`npx convex env set --prod <KEY> <VALUE>`):
   - **Authentication & Site Origin:**
     - `SITE_URL=https://<YOUR-PRODUCTION-DOMAIN>`
     - `AUTH_GOOGLE_ID=<your-google-oauth-client-id>`
     - `AUTH_GOOGLE_SECRET=<your-google-oauth-client-secret>`
   - **AI Providers (Optional / When Active):**
     - `GROQ_API_KEY`, `GEMINI_API_KEY`, or `GEMINI_PAID_API_KEY`
   - **Admin Governance:**
     - `ADMIN_EMAILS=admin@yourdomain.in`
     - `DISABLE_LEGACY_ADMIN_KEY=true` *(recommended once individual `adminAccounts` are created)*
     - `RATE_LIMIT_SHARED_SECRET=<random-32-char-secret>`
   - **Commercial Billing (Razorpay, When Live):**
     - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - **Observability (Optional):**
     - `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`

## 3. Google OAuth 2.0 Callback Pattern

When configuring a Web Application OAuth client in Google Cloud Console:
- **Authorized JavaScript origins:** `http://localhost:3000` (dev) and `https://<YOUR-PRODUCTION-DOMAIN>`
- **Authorized redirect URI:** `https://<YOUR-CONVEX-DEPLOYMENT>.convex.site/api/auth/callback/google`
  *(Note: The OAuth callback terminates on `.convex.site`, not `.vercel.app` or `.convex.cloud`.)*

## 4. Razorpay Webhook Endpoint

- **Target URL:** `https://<YOUR-CONVEX-DEPLOYMENT>.convex.site/webhooks/razorpay`
- **Signature Verification:** Validated in `convex/http.ts` via constant-time HMAC-SHA256 checking of `x-razorpay-signature` and idempotency logging in `billingWebhookLogs`.

## 5. Vercel Frontend Deployment

1. Connect your GitHub repository to Vercel (`vercel.json` specifies `npm ci` + `next build`).
2. Configure Vercel Environment Variables:
   - `NEXT_PUBLIC_CONVEX_URL=https://<YOUR-CONVEX-DEPLOYMENT>.convex.cloud`
   - `NEXT_PUBLIC_CONVEX_SITE_URL=https://<YOUR-CONVEX-DEPLOYMENT>.convex.site`
   - `RATE_LIMIT_SHARED_SECRET` *(matching Convex backend value)*

## 6. Backup & Restore Verification Scripts

```bash
# Create checksummed local snapshot (supports --live-convex against active target)
node scripts/backup_convex.mjs

# Verify integrity & test restore into isolated ./backups/_restore_staging/
node scripts/restore_convex_verify.mjs
```
