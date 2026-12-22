# System Architecture

KanoonKOSH runs a unified serverless architecture built on **Next.js 15 App Router** and **Convex**.

## 1. High-Level Request & Data Flow

```mermaid
flowchart TB
    Browser["Next.js 15 Browser UI (React 19 + Bilingual EN/HI)"]
    ExtractAPI["Next.js Node Route: POST /api/extract-document"]
    ConvexCore["Convex Queries & Mutations (CRM, Cases, Billing, Auth, RBAC)"]
    ConvexActions["Convex Actions (Summarizer, Legal NLP, RAG Research, OAuth, Razorpay)"]
    NodeAuth["Convex Node Runtime (convex/nodeScrypt.ts)"]
    DB[("Convex Database (73 Domain Tables + Auth Tables + Vector Index + _storage)")]
    Crons["Scheduled Crons (Updates Sync, Bar Sweep, Public Directory Refresh, Hearing Reminders)"]

    Browser -->|"Reactive WebSockets"| ConvexCore
    Browser -->|"Server Text Fallback <= 12 MB"| ExtractAPI
    ExtractAPI -->|"IP/User Rate Limit Check"| ConvexCore
    Browser -->|"RPC Actions"| ConvexActions
    ConvexActions -->|"Legacy Scrypt Check"| NodeAuth
    ConvexCore <--> DB
    ConvexActions <--> DB
    Crons --> ConvexActions
```

## 2. Application Layers

- **Frontend (`app/`, `components/`, `lib/`):**
  - **24 Dynamic Pages** (`force-dynamic` in `app/layout.tsx`) separated into public marketing/marketplace views and role-isolated `WorkspaceShell` portals (`/user-dashboard`, `/citizen`, `/summarizer`, `/dashboard`, `/firm-admin`, `/admin`, `/profile`).
  - **Client Extraction & Export (`lib/`):** Local `pdfjs-dist` worker processes PDFs up to 1,000 pages in-browser, backed by OOXML `.docx` XML parsing, `tesseract.js` OCR fallback, custom `.docx` ZIP export (`lib/wordExport.ts`), print-ready PDF (`lib/pdfExport.ts`), and GST Invoice PDF (`lib/invoicePdf.ts`).
- **Node API Route (`app/api/extract-document/route.ts`):**
  - Validates file headers via magic-byte inspection (`lib/uploadSecurity.ts`), enforces a `12 MB` ceiling (`413` on oversize, `415` on spoofed executables), and applies Convex-persisted IP/user throttling (`429 Retry-After`).
- **Convex Serverless Backend (`convex/`):**
  - **`convex/schema.ts` (`73` tables + `@convex-dev/auth` core `authTables`):** Covers Identity/Auth (`userProfiles`, `adminAccounts`, `loginEvents`, `pendingProviderLinks`, `oauthSecurityEvents`, `passwordResetTokens`), Practice Management (`firms`, `memberships`, `firmInvitations`, `clients`, `matters`, `documents`, `drafts`, `draftVersions`, `matterTasks`, `matterHearings`, `matterInvoices`, `matterTimeEntries`), RAG Corpus (`corpusDocuments`, `corpusChunks` 768-dim vector index, `researchBriefs`, `researchMemos`), Citizen Workspace (`citizenCases`, `citizenCaseHearings`, `citizenVaultDocs`, `chatSessions`, `documentAnalyses`, `ocrJobs`, `privacyRequests`), Marketplace (`lawyerProfiles`, `barCouncilRolls`, `advocateVerifications`, `bookings`, `bookingMessages`, `lawyerReviews`, `publicAdvocateDirectory`), and SaaS Billing/Operations (`subscriptions`, `billingInvoices`, `usageMeters`, `rateLimits`, `backupRuns`).
  - **`convex/crons.ts` (`4` intervals):** Legal updates feed sync (`6h`), advocate KYC expiry monitoring (`24h`), public directory collection (`24h`), and deduplicated upcoming hearing reminders (`24h`).

## 3. Legal AI & NLP Pipeline

1. **PII Redaction (`convex/lib/pii.ts`):** Masks Indian phone numbers, emails, Aadhaar-like numbers, and PAN codes prior to citizen-tier AI requests.
2. **Sensitivity Router (`convex/lib/llm.ts`):** Routes privileged advocate/matter operations strictly away from training-enabled endpoints (`GROQ_API_KEY`, `GEMINI_PAID_API_KEY`, or deterministic local fallback).
3. **Citation Lock & Determinism (`convex/lib/legalNlp.ts`, `convex/lib/citation.ts`):** Extracts 12 named entity groups, contract risks, and chronological timelines while filtering out ungrounded reporter citations (`SCC`, `AIR`, `SCR`, `INSC`).
4. **Large-Document Summarizer (`convex/summarizer.ts`):** Stores full extracted text safely in Convex Blob Storage (`extractedTextStorageId`), supports independent **Language** (`EN` / `HI` / `BOTH`) and **Complexity** (`very_simple` / `simple` / `detailed` / `professional`) customization without re-uploading, and exposes `[Para X]` excerpt inspection + document-grounded follow-up Q&A.
