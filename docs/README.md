# KanoonKOSH Public Documentation Index

This directory contains reviewed, public-safe technical documentation for KanoonKOSH. Private operational notes, local credentials, and internal academic reports remain excluded from version control via `.gitignore`.

## Contents

- **[Architecture Overview](ARCHITECTURE.md)** — High-level system design, Next.js + Convex communication model, 73-table domain schema groups, cron jobs, and Legal AI/NLP pipeline.
- **[Local Development & Testing Guide](DEVELOPMENT.md)** — Prerequisites, environment bootstrap, npm scripts, Vitest/Convex tests, Playwright E2E checks, and reproducible NLP benchmarks.
- **[Deployment & Infrastructure Guide](DEPLOYMENT.md)** — Generic Vercel + Convex production rollout steps, Google OAuth callback pattern, Razorpay webhooks, and backup verification scripts.
- **[Security & Privacy Overview](SECURITY.md)** — Authentication design, role/tenant isolation, upload security, PII redaction, HTTP headers, and centralized error sanitization.
- **[Third-Party Attribution](../THIRD_PARTY.md)** — Runtime dependencies, PDF/OCR worker notices, external APIs, and dataset licenses.
- **[Agent Git Policy](../AGENTS.md)** — Mandatory repository hygiene, verification gates, and push rules.
