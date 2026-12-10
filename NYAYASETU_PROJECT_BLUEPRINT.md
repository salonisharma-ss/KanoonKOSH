# NyayaSetu — Complete Project Architecture, Tech Stack, Progress & Production Roadmap

> **Document Purpose:** Complete technical & product blueprint of **NyayaSetu (Intelligent Legal Analytics & Legal Practice Management System)** covering everything currently built in the codebase, exact architecture & workflow diagrams, and a phased roadmap of everything still pending to reach full enterprise production readiness.

---

## 1. Platform Overview & Live Setup

- **Platform Name:** NyayaSetu (`nyayasetu@0.1.0`)
- **Compliance Alignment:** Designed around Bar Council of India (BCI) Rule 36 non-solicitation norms & DPDP Act 2023 privacy principles (automated PII redaction before LLM inference, private Convex file storage for KYC documents).
- **Live Frontend Deployment:** Vercel (`https://nyaya-setu-henna.vercel.app/`)
- **Source Repository:** GitHub (`https://github.com/salonisharma-ss/Nyaya-Setu`, branch `main`)
- **Backend / Database Deployment:** Convex (`dev:confident-tiger-448` / `https://confident-tiger-448.convex.cloud`)

---

## 2. Exact Tech Stack

### Frontend & UI Layer
| Technology | Version (`package.json`) | Purpose in NyayaSetu |
|---|---|---|
| **Next.js (App Router)** | `^15.5.25` | Full-stack React framework, routing (`app/`), API routes (`/api/extract-document`) |
| **React & React DOM** | `^19.0.0` | Component UI & state management |
| **TypeScript** | `^5.7.0` | Strict static typing (`tsconfig.json`, `convex/tsconfig.json`) |
| **Tailwind CSS** | `^3.4.17` | Responsive design system, theme styling (`app/globals.css`) |
| **Framer Motion** | `^13.4.1` | Interactive animations & UI transitions |
| **Lucide React** | `^1.47.0` | Platform iconography |
| **Custom i18n Layer** | `lib/i18n.ts` | Bilingual live switching (**English `EN` <-> Hindi `HI`**) via `LanguageProvider` |

### Document Processing, OCR & Export Engine
| Technology / Module | Version / Path | Purpose in NyayaSetu |
|---|---|---|
| **PDF.js (`pdfjs-dist`)** | `^6.5.438` | Client-side multi-page PDF text extraction (supports up to 1,000-page PDFs) |
| **Tesseract.js** | `^7.0.0` | Client-side OCR fallback for scanned legal notices/images |
| **Custom Word Exporter** | `lib/wordExport.ts` | Zero-dependency OpenXML `.docx` generator (`exportSummaryDocx`) |
| **Custom PDF Exporter** | `lib/pdfExport.ts` | Unicode (English + Devanagari Hindi) formatted Print-to-PDF generator (`exportFormattedPdf`) |
| **Upload Staging Helper** | `lib/uploadForSummary.ts` | Stores raw extracted document text in Convex File Storage (`extractedTextStorageId`) to stay under Convex 1 MiB document limits & hide raw extraction from end users |

### Backend, Database, Auth & AI
| Technology / Module | Purpose in NyayaSetu |
|---|---|
| **Convex (`^1.17.0`)** | Serverless real-time database, reactive queries, mutations, Node/edge actions, file storage (`_storage`), vector search (`by_embedding`), full-text search, and cron jobs (`convex/crons.ts`) |
| **Convex Auth (`@convex-dev/auth` `^0.0.87`, `@auth/core` `0.37.0`)** | Session management + Scrypt password hashing (`Password` provider in `convex/auth.ts`) + isolated RBAC (`citizen`, `lawyer`, `firm_admin`) |
| **AI & Legal RAG Pipeline** | Legal Chat Assistant, Role-based Summarizer (`citizen` plain-language vs `advocate` statutory/provisions), Legal Drafting Studio (`convex/drafting.ts`), Citation Verifier (`convex/verify.ts`) & PII Redaction (`convex/lib/pii.ts`) |

### Testing & Quality Tooling
| Tool | Version | Purpose |
|---|---|---|
| **Vitest + `convex-test`** | `^2.1.8` / `^0.0.35` | 15 test suites, 56 automated unit & backend integration tests (`rbac`, `summarizer`, `chat`, `rag`, `pii`, `citation`, `feed`, `bookingMessages`, etc.) |
| **TypeScript CLI (`tsc`)** | `^5.7.0` | Dual checks: `npm run typecheck` & `npm run typecheck:convex` |

---

## 3. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Client Browser (Next.js 15 App Router + React 19 + Tailwind)"]
        PUB["Public Pages<br/>/ , /about , /services , /contact , /privacy , /updates , /marketplace"]
        AUTH["Auth & Onboarding<br/>/login , /signup , /auth , /forgot-password , /reset-password"]
        CDASH["Citizen Workspace<br/>/user-dashboard , /citizen , /summarizer , /profile"]
        LDASH["Lawyer Chambers<br/>/dashboard , /dashboard/leads , /dashboard/matter/[id] , /advocate"]
        ADASH["Admin Console<br/>/admin"]
        DOCPROC["Client Document Engine<br/>pdfjs-dist (up to 1000p) + tesseract.js OCR + DOCX/PDF Export"]
    end

    subgraph Convex["Convex Serverless Backend (dev:confident-tiger-448)"]
        CAUTH["Convex Auth + RBAC<br/>convex/auth.ts, accounts.ts"]
        DB["Convex Realtime DB<br/>28+ Tables (users, userProfiles, lawyerProfiles, matters, drafts, bookings, etc.)"]
        STORE["Convex File Storage (_storage)<br/>Private KYC Docs (Govt ID, Bar Cert), Photos, Extracted Text, Attachments"]
        AI["AI & Verification Actions<br/>summarizer.ts, drafting.ts, lawyerAssistant.ts, citizen.ts, research.ts, verify.ts"]
        CRON["Scheduled Jobs (crons.ts)<br/>6-Hour Legal Updates Sync"]
    end

    PUB --> DB
    AUTH --> CAUTH --> DB
    CDASH --> DOCPROC --> STORE
    CDASH --> AI --> DB
    LDASH --> AI
    LDASH --> STORE
    ADASH --> STORE
    ADASH --> DB
    CRON --> DB
```

---

## 4. Database Architecture (`convex/schema.ts`)

| Domain | Tables Implemented |
|---|---|
| **Auth & Accounts** | `authTables` (`users`, sessions, etc.), `userProfiles`, `passwordResetTokens` |
| **Law Firm & Practice** | `firms`, `memberships`, `clients`, `matters`, `documents`, `drafts`, `auditLogs` |
| **Lawyer Verification & Chamber** | `lawyerProfiles` (includes `photoStorageId`, `govIdType`, `govIdLast4`, `govIdStorageId`, `barCertificateStorageId`, `qualifications`, `courtAdmissions`, `casesHandledCount`, `notableCaseHistory`, `verificationStatus`, `verificationRemarks`), `lawyerReviews`, `savedLawyers` |
| **Consultations & Communication** | `bookings`, `bookingMessages`, `notifications`, `contactMessages` |
| **Citizen & AI Intelligence** | `citizenCases`, `documentAnalyses`, `chatSessions`, `researchBriefs`, `citations` |
| **Legal Knowledge & Feed** | `corpusDocuments`, `corpusCitations`, `corpusChunks` (with vector index), `ingestRuns`, `legalUpdates` (with search index), `legislation`, `syncState` |

---

## 5. End-to-End Platform Workflows (Diagrams)

### A. Current vs Planned Verified Authentication & KYC Flow

```mermaid
sequenceDiagram
    actor U as User (Citizen / Advocate)
    participant UI as AuthForm (/signup / /login)
    participant BE as Convex Auth & accounts.ts
    participant ST as Convex Private _storage
    participant AD as Admin Console (/admin)
    participant MC as Lawyer Chamber (/marketplace)

    Note over U,BE: CURRENT FLOW (Live Today)
    U->>UI: Select Role (Citizen / Advocate) + Email + Password + Details
    UI->>BE: Password SignIn/SignUp + completeRegistration()
    alt Advocate Role
        UI->>ST: Upload Photo, Govt ID Doc, Bar Certificate (Sanad)
        BE->>BE: Create lawyerProfiles (verificationStatus: "pending")
        AD->>ST: Admin inspects private Photo, Govt ID & Bar Cert URLs
        AD->>BE: reviewLawyerProfile(approved / rejected + remarks)
        BE->>MC: If approved & listed -> Visible in Lawyer Chamber
    end

    Note over U,AD: PENDING PRODUCTION UPGRADE (To Be Built)
    U->>UI: Enter Mobile / Email -> Send 6-Digit OTP (MSG91 / Resend)
    UI->>BE: Verify Login/Signup OTP before session activation
    U->>UI: Enter Aadhaar Number -> Trigger Aadhaar e-KYC OTP (UIDAI/Sandbox/DigiLocker)
    BE->>BE: Instant Aadhaar + Bar Council API Cross-Check + Profile Photo Sync
```

### B. Legal Document Summarizer & Legal Drafting Flow

```mermaid
flowchart LR
    U[Authenticated User] -->|Upload PDF/DOCX/TXT/Image up to 1000p| EXT[Browser Extraction<br/>pdfjs-dist / tesseract.js]
    EXT -->|Upload Raw Text Blob| ST[Convex _storage<br/>extractedTextStorageId]
    ST -->|Trigger Summarize Action| LLM{Role Check}
    LLM -->|Citizen| CIT[Plain-Language Summary<br/>Rights, Risks & Practical Next Steps]
    LLM -->|Advocate| LAW[Statutory & Precedent Summary<br/>Acts, Sections, Provisions, Arguments]
    CIT --> SAVE[(documentAnalyses Table<br/>Raw Text Hidden From UI)]
    LAW --> SAVE
    SAVE --> EXP[Export Clean Report<br/>Word .docx / Printable PDF]

    ADV[Advocate Dashboard] -->|Drafting Studio| DR[createOrGenerateChamberDraft<br/>AI or Structured Template]
    DR -->|Link Optional Case Matter| M[(matters Table)]
    DR --> DRDB[(drafts Table<br/>draft / review / final)]
    DRDB --> EXP
```

---

## 6. What Has Been Completed So Far (Done)

### 1. Core Pages & Routing (`app/`)
- Public pages: `/` (Home), `/about`, `/services`, `/contact`, `/privacy`, `/updates`, `/marketplace` (NyayaSetu Lawyer Chamber).
- Auth & Recovery pages: `/login`, `/signup`, `/auth`, `/forgot-password`, `/reset-password`, `/profile`.
- Role-specific Workspaces:
  - Client: `/user-dashboard`, `/citizen`, `/summarizer`.
  - Advocate: `/dashboard`, `/dashboard/leads`, `/dashboard/matter/[id]`, `/advocate`, `/summarizer`.
  - Admin: `/admin`.
- Footer Isolation: Public `<Footer />` has been removed from authenticated dashboards, workspaces, and authenticated `/profile` view.

### 2. Verified Lawyer Registration, Admin Review & Chamber
- Advocate registration (`components/AuthForm.tsx`, `convex/accounts.ts`) collects Bar Council enrolment, State Bar Council, experience, city, practice areas, qualifications, court admissions, Govt ID type/last4, professional photo, Govt ID document, and Bar Certificate.
- Admin Console (`app/admin/page.tsx`, `convex/admin.ts`) inspects KYC files privately (`govIdUrl`, `barCertificateUrl`, `photoUrl`), approves/rejects with `verificationRemarks`, and manages contact inquiries + legal update publishing.
- Lawyer Chamber (`app/marketplace/page.tsx`, `convex/marketplace.ts`) automatically lists only `verified && listed` advocates with photo, bio, qualifications, court admissions, cases handled, case history, consultation fees, availability, client star ratings/reviews (`lawyerReviews`), save/bookmark, and consultation/hiring request modal.

### 3. Client Dashboard (`components/dashboards/UserDashboardView.tsx`)
- Case management (`citizenCases`) with ongoing/completed filters, status tracking, assigned counsel details, and hearing dates.
- Saved lawyers, consultation booking requests & in-app chat (`BookingChatModal.tsx`), post-consultation **Rate & Review**, notifications, and saved document summaries with **Word (`.docx`)** / **PDF** download.
- Gated AI Assistant & Summarizer access: Home/Nav links route unauthenticated visitors to `/signup`.

### 4. Lawyer Dashboard & Practice Management (`components/dashboards/LawyerDashboardView.tsx`)
- 9 dedicated tabs with `?tab=` deep-linking:
  1. `overview` — Chambers overview, metrics & quick actions
  2. `requests` — Client consultation & hiring requests + chat modal
  3. `practice` — Clients & Matter/Case Management CRM
  4. `drafting` — **Legal Drafting Studio** (AI + template generator, matter linkage, live editor, status `draft/review/final`, `.docx`/`.pdf` export)
  5. `assistant` — Advocate Legal Assistant (statutory & precedent mode)
  6. `summarizer` — Case Document Summarizer (1,000-page PDF support, backend-stored text, `.docx`/`.pdf` export)
  7. `availability` — Schedule & booking history
  8. `profile` — Complete Advocate Profile + Private KYC management & verification resubmission
  9. `notifications` — Chamber alerts

### 5. Legal Updates (`/updates`, `convex/updates.ts`, `convex/crons.ts`)
- Categorized feed (`judgment`, `legislation`, `news`) with search, jurisdiction & practice-area filtering, Full Brief reader modal, demo seeding, and 6-hour scheduled cron sync (`syncFromFeeds`) + manual Admin publishing (`publishLegalUpdate`).

### 6. Bilingual EN <-> HI Experience & Verification Suite
- Live switching across Navigation, Home, Dashboards, and Workspace labels (`lib/i18n.ts`).
- `npm run typecheck`, `npm run typecheck:convex`, `npm test` (15 suites / 56 tests), and `npm run build` all pass on the latest committed codebase (`9ead495`).

---

## 7. What Still Needs To Be Built (Pending Production Gap Analysis)

Below is an honest, prioritized inventory of everything still pending to make NyayaSetu a complete enterprise-grade, real-world legal platform:

### Priority 1 — Identity, Profile Photos & OTP Verification (Immediate User-Requested Gaps)
1. **Profile Photo Everywhere (Users + Lawyers)**
   - **Current Gap:** `components/Nav.tsx` currently renders a generic `<User />` icon instead of the signed-in user's photo; `userProfiles` has no `photoStorageId` field for Citizens; `app/profile/page.tsx` does not display or let Citizens upload a profile avatar; `UserDashboardView.tsx` has no profile picture header.
   - **To Build:**
     - Add `photoStorageId` & resolved `photoUrl` to `userProfiles` and `api.accounts.me`.
     - Add avatar upload widget in `/profile` (for both Citizens and Advocates) and sync it across `Nav.tsx` header avatar, `UserDashboardView` header, `BookingChatModal` messages, and `LawyerDashboardView`.
2. **Sign-Up & Login OTP Verification (Email OTP + Mobile SMS OTP)**
   - **Current Gap:** `convex/auth.ts` only uses Email + Password (`Password` provider). `passwordResetTokens` contains schema fields (`email_otp`, `sms_otp`), and `userProfiles` has `emailVerified` / `mobileVerified` booleans, but real OTP delivery & enforcement during Sign Up / Login is not wired yet.
   - **To Build:**
     - Integrate **Resend / SendGrid** (Email OTP) and **MSG91 / Twilio / Fast2SMS** (Indian SMS OTP).
     - Enforce OTP verification step on `/signup` before activating `emailVerified` / `mobileVerified`.
     - Add **"Login via Mobile/Email OTP"** (passwordless / 2FA OTP login) tab on `/login` & `/auth`.
3. **Real Aadhaar OTP Verification & Bar Council e-KYC**
   - **Current Gap:** Currently Govt ID (Aadhaar/PAN last 4 digits + file upload) and Bar Certificate are manually verified by Admin in `/admin`. There is no live UIDAI/DigiLocker/Sandbox Aadhaar OTP verification.
   - **To Build:**
     - Integrate an authorized Indian KYC API provider (e.g., **Sandbox.co.in / Setu / Cashfree Verification / Surepass / DigiLocker API**) for:
       - **Aadhaar OKYC (Aadhaar Number -> UIDAI OTP -> Verified Name/DOB/Masked Photo/Address match)** without storing raw 12-digit Aadhaar numbers (DPDP Act compliant, storing only masked ID + reference token + verification hash).
       - Optional **PAN & Bar Council verification** cross-check to reduce manual admin bottleneck.

### Priority 2 — Real-Time Communication, Consultations & Payments
4. **Live Video / Audio Tele-Consultation Room**
   - **Current Gap:** Bookings track slots (`requested`, `accepted`, `declined`, `completed`) and text chat (`BookingChatModal`), but there is no built-in video call or calendar meeting link.
   - **To Build:** Integrate **LiveKit / Daily.co / Jitsi / Zoom API** to auto-generate a secure consultation room link upon booking acceptance + calendar `.ics` / Google Calendar invite.
5. **Payment Gateway & Escrow / Fee Billing**
   - **Current Gap:** Lawyer `feeRange` is display-only; no online fee collection, invoicing, GST billing, or payment tracking exists yet.
   - **To Build:** Integrate **Razorpay / Cashfree** for paid consultation booking checkout, automated GST invoice PDF generation, payment history tab in Client & Lawyer dashboards, and refund handling on declined slots.
6. **Multi-Channel Real-Time Notifications (Email, SMS, WhatsApp, Web Push)**
   - **Current Gap:** `notifications` table only stores in-app notifications; `notificationPrefs` (`emailAlerts`, `appointmentAlerts`, `caseUpdates`) are stored but not dispatched externally.
   - **To Build:** Trigger real transactional Emails / SMS / WhatsApp alerts for OTPs, hearing date reminders, new client bookings, chat messages, and KYC approval/rejection.

### Priority 3 — Legal Tech Depth & Practice Automation
7. **e-Courts / CNR Live Case Status & Cause List Sync**
   - **Current Gap:** `nextHearingDate` on `matters` and `citizenCases` is entered manually.
   - **To Build:** Integrate e-Courts / CNR number lookup so Indian court hearing dates, order history, and court stages auto-sync into Client & Lawyer dashboards with automated 24h/48h hearing reminders.
8. **Aadhaar eSign / Digital Signature & Document Versioning**
   - **Current Gap:** Drafts can be edited and exported as `.docx`/`.pdf`, but lack version history (`v1`, `v2`, `final`) and legally binding eSign.
   - **To Build:** Add draft revision history snapshots, side-by-side diff, client-lawyer document sharing rooms, and **Aadhaar eSign (NSDL / eMudhra / Leegality)** for Vakalatnamas & Agreements.
9. **Live Real-Time Legal News / Court Judgment Scraper Pipeline**
   - **Current Gap:** `convex/crons.ts` runs every 6 hours and `legalUpdates` works with Admin publishing + curated feed, but needs production-ready live RSS/official court gazette/PIB/SC observer connectors (`syncFromFeeds`) so genuinely fresh daily rulings stream automatically without manual seeding.
10. **Multi-Lawyer Firm Team & Permission Management**
    - **Current Gap:** `memberships` supports `firm_admin`, `lawyer`, `citizen`, but the UI assumes 1 solo advocate per firm (`me.firmId`).
    - **To Build:** Invite Senior/Junior Associates & Paralegals to a Law Firm workspace, assign matters per advocate, and control role-based permissions inside `/dashboard`.

### Priority 4 — Production Hardening, DevOps & Environment Setup
11. **Production Environment & Auth Configuration**
    - **Convex Production Deployment:** Run `npx convex deploy` for a dedicated Production Convex instance separate from `dev:confident-tiger-448`.
    - **Fix `SITE_URL` Environment Variable:** Update Convex `SITE_URL` from `http://localhost:3000` to `https://nyaya-setu-henna.vercel.app` (or custom production domain) so password reset / email links point to production.
    - **Strict Rate Limiting & File Scanning:** Add per-IP / per-user rate limits on AI Summarizer, Chat, and OTP endpoints, plus upload MIME/size enforcement and malware checks.
12. **Observability, Analytics & Admin Controls**
    - Integrate **Sentry** error tracking, structured server logs, full Admin Audit Log viewer (`auditLogs` table already exists in schema!), and Role/User suspension controls in `/admin`.

---

## 8. Recommended Implementation Sequence (Next Sprints)

```mermaid
flowchart LR
    S1["Sprint 1: Identity & Trust<br/>1. User + Lawyer Photo in Nav/Profile<br/>2. Email + Mobile OTP (Signup/Login)<br/>3. Aadhaar OKYC OTP Verification"] --> S2["Sprint 2: Consultations & Payments<br/>4. Razorpay Checkout & GST Invoices<br/>5. Video Tele-Consultation Room<br/>6. Email / SMS / WhatsApp Alerts"]
    S2 --> S3["Sprint 3: Legal Automation & Prod<br/>7. Live Court/RSS News Connectors<br/>8. Draft Versioning + e-Courts CNR<br/>9. Convex Prod Deploy + SITE_URL + Rate Limits"]
```

| Sprint | Key Deliverables | Primary Target Files |
|---|---|---|
| **Sprint 1 — Identity, Photos & OTP** | Citizen `photoStorageId`, Navbar/Profile avatar sync, Sign Up / Login Email & SMS OTP, Aadhaar OKYC API | `convex/schema.ts`, `convex/auth.ts`, `convex/accounts.ts`, `components/Nav.tsx`, `components/AuthForm.tsx`, `app/profile/page.tsx` |
| **Sprint 2 — Consultations & Payments** | Razorpay checkout, GST invoices, LiveKit/Daily video room links, Resend + MSG91 alerts | `convex/marketplace.ts`, `convex/notifications.ts`, `components/dashboards/*` |
| **Sprint 3 — Automation & Production Launch** | Live RSS/gazette connectors in `syncFromFeeds`, CNR case lookup, `npx convex deploy`, production `SITE_URL`, Sentry | `convex/updates.ts`, `convex/crons.ts`, `convex/http.ts`, deployment settings |
