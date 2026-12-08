# 📘 Product Requirements Document (PRD)
## Project Name: NyayaSetu (LexSynq)
### Full Title: *Intelligent Legal Analytics, Judgment Summarization & Legal Practice Management System*
**Version:** 1.0.0 (Milestone 1 — Frontend & Platform Core)  
**Date:** October 2026  
**Document Owner:** Saloni Sharma (Project Lead & Frontend Architect)  
**Collaborators:** Raman (Systems & Backend), Rohit Kumar Rai (AI/ML), Priyanshu Yadav (Legal NLP)  
**Academic Mentor:** Dr. Vishal Shrivastava (Dept. of AI & Data Science)  

---

## 1. 📌 Executive Summary

### 1.1 Vision
**NyayaSetu** is an end-to-end, Indian-context LegalTech intelligence and practice management platform. It bridges the gap between complex Indian statutes and everyday citizens through plain-language guidance, while empowering advocates, law chambers, and legal researchers with verified case precedents, structured client intake, and automated litigation management.

### 1.2 Core Objectives
1. **Democratize Legal Knowledge:** Make complex Indian laws understandable to citizens in clear English and Hindi.
2. **Eliminate Judicial Hallucinations:** Provide 100% verifiable case citations and statutory cross-references without AI fabrication.
3. **Streamline Legal Chambers:** Provide advocates with a digital CRM, matter tracking, and evidentiary checklists.
4. **Ensure Regulatory & Privacy Compliance:** Adhere strictly to the Bar Council of India (BCI) Rule 36 against commercial solicitation and the Digital Personal Data Protection (DPDP) Act 2023 for litigant privacy.

---

## 2. 👥 User Personas & Target Audience

| Persona | Description | Key Pain Points | Platform Value Proposition |
| :--- | :--- | :--- | :--- |
| **Citizens & Litigants** | Individuals facing landlord disputes, consumer defects, or motor accident claims. | Expensive initial advocate consultations just to understand a letter or notice; dense legal language. | Plain-language explanations, notice risk summarizer, and free neutral lawyer directory. |
| **Independent Advocates** | Practitioners managing civil, criminal, and tribunal matters in District and High Courts. | Manual case diary tracking, unorganized evidence, and fragmented judgment research. | Centralized chambers CRM, evidentiary intake checklists, and court ratio lookups. |
| **Law Firms & Associates** | Multi-lawyer teams managing multiple dispute groups. | Inconsistent research briefs across juniors; unstandardized client intake. | Unified matter briefs, verified citation index, and role-based client inquiry records. |
| **Law Students & Researchers** | LLB students and judicial aspirants studying Indian legislation and case ratios. | Heavy procedural history in judgments; transition to newly enacted criminal codes. | Direct *ratio decidendi* breakdown, landmark judgment feed, and comparative legal updates. |

---

## 3. 🎯 Planning Phase & Team Strategy

### 3.1 Pair-Programming Architecture
To maintain high development velocity and avoid UI-model blocking, the project was split into two parallel engineering tracks:

```mermaid
flowchart TD
    subgraph TRACK_A["Track A: Platform & Full-Stack Engine (Pair 1)"]
        P1A["Saloni Sharma\nProject Lead & Frontend Arch"]
        P1B["Raman\nSystems & Backend Integration"]
        P1A <--> P1B
        P1_OUT["Live Web App, UI/UX, BCI Directory,\nChambers CRM, DPDP Masking, Types & Build"]
    end

    subgraph TRACK_B["Track B: AI/ML Research & NLP (Pair 2)"]
        P2A["Rohit Kumar Rai\nAI/ML Systems & RAG Pipeline"]
        P2B["Priyanshu Yadav\nLegal NLP & Standalone Chat Assistant"]
        P2A <--> P2B
        P2_OUT["Corpus Embeddings, Judgment Retrieval,\nPrompt Optimization & Standalone Model"]
    end

    TRACK_A -->|"Milestone 2 Integration"| UNIFIED["NyayaSetu Unified Production Platform"]
    TRACK_B -->|"API / JSON-RPC Actions"| UNIFIED
```

* **Pair 1 (Saloni Sharma & Raman):** Complete ownership of platform architecture, Next.js 15 App Router, UI/UX design, BCI directory compliance, user authentication, and data modeling.
* **Pair 2 (Rohit Kumar Rai & Priyanshu Yadav):** Standalone research, training, and evaluation of the legal NLP retrieval and conversational Chat Assistant.

---

## 4. 🚀 Current Scope & Completed Implementation (Phase 1)
*(Note: Chat Assistant integration is slated for Phase 2; all features listed below are 100% operational in the current live prototype).*

### 4.1 Homepage & Hero Presentation
* **Kanoon-AI Clean Legal Aesthetic:** Designed with authoritative Times New Roman serif typography, deep navy branding (`#07111e`), and golden amber accents (`#d97706`).
* **3D Animated Courtroom Hero:** Integrated a high-resolution legal courtroom visual (`main.jpg`) featuring golden scales of justice and a judge's gavel, animated with a smooth 14s alternate gliding motion (`@keyframes heroGlide`).
* **Balanced Cinematic Scrim:** Applied multi-layered edge gradients ensuring zero compromise on text contrast and readability (`drop-shadow-[0_4px_16px_rgba(0,0,0,0.95)]`).
* **Rotating Legal Search Bar:** Auto-cycling placeholder simulating real Indian legal queries (consumer complaints, MACT compensation, tenancy eviction, and bail under BNSS 2023).
* **Scroll-Reactive Navigation:**
  * Fixed reading progress bar at the top of the viewport tracking scroll depth (`0% → 100%`).
  * Floating 3D "Back to Top" glass pill appearing dynamically after 350px scroll depth.
* **9-Box Bento Platform Grid:** Showcase of platform capabilities with curated Unsplash legal banners, category badges, and 3D hover elevation (`hover:-translate-y-2 hover:shadow-2xl`).
* **Interactive Persona Switcher:** Tabbed interface demonstrating tailored workflows for Lawyers, Citizens, Law Firms, and Students.
* **System Architecture Pipeline:** Visual 4-step pipeline (*01 Ask → 02 Retrieve → 03 AI Reason → 04 Verify*) with pulsating ambient gradient lighting.
* **Legal Accordion FAQ:** Collapsible questions addressing citation verification, DPDP privacy, and BCI norms.

### 4.2 Dual-Persona Authentication System (`/auth`, `components/AuthForm.tsx`)
* **Citizen Mode:** Simple sign-up with Full Name, Email, Password, City/District, and Primary Legal Topic of Interest.
* **Advocate Mode:** Enforces professional accountability by requiring State Bar Council Enrolment Number (e.g., `D/1482/2019`) and Primary Practice Domain.
* **Zero Icon/Placeholder Overlap:** Engineered strict CSS layering (`@layer components`) and `!pl-11` offsets ensuring icons never touch input placeholders.
* **Password Strength Feedback:** Real-time character count and validation indicators.

### 4.3 Verified Advocate Directory (`/marketplace`)
* **BCI Rule 36 Non-Solicitation Compliance:** Formatted as a neutral directory without promotional ranking, paid endorsements, or bidding mechanisms.
* **Filter Criteria:** Searchable by City/District, High Court jurisdiction, and Practice Area (Criminal, Property, Motor Accident, Consumer, POSH).
* **Direct Professional Inquiry:** Citizen-to-advocate intake workflow that creates structured lead records.

### 4.4 Lawyer Chambers Suite & CRM (`/dashboard`)
* **Matter Tracking:** Dashboard tracking active cases, intake stages, court dates, and statutory tags.
* **Case Matter Briefing (`/dashboard/matter/[id]`):** In-depth matter view containing client notes, statutory references, and evidentiary checklists.
* **Client Lead Management (`/dashboard/leads`):** Intake pipeline for incoming client inquiries with contact details and case synopses.

### 4.5 Interactive User Profiles (`/profile`)
* **Editable Profile State:** Allows litigants and lawyers to maintain city, phone, chamber address, and notification preferences.
* **Privacy & Security Settings:** Toggleable DPDP Act identity masking and session management.

### 4.6 Statutory Precedents & Legal Updates (`/updates`)
* **Judicial Feed:** Curated updates covering Supreme Court rulings, High Court ratios, and official gazette notifications.
* **Statutory Breakdown:** Key summaries explaining criminal law transitions (BNS, BNSS, BSA 2023) compared to legacy codes.

### 4.7 Privacy & Compliance Portal (`/privacy`)
* Detailed documentation of client-side PII masking algorithms (automatic scrubbing of 12-digit Aadhaar and 10-digit mobile numbers).

### 4.8 Solid Navigation & Academic Footer
* **Solid Dropdown Navigation (`components/Nav.tsx`):** 100% opaque 2-column dropdown menus for Assistant, Research, Documents, Drafting, Solutions, and Enterprise.
* **Attribution Footer (`components/Footer.tsx`):** Displays the official project title (*Intelligent Legal Analytics, Judgment Summarization & Legal Practice Management System*), BCI Rule 36 compliance note, and centered team member showcase (*Saloni Sharma, Raman, Rohit Kumar Rai, Priyanshu Yadav*).

---

## 5. 🏗️ System Architecture & File Structure

```
Nayasetu-prod/
├── app/                          # Next.js 15 App Router
│   ├── layout.tsx                # Root layout with suppressHydrationWarning & client providers
│   ├── page.tsx                  # Kanoon-AI style legal homepage with 3D animated hero
│   ├── about/page.tsx            # Academic overview & team dossier
│   ├── advocate/page.tsx         # BCI advocate enrolment portal
│   ├── auth/page.tsx             # Dedicated sign-in & registration portal
│   ├── citizen/page.tsx          # Plain-language legal guidance interface
│   ├── dashboard/page.tsx        # Lawyer chambers suite & matter intake
│   │   ├── leads/page.tsx        # Client inquiry CRM
│   │   └── matter/[id]/page.tsx  # Case brief & statutory evidence checklist
│   ├── marketplace/page.tsx      # Bar Council verified advocate directory
│   ├── privacy/page.tsx          # DPDP Act 2023 compliance & privacy policies
│   ├── profile/page.tsx          # User profile & credentials dashboard
│   ├── updates/page.tsx          # Real-time judicial precedents & gazette feed
│   └── globals.css               # Times New Roman typography, 3D glide keyframes & design tokens
├── components/                   # Reusable UI & Layout Components
│   ├── AuthForm.tsx              # Role-aware authentication form with BCI validation
│   ├── Nav.tsx                   # Solid 2-column dropdown navigation bar
│   └── Footer.tsx                # Statutory legal notice & project team footer
├── lib/                          # Shared Client Utilities & Constants
│   ├── utils.ts                  # Classname merging (cn), date formatting, and PII masking
│   └── constants.ts              # High Courts, State Bar Councils & BNS statutory lists
├── types/                        # Core TypeScript Interfaces & Data Models
│   └── index.ts                  # UserProfile, LegalMatter, LegalPrecedent, Notice types
├── public/                       # Static Assets & Curated Legal Imagery
│   └── images/main.jpg           # High-resolution 3D courtroom hero image
└── scripts/                      # Environment & deployment automation scripts
```

---

## 6. ⚙️ Technical Specifications & Benchmarks

* **Framework:** Next.js 15.5.25 (React 19, App Router)
* **Language:** TypeScript 5.7 (Strict type-checking across all routes and components)
* **Styling Engine:** Tailwind CSS 3.4 + PostCSS with customized `@layer components`
* **Test Coverage:** Vitest 2.1 — **44/44 unit and integration tests passing**
* **Build Status:** Next.js production build compiling all 12 routes cleanly with zero type errors.
* **Performance:** Sub-100ms client route transitions; client-side PII masking execution < 2ms.

---

## 7. 🗺️ Roadmap & Phase 2 Integration

```
Phase 1: Platform & UI Foundation (Completed ✅)
   ├── Full-Stack Layout & Navigation
   ├── 3D Animated Hero & Bento Grid
   ├── Dual Authentication (Citizen / Advocate)
   ├── Chambers Suite CRM & Directory
   └── TypeScript Architecture & Testing Suite

Phase 2: AI Engine Integration (Next Sprint ⏳)
   ├── Connect Pair 2's Standalone Chat Assistant into /citizen
   ├── Implement Court Judgment RAG Vector Search
   ├── Automated Legal Notice Clause Summarizer
   └── PDF Generation for Court-Ready Notice Drafts

Phase 3: Final Deployment & Evaluation (Sprint 3 🎯)
   ├── Multi-Court Case Record Scraper Integration
   ├── End-to-End User Acceptance Testing (UAT)
   └── Major Project Final Defense & Documentation
```
