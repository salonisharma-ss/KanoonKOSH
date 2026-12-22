# Security Policy

## Supported Scope

Security reviews cover the active `main` branch of KanoonKOSH across the Next.js 15 App Router frontend, the document extraction route (`/api/extract-document`), and Convex backend functions (`convex/`).

## Implemented Security Controls

- **Authentication & Passwords:** Google OAuth 2.0 / OpenID Connect (`PKCE`, `state`, `nonce`, verified email requirement) paired with fast native Web Crypto `PBKDF2-HMAC-SHA256` password hashing and transparent C++ OpenSSL legacy Scrypt upgrades.
- **Role & Tenant Isolation:** Server-side access guards separate `citizen`, `advocate`, law firm (`firm_admin` / `lawyer`), and delegated platform admin (`super_admin`, `verification_officer`, `compliance_auditor`) privileges cleanly.
- **Document Upload Validation:** Server extraction enforces a 12 MB ceiling, magic-byte inspection to block executable spoofing (`415 Unsupported Media Type`), and distributed rate limiting (`429 Retry-After`).
- **HTTP Response Headers:** `next.config.mjs` enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and HTTPS-scoped `Strict-Transport-Security`.
- **PII & Secret Hygiene:** Aadhaar, PAN, phone, and email identifiers are redacted before general-tier citizen LLM calls (`convex/lib/pii.ts`), internal API keys are isolated from `NEXT_PUBLIC_*`, and user-facing error helpers strip stack traces and environment variable names (`lib/errorMessage.ts`).

## Reporting a Vulnerability

Please **do not open public GitHub issues** for security vulnerabilities, exposed tokens, or privilege-escalation findings.

Instead:
1. Report findings privately to the repository maintainers via GitHub Security Advisories (**Security → Report a vulnerability**) if enabled on the repository, or through direct private contact with the project owner (`@salonisharma-ss`).
2. Include clear reproduction steps, affected route or module, and potential impact without including real user PII or production credentials.
