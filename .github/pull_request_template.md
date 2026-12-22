## Summary

- Describe what changed and why.

## Scope & Preservation Check

- [ ] Changes stay strictly within the intended feature/fix scope (unrelated work preserved).
- [ ] Reviewed `git status` and staged files explicitly (no blind `git add .`).
- [ ] Confirmed zero `.env` files, real API keys, OAuth secrets, backups, or internal/private documents are included.

## Verification Checklist

- [ ] `npm run typecheck:convex` passes
- [ ] `npm run typecheck` passes
- [ ] `npm run lint` passes
- [ ] `npm run test` passes
- [ ] `npm run build` passes
- [ ] `npm run test:e2e` passes (when UI, routes, or APIs change)
