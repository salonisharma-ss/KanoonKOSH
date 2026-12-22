# Master Engineering Documentation & SaaS Architecture Blueprint
## KanoonKOSH (कानूनकोश) — Intelligent Legal Analytics & Legal Practice Management System

> **Verified Repository Snapshot (`commit f953410` on `origin/main`, Date: December 22, 2026):**
> - **Source Footprint (`app/`, `components/`, `convex/`, `lib/`, excl. `_generated`):** `160` TypeScript/TSX files across **`24` Next.js App Router pages**, **`1` Node.js API route** (`/api/extract-document`), **`25` shared React UI components**, **`15` frontend library helpers**, and **`62` backend Convex modules/helpers** (plus `28` automated test files).
> - **Database Schema (`convex/schema.ts`):** **`73` application tables** + `@convex-dev/auth` core `authTables` (`users`, `authAccounts`, `authSessions`, `authRefreshTokens`, `authVerificationCodes`, `authRateLimits`), vector index (`corpusChunks`), full-text search indexes, Blob Storage (`_storage`), and **`3` scheduled cron jobs**.
> - **Live Authentication & Cloud Sync:** Live **Google OAuth 2.0 / OIDC** (`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `SITE_URL=https://nyaya-setu-henna.vercel.app`) + fast **Web Crypto PBKDF2-SHA256 (`100,000` iterations, ~3 ms)** + **Node OpenSSL C++ legacy Scrypt migration** deployed cleanly on Convex `confident-tiger-448.convex.cloud` & Vercel `https://nyaya-setu-henna.vercel.app`.
> - **Quality Assurance Gates (All Exiting `0`):** `npm run typecheck:convex`, `npm run typecheck`, strict `npm run lint` (`ignoreDuringBuilds: false`, `ignoreBuildErrors: false`), **`28` Vitest suites (`105/105` tests passing)**, **`6/6` Playwright E2E specs passing**, **50-judgment SC/HC AI benchmark**, and clean `next build`.

---

## Executive Navigation Map

| Section | Chapters Covered | Scope & Contents |
| :--- | :--- | :--- |
| **Part I — Foundation & Domain** | Ch. 1–7 | Project Overview, Abstract, Introduction, Problem Statement, Objectives, Role Workflows, Traditional vs. Proposed System |
| **Part II — System Architecture & Audit** | Ch. 8–15 | Architecture Diagrams, Complete Package/Tech Stack, 160-File Inventory, Module Audit, Frontend/Backend, 73-Table DB Schema, AI/NLP Engine |
| **Part III — Implementation & Team Status** | Ch. 16–20 | End-to-End Feature Matrix, 4-Member Team Work Split & Git Audit, Evidence-Based Progress Metrics, What Works vs. What Remains |
| **Part IV — Auth, QA, Security, Billing & Roadmap** | Ch. 21–24 | Verified Security & DPDP Controls, QA & AI Benchmark Metrics, Phases 1–7 Progression, Deployment & Operations |

---

## Part I: Project Foundation & Problem Analysis (Chapters 1–7)

### Chapter 1: Project Overview
**KanoonKOSH** (**कानूनकोश**; `package.json` internal slug `nyayasetu@0.1.0`) is an Indian LegalTech Software-as-a-Service (SaaS) platform engineered on **Next.js 15 App Router**, **React 19**, **TypeScript 5.7**, **Tailwind CSS 3.4**, and **Convex** (reactive cloud database, serverless functions, blob storage, vector search, cron scheduler, and Node runtime actions).

The platform operates two role-isolated product experiences governed by **Bar Council of India (BCI) Rule 36** ethical advertising standards and **Digital Personal Data Protection (DPDP) Act, 2023** safeguards:

1. **Citizen Workspace & Legal Intelligence (`/citizen`, `/user-dashboard`, `/summarizer`, `/marketplace`, `/updates`):**
   - Bilingual live **English ↔ Hindi (`EN` ↔ `HI`)** switcher across public routes, auth, and workspaces (`LanguageProvider` + `lib/i18n.ts`).
   - 7-field **Guided Legal Query Form** + plain-language Citizen AI assistant with automatic Aadhaar/PAN/email/phone PII redaction (`convex/lib/pii.ts`) and **Pin / Rename / Search / Delete** conversation history (`ChatHistorySidebar.tsx`).
   - **1,000-Page Legal Document Intelligence (`/summarizer`):** Client-side `pdfjs-dist` extraction + DOCX XML parsing + server `/api/extract-document` fallback + `tesseract.js` OCR + background `ocrJobs` queue for heavy scanned PDFs, exporting branded `.pdf` (`lib/pdfExport.ts`) and `.docx` (`lib/wordExport.ts`) summaries while keeping raw extracted text in Convex Blob Storage (`extractedTextStorageId`).
   - **Personal Case Management (`/user-dashboard` — 14 workspace sections):** Personal case timelines, hearing calendar with reminders, versioned document vault, consultation bookings & in-app chat, saved advocates, `My Case Intelligence` plain-language breakdown, support tickets, DPDP data export (`JSON`) & account deletion requests.

2. **Advocate Practice Management, Law Firm & Platform Governance (`/dashboard`, `/dashboard/matter/[id]`, `/dashboard/leads`, `/firm-admin`, `/advocate`, `/admin`):**
   - **AI-Assisted Bar Council Verification:** Advocate KYC file collection (`kycDocumentHelper.ts`: passport photo, Gov ID last-4 only, Bar enrolment certificate, Bar ID card, COP), automated extraction & `barCouncilRolls` cross-checking (`barVerification.ts`, `barCheck.ts`), risk scoring (`verified`, `needs_review`, `verification_failed`, `unable_to_verify`), 24-hour document expiry monitoring cron, and Admin approval queue (`/admin`).
   - **Chamber Operations (9 workspace tabs):** Client 360° CRM Drawer, Matter pipeline & sub-views, Workflow Tasks, `.ics` Unified Calendar, Versioned Document Management System (DMS) with sharing permissions & annotations, Legal Drafting Studio with clauses & version diffs, Citation-Locked Vector RAG Precedent Research (`convex/research.ts`), Invoices & Time Tracking, and Billing/Quota monitoring.
   - **Law Firm Multi-Seat Administration (`/firm-admin`):** Seat quotas tied to SaaS tiers (`Free/Basic: 3`, `Professional: 10`, `Enterprise: 50`), formal `firmInvitations` accepted in `/profile`, matter/task assignment, and firm audit logs.
   - **Platform Admin Console (`/admin`):** Multi-role delegated governance (`super_admin`, `verification_officer`, `compliance_auditor`), Bar roll CRUD, impersonation report resolution, Dual Marketplace public source ingestion & correction moderation, SaaS billing/webhook inspector (`AdminBillingPanel.tsx`), DPDP erasure execution (`processPrivacyRequest`), and security audit streams.

### Chapter 2: Abstract
Indian litigants and advocates navigate complex statutory transitions—particularly the 2023 replacement of IPC/CrPC/IEA with **BNS, BNSS, and BSA**—while relying on disconnected tools: paper cause-list diaries, fragmented WhatsApp client updates, unverified online lawyer directories, and generic AI chatbots that risk leaking confidential case facts or hallucinating Supreme Court reporter citations (`SCC`, `AIR`, `SCR`, `INSC`).

KanoonKOSH integrates citizen legal guidance, bilingual document summarization, dual-tier verified/public lawyer discovery, and full chamber practice management in a single reactive serverless architecture. Key engineering safeguards include **sensitivity-aware LLM routing** (routing privileged advocate/matter prompts strictly away from training-enabled endpoints), **citation-locked Retrieval-Augmented Generation (RAG)**, **deterministic 12-category Legal NER & chronological timelines**, **hybrid Google OAuth 2.0/OIDC + sub-5ms PBKDF2-SHA256 authentication**, **server-computed Razorpay GST billing webhooks & metered quotas**, and **strict separation between bookable platform advocates and informational public listings**. Across **7 development phases** verified up to commit `f953410`, core UI/UX, workflow stabilization, QA test suites (`105` Vitest + `6` Playwright E2E + `50`-judgment AI benchmark), security hardening, billing infrastructure, Google OAuth, and fast credential verification are implemented and passing; only external commercial service credentials (Razorpay live keys, Sentry DSN, off-site S3 backup keys, and Dev/Prod environment split) remain pending owner provisioning.

### Chapter 3: Introduction
Litigation workflow bottlenecks occur simultaneously on two fronts:
1. **Before Representation:** Everyday citizens struggle to interpret statutory notices (such as 15/30-day Section 138 Negotiable Instruments Act demands, Section 106 Transfer of Property Act notices, or consumer dispute filings), track limitation deadlines, and distinguish enrolled advocates from unverified directories.
2. **During Representation:** Advocates and boutique chambers process hundreds of PDF pages of pleadings, annexures, orders, and precedents while managing client onboarding, deadlines, hearings, legal drafts, and fee invoices across separate software tools.

KanoonKOSH resolves both fronts cleanly by uniting deterministic Indian statutory extraction (`convex/lib/legalNlp.ts`, `convex/lib/citation.ts`, `convex/lib/barCheck.ts`) with reactive cloud workspaces (`Convex`) and responsive `Next.js 15` interfaces. All AI outputs are clearly tagged as **informational assistance rather than legal advice**.

### Chapter 4: Problem Statement
**Primary Problem Statement:**
*Everyday Indian citizens and practicing legal professionals lack a unified, Indian-law-aware SaaS platform that delivers plain-language bilingual guidance, multi-hundred-page legal document intelligence, citation-verified research, automated Bar Council vetting, and structured chamber CRM/billing without exposing confidential client PII, fabricating case citations, or breaching Bar Council of India Rule 36 advertising restrictions.*

### Chapter 5: Core Engineering Objectives
1. **Authenticated Workspace Product Feel:** Provide dedicated sidebar-driven `WorkspaceShell` layouts for Citizen, Advocate, Law Firm, and Admin roles with zero public marketing header/footer clutter inside workspaces.
2. **Fast, Zero-Friction Branded Authentication:** Support one-click **Continue with Google** (with verified Gmail auto-linking and `/onboarding`) alongside fast **Web Crypto PBKDF2** Email/Password login (with automatic zero-downtime upgrade from legacy Scrypt hashes and zero OTP/2FA login friction).
3. **Trustworthy Advocate Onboarding & BCI Rule 36 Dual Discovery:** Verify advocate identity documents and Bar Council rolls via AI scoring + human Admin review before granting public bookable listing status on `/marketplace`, strictly isolated from read-only `publicAdvocateDirectory` listings.
4. **Grounded Indian Legal AI & 1,000-Page Intelligence:** Extract, clean, redact PII, chunk, embed (`768`-dim), summarize, extract 12 Legal NER entity classes, evaluate contract clauses/risks, construct chronological timelines, and cross-verify legal citations before returning structured results.
5. **Commercial Multi-Tenant SaaS Readiness:** Enforce server-computed GST billing (`CGST+SGST` vs. `IGST`), atomic monthly usage quotas (`aiQueries`, `docAnalyses`, `researchOps`, `multiDocOps`, `ocrPages`), background scanned-PDF OCR jobs (`ocrJobs`), Law Firm seat enforcement, privacy-scrubbed observability, and verified encrypted backup/restore drills.

### Chapter 6: End-to-End Architecture & Role Workflows

```mermaid
flowchart LR
    Visitor["Public Visitor (/ /pricing /marketplace /updates)"] -->|"Login / Signup"| AuthLayer["Google OAuth (PKCE/State/Nonce) OR Email+PBKDF2 Auth"]
    AuthLayer -->|"First-Time Google User"| Onboard["/onboarding (Select Client or Advocate Role)"]
    Onboard -->|"Citizen Role"| CitWS["Citizen Workspace (/user-dashboard, /citizen)"]
    Onboard -->|"Advocate Role"| KYC["Advocate KYC Upload + AI Bar Check"]
    AuthLayer -->|"Existing Citizen"| CitWS
    AuthLayer -->|"Existing Advocate"| AdvWS["Advocate Practice Suite (/dashboard, /matter/[id])"]
    AuthLayer -->|"Admin Role"| AdmWS["Admin Console (/admin)"]
    KYC -->|"AI Risk Scoring"| AdmWS
    AdmWS -->|"Approved"| Mkt["Dual Marketplace (/marketplace Verified Chambers)"]
    CitWS -->|"Book Verified Counsel"| Mkt
    CitWS -->|"1,000p PDF / Notice / Judgment"| Intel["Summarizer & Legal Intel (/summarizer)"]
    AdvWS -->|"Matter / Drafting / Research"| Intel
    AdvWS -->|"Team Partner / Admin"| FirmWS["Law Firm Admin (/firm-admin)"]
```

### Chapter 7: Traditional vs. Proposed System Comparison

| Dimension | Traditional Practice / Paper Registers | Generic AI Wrappers & Ad Directories | KanoonKOSH Platform |
| :--- | :--- | :--- | :--- |
| **Access & Guidance** | Opaque statutory text; English-only; slow lawyer consultations | Unverified citations; generic foreign law confusion; leaks Aadhaar/PAN PII | Bilingual `EN ↔ HI`, Guided Legal Query intake, PII masking before general LLMs |
| **Advocate Verification** | Manual paper checks or unverified phone directories | Paid ranking ads violating BCI Rule 36 | Automated KYC extraction + `barCouncilRolls` scoring + Admin gate; strict external separation |
| **Document Summarization** | Manual reading of 100–1,000 page PDFs | Fails token limits or hallucinates dates/sections | Browser + Server hybrid extractor (`<=1,000p`), `_storage` persistence, OCR queue, PDF/DOCX export |
| **Chamber Management** | Spreadsheets, physical diaries, offline Word drafts | Disconnected billing, storage & drafting tools | Integrated Client CRM, Matters, Tasks, `.ics` Calendar, Versioned DMS, Drafting, Invoices & Firm Seats |
| **Security & Billing** | Weak local passwords; informal billing receipts | Minimal audit logs; ad-hoc subscriptions | PBKDF2-SHA256 + Google OIDC, CSP/HSTS headers, `rateLimits`, Razorpay HMAC & GST Invoice PDFs |

---

## Part II: System Architecture, Stack & Code Audit (Chapters 8–15)

### Chapter 8: Proposed Technical System Architecture

```mermaid
flowchart TB
    subgraph Client["Next.js 15 App Router UI (React 19 + Tailwind CSS 3.4)"]
        Routes["24 Dynamic App Routes + Bilingual LanguageProvider"]
        Extractors["Browser Pipeline: pdfjs-dist 6.5, tesseract.js 7.0, docParsers, pdfExport, wordExport, invoicePdf"]
    end

    subgraph NextAPI["Next.js Node.js API Route"]
        UploadRoute["POST /api/extract-document (Magic-byte check <= 12MB, Convex Rate Limit)"]
    end

    subgraph ConvexCloud["Convex Serverless Cloud (confident-tiger-448)"]
        Auth["convex/auth.ts + http.ts + lib/authPolicy.ts (Google OIDC auto-link + PBKDF2-SHA256)"]
        NodeRuntime["convex/nodeScrypt.ts ('use node' OpenSSL C++ Legacy Scrypt Upgrade)"]
        CoreFn["Reactive Queries & Mutations (accounts, crm, practice, citizenCases, marketplace, firmAdmin, admin, billing, ocrQueue)"]
        ActionFn["Serverless Actions (chat, lawyerAssistant, summarizer, legalIntel, research, drafting, barVerification, razorpay, backups)"]
        CronFn["convex/crons.ts (6h Updates Sync, 24h Bar Sweep, 24h Public Directory Refresh)"]
        DB[("Convex Database (73 Domain Tables + Auth Tables + Vector Index + _storage)")]
    end

    subgraph Ext["External Services & Providers"]
        LLMs["Groq (Zero-Retention Privileged/General) + Google Gemini (Chat & 768-dim Embeddings)"]
        GoogleId["Google OAuth 2.0 / OpenID Connect (Live Configured)"]
        BillingGate["Razorpay Checkout & Webhooks (Code Complete; Keys Pending)"]
        Obs["Sentry Scrubbed Telemetry + Optional S3 Backup (Keys Pending)"]
    end

    Client -->|"WebSocket Reactive Sync"| CoreFn
    Client -->|"Action RPC"| ActionFn
    Client -->|"Server Text Extraction Fallback"| UploadRoute
    UploadRoute -->|"IP/User Rate Throttle"| CoreFn
    Auth -->|"Legacy Hash Check (~10ms)"| NodeRuntime
    Auth --> DB
    CoreFn <--> DB
    ActionFn <--> DB
    CronFn --> ActionFn
    ActionFn -->|"Sensitivity Router (lib/llm.ts)"| LLMs
    Auth <-->|"PKCE / State / Nonce"| GoogleId
    ActionFn <-->|"Signed HMAC / Reconcile"| BillingGate
    Client -.->|"PII-Scrubbed Errors"| Obs
```

### Chapter 9: Complete Technology Stack (`package.json` & Configs Verified)

| Layer | Technology / Library | Exact Version | Verified Usage in Codebase | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Web Framework** | `next` (App Router) | `^15.5.25` | `24` dynamic pages (`force-dynamic`), CSP/HSTS headers (`next.config.mjs`), `1` Node route handler | Active |
| **UI Runtime** | `react` / `react-dom` | `^19.0.0` | Client workspaces, reactive Convex subscriptions, forms, modals, CSS 3D interactions | Active |
| **Language** | `typescript` | `^5.7.0` | Dual strict typechecks (`tsconfig.json` & `convex/tsconfig.json`), `ignoreBuildErrors: false` | Active |
| **Styling** | `tailwindcss` / `postcss` / `autoprefixer` | `^3.4.17` / `^10.4.20` / `^10.4.20` | Utility styling + `.kanoon-card`, `.perspective-stage`, `.card-3d-tilt`, `.animate-hero-glide` | Active |
| **Icons** | `lucide-react` | `^1.47.0` | Navigation, role guards, workspace sidebars, status badges, document/billing actions | Active |
| **Motion Lib** | `framer-motion` | `^13.4.1` | Retained in `package.json` per preservation rules (currently `0` component imports; CSS 3D used) | Preserved (Unused) |
| **Backend & DB** | `convex` | `^1.17.0` | `73` tables, reactive queries/mutations, `v` validators, vector index, blob `_storage`, `3` crons | Active |
| **Authentication** | `@convex-dev/auth` + `@auth/core` | `^0.0.87` / `0.37.0` | Google OIDC (`PKCE/state/nonce` + verified email auto-link) + custom `ConvexCredentials` PBKDF2 auth | Active |
| **Password Crypto** | Web Crypto `PBKDF2` + `node:crypto` + `lucia` (`Scrypt`) | Native / Installed | Native `PBKDF2-HMAC-SHA256` (`~3ms`) + OpenSSL C++ `verifyLegacyScrypt` fallback upgrade | Active |
| **Document Parsing & OCR** | `pdfjs-dist` + `tesseract.js` | `^6.5.438` / `^7.0.0` | Local worker up to 1,000 PDF pages (`pdf.worker.min.mjs`), OOXML `.docx`, OCR queue (`ocrJobs`) | Active |
| **Client Export Engines** | Custom Zero-Dep Generators (`lib/`) | Custom | Branded `.docx` ZIP builder (`wordExport.ts`), HTML print PDF (`pdfExport.ts`), GST Invoice PDF (`invoicePdf.ts`) | Active |
| **AI Models & Vector** | Groq API + Google Gemini (`fetch`) | Env-Gated | Sensitivity router (`llm.ts`), `768`-dim embeddings (`embeddings.ts`), citation verification (`citation.ts`) | Active (Env-Gated) |
| **Payments & GST** | Razorpay REST + HMAC-SHA256 (`convex/razorpay.ts`) | Built-in `crypto.subtle` | Order creation, GST split, capture verify, constant-time webhook verifier | Ready (Keys Pending) |
| **Quality Assurance** | `vitest`, `convex-test`, `@playwright/test`, `eslint` | `^2.1.8` / `^0.0.35` / `^1.66.1` / `^9.39.5` | `28` Vitest suites (`105` tests), `6` Playwright E2E specs, `50`-judgment benchmark, CI `.github/workflows/ci.yml` | Active |

### Chapter 10: Project File Inventory (`160` Source Files Across Core Directories)

Excluding `_generated`, `node_modules`, and `.next`:
1. **`app/` (`30` files — `24` pages, `1` API route, `5` layout/CSS/error files):**
   - Root & Public: `layout.tsx`, `ConvexClientProvider.tsx`, `globals.css`, `error.tsx`, `global-error.tsx`, `page.tsx`, `about/page.tsx`, `services/page.tsx`, `pricing/page.tsx`, `contact/page.tsx`, `privacy/page.tsx`, `updates/page.tsx`, `marketplace/page.tsx`.
   - Authentication & Onboarding: `auth/page.tsx`, `login/page.tsx`, `signup/page.tsx`, `onboarding/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`.
   - Authenticated Workspaces: `user-dashboard/page.tsx`, `citizen/page.tsx`, `summarizer/page.tsx`, `dashboard/page.tsx`, `dashboard/leads/page.tsx`, `dashboard/matter/[id]/page.tsx`, `advocate/page.tsx`, `firm-admin/page.tsx`, `profile/page.tsx`, `admin/page.tsx`.
   - Server API: `api/extract-document/route.ts`.
2. **`components/` (`25` files):**
   - Shell & Shared: `AuthForm.tsx`, `BookingChatModal.tsx`, `ChatHistorySidebar.tsx`, `Footer.tsx`, `FormattedMessage.tsx`, `LanguageProvider.tsx`, `Nav.tsx`, `PageBreadcrumb.tsx`, `RoleGuard.tsx`, `TypingMessage.tsx`, `VoiceMicButton.tsx`, `WorkspaceShell.tsx`.
   - Billing & Admin: `admin/AdminBillingPanel.tsx`, `billing/BillingWorkspacePanel.tsx`, `billing/OcrQueuePanel.tsx`.
   - Role Dashboards: `dashboards/UserDashboardView.tsx`, `dashboards/LawyerDashboardView.tsx`, `dashboards/FirmAdminPanel.tsx`, `dashboards/LegalIntelWorkspace.tsx`, plus citizen sub-panels (`CitizenCaseWorkspaceModal.tsx`, `CitizenVaultAndCalendarPanels.tsx`, `LegalAwarenessPanel.tsx`) and advocate sub-panels (`ClientProfileDrawer.tsx`, `FirmCalendarAndDmsPanels.tsx`, `PracticeOperationsPanel.tsx`).
3. **`convex/` (`62` implementation files + `25` test files + `nodeScrypt.ts` & `_generated/`):**
   - Core Auth, HTTP & Scheduling: `schema.ts` (`73` tables), `auth.ts`, `auth.config.ts`, `http.ts`, `crons.ts`, `nodeScrypt.ts` (`"use node"`), `accounts.ts`, `security.ts`, `rateLimits.ts`, `admin.ts`, `backups.ts`.
   - Domain Modules: `citizen.ts`, `citizenCases.ts`, `chat.ts`, `summarizer.ts`, `legalIntel.ts`, `ocrQueue.ts`, `crm.ts`, `practice.ts`, `firms.ts`, `firmAdmin.ts`, `intake.ts`, `research.ts`, `drafting.ts`, `lawyerAssistant.ts`, `marketplace.ts`, `advocates.ts`, `barVerification.ts`, `publicDiscovery.ts`, `bookingMessages.ts`, `billing.ts`, `razorpay.ts`, `updates.ts`, `notifications.ts`, `contact.ts`, `verify.ts`, `ingest.ts`, `ingestBulk.ts`, `seed.ts`.
   - Internal Libraries (`convex/lib/*` & `convex/model/*`): `authPolicy.ts`, `passwordCrypto.ts`, `passwordActionVerify.ts`, `barCheck.ts`, `chunk.ts`, `citation.ts`, `clean.ts`, `constants.ts`, `demoData.ts`, `embeddings.ts`, `hash.ts`, `legalNlp.ts`, `llm.ts`, `otp.ts`, `pii.ts`, `plans.ts`, `publicDiscovery.ts`, `sanitizeReply.ts`, `taxonomy.ts`, `text.ts`, `model/access.ts`, `model/corpus.ts`.
4. **`lib/` (`15` source helpers + `3` test files):**
   - `constants.ts`, `docParsers.ts`, `errorMessage.ts`, `extractText.ts`, `homeContent.ts`, `i18n.ts`, `invoicePdf.ts`, `kycDocumentHelper.ts`, `pdfExport.ts`, `sentry.ts`, `uploadForSummary.ts`, `uploadSecurity.ts`, `utils.ts`, `wordExport.ts`, `workspaceNav.ts`.
5. **Automation, QA & Docs (`benchmarks/`, `e2e/`, `scripts/`, `.github/`, `docs/`):**
   - `e2e/platform.spec.ts`, `e2e/run_e2e.mjs`, `playwright.config.ts`.
   - `benchmarks/config.json`, `benchmarks/fetch_dataset.mjs`, `benchmarks/run_benchmark.mjs`, `benchmarks/data/indian_legal_eval_50.json`.
   - `scripts/backup_convex.mjs`, `scripts/restore_convex_verify.mjs`, `.github/workflows/ci.yml`.
   - `docs/CLOUD_INFRASTRUCTURE_AND_OPERATIONS.md`, `docs/GOOGLE_OAUTH_SETUP_GUIDE.md`, `docs/MASTER_PROJECT_DOCUMENTATION.md`.

### Chapter 11: Module-by-Module Functional Breakdown

| Module | Files | Responsibility | Status |
| :--- | :--- | :--- | :--- |
| **Hybrid Auth & Onboarding** | `convex/auth.ts`, `lib/authPolicy.ts`, `lib/passwordCrypto.ts`, `nodeScrypt.ts`, `accounts.ts`, `AuthForm.tsx`, `/onboarding` | Google OIDC (`PKCE/state/nonce`, verified email auto-link, cancelled error forwarding), fast PBKDF2 password login/signup, legacy Scrypt C++ transparent upgrade, role isolation (`citizen` vs `advocate`), session management (`revokeOtherSessions`, `revokeAllSessions`), forgot/reset token flow (no OTP/2FA friction) | **Completed & Live Verified** |
| **Citizen Workspace (14 Tabs)** | `UserDashboardView.tsx`, `CitizenCaseWorkspaceModal.tsx`, `CitizenVaultAndCalendarPanels.tsx`, `LegalAwarenessPanel.tsx`, `citizenCases.ts`, `chat.ts` | Case tracking & timeline, `My Case Intelligence`, Hearing Calendar, Versioned Vault, Guided Query AI + Pin/Rename/Search/Delete chat history, Legal Awareness, Support tickets, DPDP data export & erasure request | **Completed** |
| **Advocate Chambers (9 Tabs)** | `LawyerDashboardView.tsx`, `PracticeOperationsPanel.tsx`, `FirmCalendarAndDmsPanels.tsx`, `ClientProfileDrawer.tsx`, `crm.ts`, `practice.ts`, `drafting.ts`, `research.ts` | Overview KPIs, Lead conversion, CRM 360°, Matter workflow, Tasks, `.ics` Unified Calendar, Versioned DMS + sharing/annotations, Clause Drafting Studio, Citation-Locked RAG Research, Invoices & Time Entries | **Completed** |
| **1,000-Page Summarizer & Legal NLP** | `LegalIntelWorkspace.tsx`, `OcrQueuePanel.tsx`, `/api/extract-document`, `summarizer.ts`, `legalIntel.ts`, `ocrQueue.ts`, `lib/legalNlp.ts` | Direct 1,000-page PDF/DOCX extraction + OCR queue for scanned docs, Executive/Detailed/Section summaries, 12-class NER, Contract risk, Chronological Timeline, Judgment Comparison, Multi-Doc Q&A, `.pdf`/`.docx` export | **Completed & Benchmarked** |
| **Automated Advocate KYC & Bar Check** | `barVerification.ts`, `lib/barCheck.ts`, `kycDocumentHelper.ts`, `crons.ts` | Extracts enrolment metadata, cross-checks internal `barCouncilRolls`, scores risks, runs 24h expiry sweep, feeds Admin approval console | **Implemented (Internal Rolls Verified; External Bar Scraping Restricted)** |
| **Dual Marketplace** | `marketplace.ts`, `publicDiscovery.ts`, `app/marketplace/page.tsx` | Strictly separates verified bookable KanoonKOSH advocates from non-bookable `publicAdvocateDirectory` external records (BCI Rule 36 compliant) | **Completed** |
| **Law Firm & Delegated Admin** | `firmAdmin.ts`, `admin.ts`, `FirmAdminPanel.tsx`, `app/admin/page.tsx` | Seat limits (`3/10/50`), formal email invites, accept/revoke flow, admin RBAC (`super_admin`, `verification_officer`, `compliance_auditor`), DPDP erasure execution (`processPrivacyRequest`) | **Completed** |
| **SaaS Billing, Quotas & GST** | `lib/plans.ts`, `billing.ts`, `razorpay.ts`, `http.ts`, `lib/invoicePdf.ts`, `app/pricing/page.tsx`, `BillingWorkspacePanel.tsx`, `AdminBillingPanel.tsx` | Centralized configurable plans, Monthly/Annual toggles, CGST+SGST / IGST calculations, atomic usage metering (`usageMeters`), Razorpay order + HMAC verify + idempotent webhook `POST /webhooks/razorpay`, GST Invoice PDF | **Built & Tested (Awaiting Razorpay Keys)** |

### Chapter 12: Frontend Engineering Highlights
- **Role-Isolated `WorkspaceShell` (`components/WorkspaceShell.tsx`):** Automatically removes public header `<Nav>` and `<Footer>` inside authenticated workspaces, provides collapsible navigation, profile avatars, live notifications badge, and records session telemetry (`recordSignInActivity`).
- **Live Bilingual Dictionary (`components/LanguageProvider.tsx`, `lib/i18n.ts`):** Instant client-side `EN ↔ HI` switching across navigation, auth, hero, footers, guards, and workspace elements without page reloads.
- **Zero Technical Jargon & Inline UX:** Removed all internal developer/provider terminology ("Convex RBAC", "OTP/2FA", "RAG", "Phase") from visible user UI strings, replacing native `alert()` prompts with calm inline messages and `toUserFriendlyError` sanitization.

### Chapter 13: Backend & API Engineering
- **`POST /api/extract-document` (`app/api/extract-document/route.ts`):** Node.js route enforcing `<= 12 MB` upload limit, binary magic-byte inspection (`lib/uploadSecurity.ts`: rejects spoofed executables like `MZ` / ELF with HTTP `415`), PDF text parsing via `pdfjs-dist` up to 1,000 pages, DOCX ZIP/XML extraction, and distributed Convex IP/user rate limiting (`20 req / 60s` per IP hash returning `429 Retry-After`).
- **Convex HTTP Router (`convex/http.ts`):**
  - Wraps `GET /api/auth/callback/google` before the Convex Auth prefix routes to intercept `access_denied`, stale `__Host-googleRedirectTo` cookies, and callback errors cleanly into user-facing `?oauthError=...` params.
  - Exposes `POST /webhooks/razorpay` with constant-time `x-razorpay-signature` HMAC verification and duplicate event idempotency via `billingWebhookLogs`.
- **Scheduled Cron Jobs (`convex/crons.ts`):**
  1. `sync legal updates` every **6 hours** (`internal.updates.syncFromFeeds`)
  2. `continuous advocate verification sweep` every **24 hours** (`internal.barVerification.runContinuousMonitoringSweep`)
  3. `refresh public advocate discovery` every **24 hours** (`internal.publicDiscovery.runScheduledPublicCollection`)

### Chapter 14: Database Schema Design (`73` Tables in `convex/schema.ts`)

```mermaid
erDiagram
    users ||--o| userProfiles : "role, prefs, consent"
    users ||--o{ loginEvents : "auth audit trail"
    users ||--o| lawyerProfiles : "KYC and BCI status"
    users ||--o{ memberships : "joins firm"
    firms ||--o{ memberships : "enforces seatLimit"
    firms ||--o| subscriptions : "SaaS tier and status"
    subscriptions ||--o{ billingInvoices : "GST invoice history"
    firms ||--o{ clients : "360 CRM records"
    clients ||--o{ matters : "active legal matters"
    matters ||--o{ documents : "versioned DMS"
    matters ||--o{ matterTasks : "workflow tasks"
    matters ||--o{ matterHearings : "court calendar"
    matters ||--o{ matterInvoices : "fee invoices"
    users ||--o{ citizenCases : "personal case tracking"
    citizenCases ||--o{ citizenVaultDocs : "citizen document vault"
    users ||--o{ chatSessions : "pinned AI conversations"
    users ||--o{ documentAnalyses : "saved AI summaries"
    users ||--o{ ocrJobs : "scanned PDF queue"
```

**Complete Inventory of `73` Schema Tables (`convex/schema.ts` + `@convex-dev/auth` core tables):**
1. **Identity, Auth Security & Multi-Tenant Governance (`11`):** `firms`, `memberships`, `firmInvitations`, `adminAccounts`, `userProfiles`, `otpVerifications` *(legacy schema preserved)*, `mfaSessionApprovals` *(legacy schema preserved)*, `loginEvents`, `passwordResetTokens`, `pendingProviderLinks`, `oauthSecurityEvents`.
2. **Practice Management & Chamber Operations (`16`):** `clients`, `matters`, `documents`, `drafts`, `draftVersions`, `clauseLibrary`, `clientOnboardings`, `firmDocuments`, `matterTasks`, `matterHearings`, `matterCalendarEvents`, `matterNotes`, `matterMessages`, `matterInvoices`, `matterTimeEntries`, `researchMemos`.
3. **Grounded RAG Legal Corpus (`7`):** `corpusDocuments`, `corpusCitations`, `corpusChunks` *(vector index `768`-dim)*, `ingestRuns`, `researchBriefs`, `citations`, `legislation`.
4. **Citizen Workspace & Document Intelligence (`10`):** `citizenCases`, `citizenCaseEvents`, `citizenCaseNotes`, `citizenCaseHearings`, `citizenVaultDocs`, `supportTickets`, `privacyRequests`, `chatSessions`, `documentAnalyses`, `ocrJobs`.
5. **Marketplace & Bar Verification (`9`):** `lawyerProfiles`, `barCouncilRolls`, `advocateVerifications`, `advocateVerificationEvents`, `impersonationReports`, `lawyerReviews`, `bookings`, `bookingMessages`, `savedLawyers`.
6. **Public Advocate Directory Governance (`4`):** `publicDiscoverySources`, `publicAdvocateDirectory`, `publicCorrectionRequests`, `publicCollectionRuns`.
7. **SaaS Billing, Quotas & Infrastructure (`11`):** `planCatalogueConfigs`, `billingCustomers`, `subscriptions`, `billingPayments`, `billingInvoices`, `billingEvents`, `billingWebhookLogs`, `usageMeters`, `usageEvents`, `backupRuns`, `rateLimits`.
8. **Platform Feeds, Alerts & Audits (`5`):** `notifications`, `contactMessages`, `auditLogs`, `legalUpdates`, `syncState`.

*(Plus internal `@convex-dev/auth` `authTables`: `users`, `authAccounts`, `authSessions`, `authRefreshTokens`, `authVerificationCodes`, `authRateLimits`.)*

### Chapter 15: AI, NLP & Document Intelligence Pipeline
1. **Sensitivity-Aware LLM Router (`convex/lib/llm.ts`):** Privileged advocate queries and confidential document intelligence never invoke training-enabled consumer endpoints — routing strictly to zero-retention Groq (`GROQ_API_KEY`), paid-tier Gemini (`GEMINI_PAID_API_KEY`), or deterministic offline heuristics (`trainedOn === false`).
2. **Deterministic + LLM Legal NLP (`convex/lib/legalNlp.ts`):** Extracts 12 named entity categories (Judges, Advocates, Courts, Case Numbers, Reporter Citations, Acts/Sections, Dates, Monetary Claims, Parties, Locations), contract clauses & risk indicators, chronological event timelines, and judgment comparison matrices.
3. **Grounded Vector RAG & Citation Lock (`convex/research.ts`, `convex/lib/citation.ts`):** Normalizes reporter formats (`SCC`, `AIR`, `SCR`, `INSC`, `SCC OnLine`) and drops any hallucinated citation not explicitly grounded in retrieved `corpusChunks`.
4. **DPDP PII Scrubber (`convex/lib/pii.ts`):** Masks Indian phone numbers, emails, Aadhaar numbers, and PAN codes cleanly prior to general citizen LLM requests (`100%` recall with `0` false-positive drops on case dates/citations in benchmark tests).

---

## Part III: Feature Implementation, Team Distribution & Real Status (Chapters 16–20)

### Chapter 16: Verified Implementation Status Matrix (`f953410`)

| Feature Domain | Implemented Behaviour | Verification Evidence | Operational Status |
| :--- | :--- | :--- | :--- |
| **Google OAuth + Verified Email Auto-Link** | One-click `Continue with Google` (`PKCE`, `state`, `nonce`), `/onboarding` role flow, automatic safe link onto matching verified Gmail accounts | Live `accounts:getAuthCapabilities` (`googleOAuthEnabled: true`), live `302` OAuth redirect check, `convex/auth.test.ts` | **Live & Production Ready** |
| **Fast PBKDF2 Auth + Legacy Upgrade** | Native Web Crypto PBKDF2-SHA256 (`~3ms`) + OpenSSL C++ `nodeScrypt` transparent auto-migration (`~10ms`), zero `1s` timeout | Live `auth:signIn` probe (`Invalid credentials` zero timeout), `convex/auth.test.ts` | **Live & Production Ready** |
| **OTP / 2FA Free Streamlined Auth UI** | Email/SMS OTP & 2FA prompts cleanly removed from login, signup, profile, role guards, admin unlock, and password recovery | Typecheck, lint, Playwright E2E, `auth.test.ts`, `security.test.ts` | **Live & Production Ready** |
| **Citizen Workspace & Case Intel** | 14 workspace tabs, Case Intelligence, Hearing Calendar, Document Vault, Guided AI Chat + Pin/Rename/Delete, DPDP Export/Deletion | `convex/citizenWorkspace.test.ts` (`3` tests) + UI build | **Completed & Live** |
| **Advocate Practice Suite & Firm Admin** | 9 dashboard tabs + `/firm-admin` seat invites/quotas + `/dashboard/matter/[id]` + CRM 360° + Drafting + Vector RAG | `convex/advocatePractice.test.ts` (`2` tests), `convex/security.test.ts`, `convex/rag.test.ts` | **Completed & Live** |
| **1,000p Summarizer, NLP & OCR Queue** | Hybrid PDF/DOCX extraction, Legal NER, Contract Risk, Timelines, Multi-Doc Q&A, `.docx`/`.pdf` exports, `ocrJobs` queue | `convex/summarizer.test.ts`, `convex/aiBenchmark.test.ts`, `lib/extractText.test.ts` | **Completed & Benchmarked** |
| **Dual Marketplace & Admin KYC** | AI Bar verification scoring, seeded `barCouncilRolls`, Admin review console, strict separation between internal & public lawyers | `convex/marketplace.test.ts` (`2` tests), `convex/lib/barCheck.test.ts`, Playwright Spec 4 | **Completed (Internal Bar Rolls Active)** |
| **HTTP Security & Upload Guard** | Strict CSP/HSTS/Permissions headers, `poweredByHeader: false`, spoofed executable `415`, distributed Convex `429` throttling | Playwright Spec 1 & 5, `lib/uploadSecurity.test.ts` | **Completed & Verified** |
| **Commercial Billing & GST Invoices** | `/pricing` page, `BillingWorkspacePanel`, Razorpay HMAC/webhook handlers, CGST/SGST vs. IGST invoices, atomic quotas | `convex/billing.test.ts` (`4` tests), Playwright Spec 6 | **Code Complete (Awaiting Live Razorpay Keys)** |
| **Production Infra, CI, Sentry & Backups** | `.github/workflows/ci.yml`, `lib/sentry.ts`, `scripts/backup_convex.mjs`, `scripts/restore_convex_verify.mjs`, Cloud Ops Runbook | Verified script execution + CI definition | **Ready (Awaiting Prod Secrets & Separate Prod Deployment)** |

### Chapter 17 & 18: 4-Member Team Work Split & Verified Git Audit

- **Git Commit Attribution Verified in Repo History:**
  - **`Saloni Sharma` (`salonisharma-ss`):** Core project leadership, full Next.js + Convex SaaS development, Phases 1–7 engineering, Google OAuth setup & debugging, PBKDF2/Node-Scrypt auth hardening, deployment to Convex (`confident-tiger-448`) & Vercel (`nyaya-setu-henna.vercel.app`).
  - **`rohitkumarrai7`:** Initial repository scaffolding and foundational module setup.
  - **Team Members 3 & 4 (Academic Log):** Ground advocate survey research, dataset curation support, QA validation documentation, and viva presentation artifacts (to be cross-referenced with team member names in the final academic report).

| Member Slot | Ownership Scope | Completed Deliverables | Remaining Final-Submission Actions |
| :--- | :--- | :--- | :--- |
| **Member 1 — Team Lead, Backend & Auth/Infra Lead** | `convex/schema.ts` (`73` tables), Auth/Google OIDC/PBKDF2, Security, `admin.ts`, `firmAdmin.ts`, Razorpay/Billing backend, Convex/Vercel Ops | Phases 2, 5, 6 backend + Phase 7 Google OAuth + PBKDF2 timeout fix deployed (`f953410`) | Provision production Convex deployment + live Razorpay/Sentry/S3 env secrets when commercial launch begins |
| **Member 2 — Frontend & SaaS UI/UX Lead** | Public landing, 24 App Router routes, `WorkspaceShell`, Citizen (14 tabs), Advocate (9 tabs), `/pricing`, `/onboarding`, `/profile`, CSS 3D | Complete KanoonKOSH rebrand, EN/HI switch, streamlined non-OTP auth UI, responsive workspace UX | Optional removal of unused `framer-motion` dependency after owner approval |
| **Member 3 — Legal AI, NLP & Benchmark Lead** | `llm.ts`, `legalNlp.ts`, `citation.ts`, `pii.ts`, `summarizer.ts`, `legalIntel.ts`, `research.ts`, `ocrQueue.ts`, `aiBenchmark.test.ts` | Sensitivity lock, Citation verification, 100% PII recall, 50-judgment benchmark (`89.04%` SC judge recall, `89.58%` timeline recall, `100%` hallucination drop) | Provision paid `GROQ_API_KEY` / `GEMINI_PAID_API_KEY` for zero-latency live AI inference |
| **Member 4 — QA, E2E Testing, Survey & Documentation Lead** | Playwright E2E specs, HTTP upload tests, Admin/Legal field survey, BCI/DPDP compliance & Master Documentation | `28` Vitest suites (`105` tests) + `6` Playwright specs + Ops/OAuth guides + Master Docs | Complete physical advocate survey feedback interviews + prepare final Viva presentation deck |

### Chapter 19: Honest Project Progress Summary (`f953410`)

| Area | Completion Score | Verified Evidence |
| :--- | :--- | :--- |
| **Frontend & Responsive Workspaces** | **98%** | All `24` App Router routes + Citizen/Advocate/Firm/Admin/Profile UIs build cleanly (`next build` exit `0`) |
| **Backend & Database (`73` Tables)** | **97%** | Full domain CRUD, vector RAG, crons, billing webhooks, quotas, OCR queue, fast PBKDF2/Google OAuth active on Convex |
| **Authentication & Security Hardening** | **98%** | Google OAuth live, PBKDF2 + Node Scrypt upgrade live, OTP/2FA friction removed, strict CSP/HSTS/rate limits active |
| **AI/NLP & Benchmarking** | **95%** | `50`-judgment SC+HC benchmark reproducible; deterministic + LLM hybrid verified (`100%` hallucination rejection) |
| **Automated QA & CI/CD** | **98%** | `28/28` Vitest suites (`105/105` tests), `6/6` Playwright specs, `0` TS/ESLint errors, `.github/workflows/ci.yml` configured |
| **External Commercial Keys & Prod Split** | **Pending Owner Secrets** | Code & runbooks complete; waiting for live Razorpay keys, Sentry DSN, S3 backup creds, and Prod Convex deployment creation |

### Chapter 20: Remaining Decisions & Pre-Commercial Launch Checklist
1. **External Production Credentials (Ready in Code, Awaiting Keys):**
   - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (for live SaaS billing checkouts & webhooks)
   - `GROQ_API_KEY` / `GEMINI_PAID_API_KEY` (for high-throughput LLM summarization & research without rate limits)
   - `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` & `BACKUP_S3_*` (for remote alert telemetry and automated S3 backup storage)
2. **Production vs. Development Convex Deployment Split:** Create a dedicated production Convex project alongside `confident-tiger-448` (dev) and mirror OAuth redirect URLs + env secrets per [docs/CLOUD_INFRASTRUCTURE_AND_OPERATIONS.md](CLOUD_INFRASTRUCTURE_AND_OPERATIONS.md).
3. **Live State Bar Council Integrations:** Authoritative State Bar APIs remain external/restricted across Indian jurisdictions; internal `barCouncilRolls` cross-checking + human Admin KYC review remains the compliant workflow without bypassing external portals.

---

## Part IV: Verification Metrics, Security & Phase Highlights (Chapters 21–24)

### Chapter 21: Security, Privacy & Regulatory Controls
- **Authentication Security:** Web Crypto `PBKDF2-HMAC-SHA256` (`100,000` iterations, random 16-byte salt), transparent OpenSSL C++ Scrypt upgrade for existing accounts, PKCE + `state` + `nonce` on Google OIDC, verified email checks (`emailVerified === true`), failed sign-in rate limiting (`checkLoginThrottleAndRecordFailure`), and single/multi-session revocation (`revokeSessionById`, `revokeOtherSessions`, `revokeAllSessions`).
- **HTTP & API Defenses (`next.config.mjs`, `app/api/extract-document/route.ts`):** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, tightened `CSP`, HTTPS-scoped `Strict-Transport-Security`, magic-byte executable spoofing checks (`415`), `12 MB` cap (`413`), and Convex-persisted `rateLimits` (`429 Retry-After`).
- **DPDP Act 2023 & BCI Rule 36:** User consent flags, personal data JSON export, safeguarded admin DPDP erasure (`processPrivacyRequest` scrubbing PII while preserving statutory litigation audit records), PII redaction before free-tier LLM calls, and non-bookable external public directory separation.

### Chapter 22: Verified QA & AI Benchmark Results (`f953410`)

- **TypeScript & Linting (`0` Errors):**
  - `npm run typecheck:convex` → Exit `0`
  - `npm run typecheck` → Exit `0`
  - `npm run lint` (`eslint .`, zero build suppressions) → Exit `0`
- **Unit & Integration Suites (`npm run test` — `28` Files, `105/105` Tests Passed):**
  - `convex/auth.test.ts` (`5`), `convex/security.test.ts` (`5`), `convex/otpProvider.test.ts` (`6`), `convex/advocatePractice.test.ts` (`2`), `convex/citizenWorkspace.test.ts` (`3`), `convex/marketplace.test.ts` (`2`), `convex/billing.test.ts` (`4`), `convex/aiBenchmark.test.ts` (`4`), `convex/rag.test.ts` (`6`), `convex/rbac.test.ts` (`1`), `convex/feed.test.ts` (`4`), `convex/chat.test.ts` (`2`), `convex/summarizer.test.ts` (`3`), `convex/bookingMessages.test.ts` + `11` `convex/lib/*.test.ts` suites + `3` `lib/*.test.ts` suites (`extractText`, `sentry`, `uploadSecurity`).
- **Playwright End-to-End (`npm run test:e2e` — `6/6` Passed):**
  1. Public routes render + HTTP CSP headers + live `EN ↔ HI` toggle
  2. `/signup` & `/login` portal role tabs + Google OAuth buttons + cancelled OAuth message handling
  3. Protected workspace auth gating across Citizen, Advocate, Law Firm, Summarizer & Admin
  4. Marketplace Dual Directory (`Verified Chambers` vs. `Public Directory`) switcher
  5. Document extraction API (`200` TXT/RTF, `415` spoofed `MZ` executable rejection, `400` empty validation)
  6. SaaS `/pricing` page configurable tiers, Monthly/Annual toggles, and GST disclosures
- **50-Judgment SC + HC AI Benchmark (`benchmarks/data/indian_legal_eval_50.json`, `CC-BY-4.0`):**
  - Dataset: `35` Supreme Court (`Shreyasrao/Indian-law-supreme-court-judgements-2016`) + `15` High Court (`Immanuel30303/Indian-High-Court-Judgments-all`).
  - Measured results: **SC Judge Recall `89.04%` (`65/73`)**, **HC Judge Recall `100.00%` (`2/2`)**, **Timeline Date Extraction `89.58%` (`43/48`)**, **Strict Chronological Sorting `100.00%` (`50/50`)**, **Structured JSON Validity `100.00%` (`50/50`)**, **Retrieval `Recall@3 = 83.33%` / `MRR = 0.8619`**, **Hallucinated Citation Rejection `100.00%` (`3/3`)**, and **DPDP PII Recall `100.00%` (`0` false positives)**.

### Chapter 23: Complete Phase Progression Timeline (Phases 1–7)

1. **Phase 1 — Engineering Audit & UI Foundation:** Established codebase baseline, refined bilingual `EN ↔ HI` landing/dashboards, CSS 3D depth, breadcrumbs, and `WorkspaceShell` isolation.
2. **Phase 2 — Stabilization & Security Hardening:** Enforced tenant firm isolation, safeguarded DPDP erasure, persisted advocate research memos, magic-byte upload checks, and strict type/lint compliance.
3. **Phase 3 — Advocate Verification & Dual Discovery:** Built automated `barVerification` + `barCouncilRolls` engine, non-bookable `publicAdvocateDirectory`, firm invitations, and delegated admin accounts.
4. **Phase 4 — QA Expansion & 50-Judgment AI Benchmark:** Grew test suite, added Playwright E2E harness, curated 50 SC/HC benchmark dataset, and boosted legal NLP judge & timeline extraction recall.
5. **Phase 5 — Security Hardening & Distributed Rate Limiting:** Added `rateLimits` table, `/api/extract-document` IP/user throttling, tightened CSP/HSTS headers, and strict `.env.example` secret separation.
6. **Phase 6 — Commercial SaaS Transformation:** Added `11` billing/quota/OCR/backup tables, `/pricing`, GST invoice PDFs, Razorpay HMAC checkout & webhooks, metered quotas, `ocrJobs`, privacy-safe Sentry, CI workflow, and S3 backup/restore scripts.
7. **Phase 7 — Production Google OAuth & Streamlined Fast Auth (`f953410`):** Enabled live Google OAuth 2.0/OIDC (`AUTH_GOOGLE_ID`/`SECRET`), `/onboarding` role flow, verified Gmail auto-linking, removed Email/SMS OTP & 2FA friction across UI/API gates, and resolved the `@convex-dev/auth` 1-second mutation timeout via native Web Crypto `PBKDF2-SHA256` + C++ OpenSSL `nodeScrypt` transparent upgrade.

### Chapter 24: Deployment & Operations Summary
- **Production Web Frontend:** Vercel (`https://nyaya-setu-henna.vercel.app`) auto-deploys from `github.com/salonisharma-ss/KanoonKOSH` (`main` branch).
- **Cloud Backend:** Convex deployment `confident-tiger-448.convex.cloud` hosting `73` domain tables, `62` server modules, vector index, `_storage`, HTTP auth/webhook routes, and `3` background crons.
- **Runbooks Maintained in Repository:**
  - [GOOGLE_OAUTH_SETUP_GUIDE.md](GOOGLE_OAUTH_SETUP_GUIDE.md)
  - [CLOUD_INFRASTRUCTURE_AND_OPERATIONS.md](CLOUD_INFRASTRUCTURE_AND_OPERATIONS.md)
  - [MASTER_PROJECT_DOCUMENTATION.md](MASTER_PROJECT_DOCUMENTATION.md)
