<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

---

## Standard Git Contribution & Push Policy (Mandatory)

All contributors and AI coding agents must follow this repository hygiene workflow before pushing to GitHub:

1. **Inspect Working State:** Run `git status`, `git branch -vv`, and `git remote -v`.
2. **Audit Changes:** Review all staged and unstaged modifications plus every newly created file.
3. **Never Blindly Stage All:** Avoid `git add .` or `git add -A` without reviewing each path first; stage explicit file paths cleanly.
4. **Zero Secrets / Private Files:** Never commit `.env` files, real API keys, OAuth secrets, webhook secrets, database backups, local logs, private legal documents, personal user data, or internal planning/showcase documents.
5. **Enforce Quality Gates Locally:** Before pushing code, run:
   - `npm run typecheck:convex`
   - `npm run typecheck`
   - `npm run lint`
   - `npm run test`
   - `npm run build` (and `npm run test:e2e` for UI/route/API changes)
6. **Inspect Final Diff & Commit Cleanly:** Review `git diff --cached`, write a descriptive commit message, and push only to the intended branch.
7. **No Destructive Git Commands:** Never run force-push (`--force`), `git reset --hard`, or history rewrites without explicit owner approval. Preserve unrelated work in progress.
8. **Verify Remote & Deployment:** Confirm the remote commit after pushing and verify live deployment status if auto-deploy is active.
