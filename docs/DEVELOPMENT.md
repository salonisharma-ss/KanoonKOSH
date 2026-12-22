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

To execute the 50-judgment Supreme Court & High Court NLP evaluation benchmark (`benchmarks/data/indian_legal_eval_50.json`):

```bash
npm run benchmark
```

## 3. Coding Conventions

- Keep changes additive and backward-compatible across `convex/schema.ts`.
- Follow [`AGENTS.md`](../AGENTS.md) and Convex query/mutation/action patterns cleanly (run `npx convex ai-files install` if local `convex/_generated/ai/guidelines.md` is not present).
- Sanitize all user-facing error states with [`lib/errorMessage.ts`](../lib/errorMessage.ts) (`toStructuredFriendlyError` / `toUserFriendlyError`) and [`components/FriendlyErrorBanner.tsx`](../components/FriendlyErrorBanner.tsx).
- Follow the mandatory Git push checklist in [`AGENTS.md`](../AGENTS.md).
