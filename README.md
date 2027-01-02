<div align="center">

# ⚖️ KanoonKOSH (कानूनकोश)

### 🧠 Intelligent Legal Analytics • 📄 Document Intelligence • 🏛️ Legal Practice Management for India

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Convex](https://img.shields.io/badge/Convex-73%20Tables-EE342F?style=for-the-badge)](https://convex.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Vitest-134%20Tests-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E%20Verified-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)
[![CI & Quality Gate](https://github.com/salonisharma-ss/KanoonKOSH/actions/workflows/ci.yml/badge.svg)](https://github.com/salonisharma-ss/KanoonKOSH/actions/workflows/ci.yml)

</div>

---

**KanoonKOSH** is a full-stack Indian LegalTech web platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, and **Convex**. It provides dedicated workspaces for citizens, practicing advocates, law firms, and platform administrators — combining bilingual (`English ↔ Hindi`) legal guidance, large-document summarization, citation-checked precedent research, dual-tier lawyer discovery, and chamber practice management.

---

## 📌 1. Problem Statement

Both everyday citizens and legal practitioners in India face structural workflow friction:
- 📜 **Opaque Legal Language:** Citizens struggle to understand lengthy notices, agreements, court orders, and recent criminal-law transitions (**BNS, BNSS, BSA 2023**) in everyday Hindi or English.
- 🗂️ **Fragmented Practice Tools:** Advocates and small chambers often track clients, hearings, tasks, drafts, and billing across disconnected spreadsheets and paper diaries.
- ⚠️ **AI Privacy & Hallucination Risks:** Generic AI chatbots can fabricate Indian case citations or risk exposing personally identifiable information (Aadhaar, PAN, mobile numbers) when uploading confidential filings.
- 🔎 **Unverified Directories:** Public lawyer listings frequently mix unverified directory entries with platform-registered advocates.

## 💡 2. Proposed Solution

KanoonKOSH unifies citizen legal literacy and advocate practice management inside role-isolated workspaces (`WorkspaceShell`), backed by:
- ⚖️ **Deterministic Indian Statutory Extraction** (`convex/lib/legalNlp.ts`, `convex/lib/citation.ts`)
- 🔐 **PII Redaction & Sensitivity-Aware LLM Routing** (`convex/lib/pii.ts`, `convex/lib/llm.ts`)
- 🔑 **Hybrid Google OAuth + Fast PBKDF2 Authentication** (`convex/auth.ts`, `convex/lib/passwordCrypto.ts`)
- 📋 **BCI Rule 36 Dual Discovery** strictly separating verified bookable advocates from read-only public listings on `/marketplace`

> [!NOTE]
> **Informational Notice:** AI summaries, extracted points, and assistant responses in KanoonKOSH are strictly informational aids grounded in provided documents or corpus sources and are not a substitute for formal advice from a qualified advocate.

---

## ✨ 3. Main Features Implemented

### 👤 Citizen Workspace (`/user-dashboard`, `/citizen`, `/summarizer`)
- 🌐 **Bilingual Live Interface (`EN ↔ HI`):** Instant English ↔ Hindi switcher persisted in browser storage and synced to signed-in user profiles (`accounts:setPreferredLanguage`).
- 💬 **Guided Legal AI Assistant & Chat History:** Plain-language Q&A with a 7-field guided intake option, Aadhaar/PAN/phone PII masking before general-tier AI calls, and **Pin / Rename / Search / Delete** conversation controls (`ChatHistorySidebar.tsx`).
- 📅 **Personal Cases, Calendar & Vault (`/user-dashboard`):** Case tracking timeline, `My Case Intelligence` plain-language breakdown, hearing calendar with scheduled 48-hour reminder notifications, versioned Document Vault, Legal Awareness Centre, support tickets, and DPDP data export / erasure requests.
- 🤝 **Consultation Booking & Messaging:** Search verified advocates on `/marketplace`, send consultation requests, and exchange booking messages inside `BookingChatModal.tsx`.

### 👨‍⚖️ Advocate Practice Suite (`/dashboard`, `/dashboard/matter/[id]`, `/dashboard/leads`, `/advocate`)
- 📇 **Chambers CRM & Matter Management:** 360° Client Drawer, matter intake/closure workflows, task tracking, hearing schedules, unified `.ics` calendar export, invoices, and time tracking.
- 📁 **Versioned Document Management System (DMS):** Matter-wise storage with sharing controls (`firm_only` vs. `shared_client`), version history, annotations, and inline statutory review.
- ✍️ **Legal Drafting Studio & Privileged AI Assistant:** Clause library, versioned drafts, and grounded vector RAG precedent research (`convex/research.ts`).
- 🪪 **Advocate KYC & Bar Enrollment Upload:** Structured onboarding capturing Bar Council enrollment details, government ID (last 4 digits stored), passport photo, and Bar documents (`kycDocumentHelper.ts`).

### 🏛️ Law Firm Management (`/firm-admin`)
- 👥 **Multi-Seat Firm Workspace:** Member roles (`firm_admin`, `lawyer`), formal email invitations (`firmInvitations`), seat-limit enforcement (`Free/Basic: 3`, `Professional: 10`, `Enterprise: 50`), matter assignment, workload tracking, firm documents, and audit logs.

### 🛡️ Platform Admin Capabilities (`/admin`)
- 🔑 **Delegated Role Governance:** Supports `super_admin`, `verification_officer`, and `compliance_auditor` alongside `ADMIN_ACCESS_KEY` and `ADMIN_EMAILS`.
- ✅ **Compliance & Operations Console:** Advocate KYC verification review, `barCouncilRolls` management, impersonation report handling, Dual Marketplace external source/correction moderation, billing/webhook/backup inspection (`AdminBillingPanel.tsx`), and safeguarded DPDP erasure processing (`processPrivacyRequest`).

### 🧠 Legal AI & Document Intelligence (`/summarizer`, `convex/legalIntel.ts`)
- 📄 **Hybrid Extraction up to 1,000 Pages:** Browser `pdfjs-dist` parsing + OOXML `.docx` XML reader + Node API route `/api/extract-document` fallback + `tesseract.js` OCR and durable `ocrJobs` queue for scanned PDFs.
- 🎛️ **Unified 7-Category Intelligence & Configurable Output:** Auto-classifies legal notices, court judgments, court orders, agreements/contracts, petitions, acts/regulations, and other legal documents with manual category override without re-uploading, strict separation between **Extracted Document Facts** (`[Para X]`) and **AI-Generated Explanations**, independent **Explanation Language** (`15` registry entries in `lib/indianLanguages.ts` with honest fallback disclosures) and **Complexity Level**, follow-up document Q&A, 12-category Legal NER, chronological timeline, contract risk review, judgment comparison, and unified TXT / Word (`.docx`) / Print-PDF exports.

---

## 🛠️ 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| 🎨 **Frontend** | Next.js 15 (`App Router`), React 19, TypeScript 5.7, Tailwind CSS 3.4, `lucide-react` |
| ⚡ **Backend & DB** | Convex (73 application tables + `@convex-dev/auth` core tables, reactive queries/mutations, actions, vector index, blob `_storage`, cron jobs) |
| 🔐 **Authentication** | `@convex-dev/auth` + `@auth/core` (Google OAuth 2.0 / OIDC with PKCE/State/Nonce + fast Web Crypto PBKDF2-SHA256 & C++ Node Scrypt migration) |
| 📄 **Docs & OCR** | `pdfjs-dist` (local worker & CMaps in `public/pdfjs/`), `tesseract.js`, custom browser `.docx`/`.pdf` exporters (`lib/`) |
| 🤖 **AI & Legal NLP** | Sensitivity-aware routing (`convex/lib/llm.ts`: Groq / Gemini / deterministic fallback), `768`-dim embeddings, deterministic Legal NER & citation verifier |
| 💳 **Billing & Webhooks** | Razorpay REST order/capture + constant-time HMAC-SHA256 webhook verification (`convex/razorpay.ts`, `convex/http.ts`) |
| 🧪 **Testing & CI** | Vitest + `convex-test` (`@edge-runtime/vm`), Playwright (`e2e/`), ESLint 9, GitHub Actions (`.github/workflows/ci.yml`) |

---

## 📁 5. Repository Structure

```text
KanoonKOSH/
├── README.md                     # Project overview, setup, commands, and status
├── AGENTS.md                     # Coding agent guidelines & mandatory Git push policy
├── THIRD_PARTY.md                # Dependency, font, API, and dataset license notices
├── SECURITY.md                   # Implemented security controls & vulnerability reporting
├── .env.example                  # Safe placeholder environment template
├── .gitignore                    # Exclusion rules for secrets, backups, build & local artifacts
├── .nvmrc                        # Target Node.js runtime version (22)
├── package.json                  # Scripts and dependency manifest
├── package-lock.json             # Locked dependency tree
│
├── .github/
│   ├── dependabot.yml            # Automated npm & Actions dependency update checks
│   ├── pull_request_template.md  # Pre-merge verification checklist
│   └── workflows/ci.yml          # Automated lint, typecheck, test, benchmark, build & E2E gate
│
├── docs/                         # Reviewed public engineering documentation
│   ├── README.md                 # Documentation index
│   ├── ARCHITECTURE.md           # System architecture, 73-table schema & AI pipeline
│   ├── DEVELOPMENT.md            # Local setup, scripts, tests & benchmark guide
│   ├── DEPLOYMENT.md             # Generic Convex + Vercel deployment & webhook setup
│   └── SECURITY.md               # Auth, upload validation, PII masking & HTTP header summary
│
├── app/                          # Next.js 15 App Router (24 pages + /api/extract-document)
├── components/                   # Shared UI, WorkspaceShell, dashboards, billing & OCR panels
├── convex/                       # Convex schema, backend modules, lib helpers & test suites
├── lib/                          # Client parsers, extractors, i18n, error sanitization & exports
├── public/                       # Static images, PDF.js worker & font/CMap assets
├── scripts/                      # Backup, staging restore verification & Convex env helpers
├── types/                        # Shared TypeScript interfaces
├── e2e/                          # Playwright E2E runner and specifications
└── benchmarks/                   # 50-judgment SC/HC reproducible NLP benchmark scripts & report
```

---

## ⚙️ 6. Local Setup & Environment Configuration

### Prerequisites
- 🟢 **Node.js** `>= 20` (recommended: `22`, see [`.nvmrc`](.nvmrc))
- 📦 **npm** (bundled with Node.js)
- ⚡ A free [Convex](https://convex.dev) account for local backend syncing (`npx convex dev`)

### Installation Steps
1. **Clone & install dependencies cleanly:**
   ```bash
   git clone https://github.com/salonisharma-ss/KanoonKOSH.git
   cd KanoonKOSH
   npm ci
   ```
2. **Copy the placeholder environment template:**
   ```bash
   cp .env.example .env.local
   ```
3. **Initialize local Convex backend configuration** *(populates `NEXT_PUBLIC_CONVEX_URL` and `NEXT_PUBLIC_CONVEX_SITE_URL` in `.env.local`)*:
   ```bash
   npx convex dev --once
   ```
4. **Configure optional variables** *(AI, OAuth, Admin, Billing)* using `npx convex env set <KEY> <VALUE>`. Never commit `.env.local` or expose backend keys via `NEXT_PUBLIC_*`. See [`.env.example`](.env.example) and [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

---

## 🧪 7. Development, Testing & Verification Commands

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | 🚀 Runs Next.js (`dev:web`) and Convex (`dev:convex`) concurrently |
| `npm run typecheck` | 🔍 Runs strict TypeScript checks on Next.js app, components, and libs |
| `npm run typecheck:convex` | 🔍 Runs strict TypeScript checks on `convex/` backend code |
| `npm run lint` | 🧹 Runs ESLint across all workspace source files (`eslint .`) |
| `npm run test` | ✅ Executes all 34 Vitest unit, security, billing, and integration test suites |
| `npm run benchmark` | 📊 Executes the 50-judgment SC/HC AI & NLP benchmark suite (`benchmarks/`) |
| `npm run build` | 🏗️ Builds the production Next.js App Router bundle |
| `npm run test:e2e` | 🌐 Runs the Playwright browser verification suite against a local production build |

---

## ☁️ 8. Deployment & Security Overview

- 🌐 **Deployment Model:** Frontend hosts on **Vercel** (`vercel.json`); reactive data, auth, storage, cron jobs, and webhooks host on **Convex** (`convex.json`). See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- 🔒 **Security Controls:** Google OAuth 2.0/OIDC (`PKCE`, `state`, `nonce`) + fast `PBKDF2-SHA256` password hashing (`100,000` iterations) + Node C++ legacy Scrypt upgrade, upload magic-byte rejection (`415`), Convex-backed `/api/extract-document` rate limiting (`429 Retry-After`), PII masking prior to citizen AI calls, HTTP CSP/HSTS headers (`next.config.mjs`), and sanitized bilingual error banners (`lib/errorMessage.ts`). See [`SECURITY.md`](SECURITY.md) and [`docs/SECURITY.md`](docs/SECURITY.md).

---

## 📚 9. Documentation & Attribution

- 📖 **Documentation Index:** [`docs/README.md`](docs/README.md)
- 🏗️ **System Architecture:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- 💻 **Developer Guide & Tests:** [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md)
- 🚀 **Deployment Guide:** [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
- 🛡️ **Security & Compliance:** [`docs/SECURITY.md`](docs/SECURITY.md) & [`SECURITY.md`](SECURITY.md)
- 📜 **Third-Party Licenses & Datasets:** [`THIRD_PARTY.md`](THIRD_PARTY.md)
- 🤖 **Agent Contribution & Push Rules:** [`AGENTS.md`](AGENTS.md)

---

## 📊 10. Current Project Status & Known Limitations

- ✅ **Active Engineering State:** Core Citizen, Advocate, Law Firm, Admin, Unified Legal Summarizer, Bilingual `EN ↔ HI` switcher, Error Handling, Google OAuth, PBKDF2 authentication, and Billing/OCR backend workflows pass TypeScript (`typecheck` & `typecheck:convex`), ESLint, Vitest (`34` suites / `134` tests), production `next build`, and Playwright (`17` defined specs in `e2e/`: `8` public/platform specs + `9` isolated authenticated specs that run against a configured non-production test deployment).
- ⚠️ **Known Limitations & External Dependencies:**
  - 🔑 **External Service Credentials:** Live Razorpay payments, high-quota Groq/Gemini inference, Sentry error forwarding, and external Resend/Twilio notifications require operator-provided API keys in Convex/Vercel environment settings. When LLM keys are absent, AI features gracefully use deterministic offline extraction/fallback logic.
  - 🏛️ **Bar Council Verification Scope:** Automated checks cross-reference the application's seeded `barCouncilRolls` registry and uploaded KYC evidence; direct automated querying of external State Bar Council websites is not active where official public APIs are unavailable.
  - 📝 **Licensing Notice:** Proprietary — All Rights Reserved. See [`LICENSE`](LICENSE) for ownership terms and [`THIRD_PARTY.md`](THIRD_PARTY.md) for upstream component and `CC-BY-4.0` benchmark dataset notices.
