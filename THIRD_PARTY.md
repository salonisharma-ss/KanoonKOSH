# Third-Party Components, Dependencies & Dataset Licenses

KanoonKOSH integrates open-source libraries, cloud APIs, and permissively licensed evaluation datasets. Before any commercial redistribution, verify all upstream license obligations listed below.

---

## 1. Runtime & Build Dependencies (`package.json`)

| Dependency | Version | License | Purpose in Repository |
| :--- | :--- | :--- | :--- |
| `next` | `^15.5.25` | MIT | Full-stack React framework (App Router & Node API routes) |
| `react` / `react-dom` | `^19.0.0` | MIT | UI rendering & reactive client hooks |
| `convex` | `^1.17.0` | Apache-2.0 / FSL (client MIT/Apache-2.0) | Serverless database, queries, mutations, actions, crons & blob storage |
| `@convex-dev/auth` / `@auth/core` | `^0.0.87` / `0.37.0` | Apache-2.0 / ISC | Session management, Google OAuth 2.0/OIDC & credential authentication |
| `tailwindcss` / `postcss` / `autoprefixer` | `^3.4.17` / `^10.4.20` | MIT | Utility CSS design system |
| `lucide-react` | `^1.47.0` | ISC | Iconography across public pages and workspaces |
| `framer-motion` | `^13.4.1` | MIT | Installed UI motion library (currently retained in `package.json`) |
| `pdfjs-dist` | `^6.5.438` | Apache-2.0 | Browser/Node PDF parsing, worker & standard fonts/CMaps (`public/pdfjs/`) |
| `tesseract.js` | `^7.0.0` | Apache-2.0 | Client-side optical character recognition (OCR) for scanned documents |

## 2. Development & Verification Tooling

| Tooling Package | License | Purpose |
| :--- | :--- | :--- |
| `typescript` | Apache-2.0 | Static type checking (`tsconfig.json` & `convex/tsconfig.json`) |
| `vitest` / `convex-test` / `@edge-runtime/vm` | MIT / Apache-2.0 | Unit, security, billing & in-process Convex backend test suites |
| `@playwright/test` | Apache-2.0 | Automated end-to-end browser verification |
| `eslint` / `eslint-config-next` | MIT | Static code linting |

## 3. Bundled Font & Worker Notices (`public/pdfjs/`)

- `public/pdfjs/cmaps/LICENSE` — Adobe CMap files license (bundled alongside `pdfjs-dist`)
- `public/pdfjs/standard_fonts/LICENSE_FOXIT` — Foxit standard PDF fonts notice
- `public/pdfjs/standard_fonts/LICENSE_LIBERATION` — Liberation Fonts SIL Open Font License notice

## 4. External Cloud APIs (Configured via Environment Secrets)

| Provider | Usage | Notes |
| :--- | :--- | :--- |
| **Google OAuth 2.0 / OIDC** | User Sign-In & Sign-Up | Standard OpenID Connect (`openid email profile`) |
| **Groq API** | LLM Legal Reasoning & Summarization | Zero-retention commercial API tier configured for sensitive legal queries |
| **Google Gemini API** | Citizen Guidance & 768-dim Embeddings | Used per sensitivity policy (`convex/lib/llm.ts`) |
| **Razorpay API** | SaaS Plan Orders, Verification & Webhooks | Server-computed INR/GST verification (`convex/razorpay.ts`) |
| **Sentry** *(optional)* | Privacy-scrubbed exception telemetry | PII/secret scrubbing in `lib/sentry.ts` |

## 5. Benchmark & Corpus Datasets (`benchmarks/` & Legal Ingest)

| Source | License | Usage Status |
| :--- | :--- | :--- |
| `Shreyasrao/Indian-law-supreme-court-judgements-2016` | `CC-BY-4.0` | Used in offline reproducible NLP benchmark (`benchmarks/data/indian_legal_eval_50.json`, 35 SC judgments; requires attribution) |
| `Immanuel30303/Indian-High-Court-Judgments-all` | `CC-BY-4.0` | Used in offline reproducible NLP benchmark (15 HC judgments; requires attribution) |
| Public Indian court orders / statutory feeds | Public Government Records | Supported via optional ingest pipeline (`convex/ingest.ts`, `convex/updates.ts`) |
| **ILDC Corpus** | Non-Commercial Research Only | **Excluded** from commercial product pipelines |
| **External AGPL Repositories (e.g., Twenty CRM)** | AGPL-3.0 | **Excluded** — CRM & DMS implemented natively inside `convex/` |

> **Owner / Legal Review Note:** Before commercial redistribution of bundled benchmark artifacts or ingest corpora, confirm attribution compliance for `CC-BY-4.0` evaluation subsets and verify terms of service for any third-party live RSS/feed sources configured in deployment environments.
