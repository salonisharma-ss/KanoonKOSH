# ⚖️ KanoonKOSH — Indian LegalTech & Practice Management Platform

### Bilingual AI Legal Intelligence • Document Summarization • Chambers CRM • Advocate Marketplace

<p align="center">
  <strong>A production-ready LegalTech platform for grounded Indian legal guidance, PDF/DOCX notice analysis, client–advocate live consultations, and chambers practice management.</strong>
</p>

<p align="center">

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Convex](https://img.shields.io/badge/Convex-Backend%20%26%20RAG-EE342F)
![TailwindCSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-Tested-6E9F18?logo=vitest&logoColor=white)

</p>

---

## 📌 About the Project

The **Intelligent Legal Analytics & Legal Practice Management System** is a web-based AI platform designed to assist lawyers, legal researchers, law students, law firms, and citizens in working with complex Indian legal information.

Indian legal judgments, contracts, notices, and agreements are often lengthy, highly technical, and difficult to analyze manually. Traditional keyword-based legal search systems may require users to spend significant time locating relevant cases, sections, clauses, and precedents.

This project addresses these challenges by combining:

- Artificial Intelligence
- Natural Language Processing
- Transformer-based models
- Large Language Models
- Retrieval-Augmented Generation
- Semantic Search
- Named Entity Recognition
- Legal Text Analytics
- Explainable AI
- Legal Practice Management

into a unified LegalTech platform.

---

# 🎯 Problem Statement

Legal professionals frequently work with documents containing hundreds of pages of procedural history, arguments, statutory references, precedents, and judicial observations.

Existing workflows can involve:

- Manual reading of lengthy judgments
- Keyword-based searching
- Repetitive legal research
- Manual extraction of important sections and clauses
- Fragmented case and client management
- Separate systems for appointments and billing
- Difficulty obtaining contextual information from large legal corpora

General-purpose AI systems may also lack domain-specific optimization for Indian legal documents and can generate unsupported or inaccurate information.

### The proposed platform addresses these challenges through an integrated AI-assisted legal intelligence and practice-management architecture.

---

# 💡 Proposed Solution

The platform follows a complete pipeline:

```mermaid
flowchart LR
    A[Legal Document] --> B[Document Processing]
    B --> C[OCR / Text Extraction]
    C --> D[NLP Preprocessing]
    D --> E[Legal NLP Analysis]

    E --> F[Summarization]
    E --> G[NER & Clause Extraction]
    E --> H[Semantic Embeddings]

    H --> I[Vector Database]
    I --> J[RAG Retrieval]

    J --> K[LLM / Transformer]
    K --> L[AI Legal Insights]

    L --> M[Explainable Output]
    M --> N[Web Dashboard]
```

---

## 📁 Project Architecture & Directory Structure

```
Nayasetu-prod/
├── app/                          # Next.js 15 App Router (Pages & Dynamic Routes)
│   ├── layout.tsx                # Root layout with responsive styling & providers
│   ├── page.tsx                  # Kanoon-AI style legal homepage & bento grid
│   ├── about/                    # Academic project overview & team profiles
│   ├── advocate/                 # BCI registration & verified advocate portal
│   ├── auth/                     # Dedicated dual-role Citizen & Advocate auth
│   ├── citizen/                  # Plain-language AI Legal Assistant & Notice Summarizer
│   ├── dashboard/                # Lawyer Chambers Suite, CRM & Matter Briefs
│   │   ├── leads/                # Client matter intake & inquiry workflow
│   │   └── matter/[id]/          # Case brief & statutory evidentiary checklist
│   ├── marketplace/              # Bar Council verified advocate directory
│   ├── privacy/                  # DPDP Act 2023 compliance & PII redaction policy
│   ├── profile/                  # Interactive user profile & settings
│   └── updates/                  # Curated Supreme Court rulings & Gazette feed
├── components/                   # Reusable UI & Layout Components
│   ├── AuthForm.tsx              # Role-aware authentication form with BCI validation
│   ├── Nav.tsx                   # Solid 2-column dropdown navigation bar
│   └── Footer.tsx                # Statutory legal notice & project team footer
├── lib/                          # Shared Utility Functions & Legal Constants
│   ├── utils.ts                  # Client helpers, date formatting, and PII masking
│   └── constants.ts              # Indian courts, new criminal codes & practice areas
├── types/                        # Core TypeScript Interfaces & Data Models
│   └── index.ts                  # Matter, Precedent, Notice, Profile & Query types
├── convex/                       # Backend Cloud Functions & Real-time Services
│   ├── schema.ts                 # Database schema with validation & indexes
│   ├── auth.ts                   # Password & token authentication handlers
│   ├── chat.ts                   # Grounded AI assistant conversation endpoints
│   ├── drafting.ts               # Assisted legal pleading & petition generation
│   ├── intake.ts                 # Case matter intake & client CRM actions
│   ├── marketplace.ts            # Verified advocate directory queries & mutations
│   └── updates.ts                # Real-time legal gazette & judgment updates
├── public/                       # Static Assets & Curated Legal Imagery
└── scripts/                      # Deployment and Environment Setup Scripts
```

---

## 🚀 Quick Start & Deployment

### Local Development
1. Install dependencies:
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.env.local` and configure your Convex URL (`npx convex dev` sets this automatically).
3. Start Next.js + Convex dev servers:
   ```bash
   npm run dev
   ```
4. Verify checks:
   ```bash
   npm run typecheck && npm run typecheck:convex && npm test && npm run build
   ```

### Production Deployment (Convex + Vercel)
1. Deploy the Convex production backend:
   ```bash
   npx convex deploy
   ```
2. Set production secrets in Convex (never commit `.env.local`):
   ```bash
   npx convex env set --prod GROQ_API_KEY "<your-key>"
   npx convex env set --prod ADMIN_ACCESS_KEY "<your-admin-passphrase>"
   npx convex env set --prod ADMIN_EMAILS "admin@yourdomain.com"
   ```
3. Import this GitHub repository in **Vercel** (`vercel.json` is pre-configured) and add:
   - `NEXT_PUBLIC_CONVEX_URL` (your production Convex `.convex.cloud` URL)
   - `NEXT_PUBLIC_CONVEX_SITE_URL` (your production Convex `.convex.site` URL)

---

## 👥 Project Team

- **Saloni Sharma** — *Project Lead & AI Engineer*
- **Raman** — *Legal NLP & Grounding Lead*
- **Rohit Kumar Rai** — *Full-Stack & Systems Architect*
- **Priyanshu Yadav** — *Frontend Engineer & UI/UX*
