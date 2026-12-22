# Local Development & Testing Guide

## 1. Environment Setup

1. Ensure Node.js `>= 20` (`22` recommended per [`.nvmrc`](../.nvmrc)) is active.
2. Install exact dependencies cleanly:
   ```bash
   npm ci
   ```
3. Copy the environment template:
   ```bash
   cp .env.example .env.local
   ```
4. Sync your local Convex development deployment:
   ```bash
   npx convex dev --once
   ```
5. Start the web frontend + Convex dev server together:
   ```bash
   npm run dev
   ```

## 2. Verification & QA Commands

Every code change must pass these checks cleanly before committing:

```bash
npm run typecheck:convex
npm run typecheck
npm run lint
npm run test
npm run build
```

For UI, routing, header, or extraction API modifications, run the browser E2E suite:

```bash
npm run test:e2e
```

### Isolated Staging Authenticated E2E (`e2e/authenticated.spec.ts`)

Authenticated Playwright specs (`e2e/authenticated.spec.ts`) run cleanly only against an isolated **dev/staging** Convex deployment and skip automatically when credentials are absent:

1. Copy staging environment keys into a gitignored `.env.e2e` file (`E2E_CONVEX_URL`, `E2E_CITIZEN_EMAIL`, `E2E_CITIZEN_PASSWORD`, `E2E_ADVOCATE_EMAIL`, `E2E_ADVOCATE_PASSWORD`, and optionally `E2E_ADMIN_KEY` + `E2E_ALLOW_ADMIN_TEST=1` for staging Admin verification). Ensure `.env.local` points to that isolated staging deployment before running `npm run build` so Next.js bundles the staging `NEXT_PUBLIC_CONVEX_URL`.
2. Provision or inspect isolated staging accounts (restricted strictly to `.test` / `@example.com` emails and blocked against `prod:` deployments):

```bash
node scripts/e2e_staging_fixtures.mjs status
node scripts/e2e_staging_fixtures.mjs seed
```

3. Build and run `npm run test:e2e` — `e2e/run_e2e.mjs` automatically loads `.env.e2e` without storing credentials in tracked repository files. Run `node scripts/e2e_staging_fixtures.mjs cleanup` afterward to remove synthetic `[E2E]` test records.


To execute the 50-judgment Supreme Court & High Court NLP evaluation benchmark (`benchmarks/data/indian_legal_eval_50.json`):

```bash
npm run benchmark
```

## 3. Coding Conventions

- Keep changes additive and backward-compatible across `convex/schema.ts`.
- Follow [`AGENTS.md`](../AGENTS.md) and Convex query/mutation/action patterns cleanly (run `npx convex ai-files install` if local `convex/_generated/ai/guidelines.md` is not present).
- Sanitize all user-facing error states with [`lib/errorMessage.ts`](../lib/errorMessage.ts) (`toStructuredFriendlyError` / `toUserFriendlyError`) and [`components/FriendlyErrorBanner.tsx`](../components/FriendlyErrorBanner.tsx).
- Follow the mandatory Git push checklist in [`AGENTS.md`](../AGENTS.md).
