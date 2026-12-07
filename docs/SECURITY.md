# Tripify — Security Requirements and Audit Plan

> **Document status:** Approved baseline, reconstructed edition  
> **Version:** 0.2  
> **Provenance:** Reconstructed from approved security decisions and the retained 18-lock audit requirements. Not a verbatim recovery of the original document. The mandatory audit procedure below is an approved constraint.

## 1. Security objectives

Protect account credentials, trip privacy, membership data, receipts, and financial records. Enforce authorization at the server and database layers. Maintain integrity and auditability of financial operations.

Security is a release requirement, not a post-launch enhancement.

## 2. Authentication and sessions

- Support Google and email/password authentication.
- If passwords are managed directly, use Argon2id or bcrypt. Never store plaintext passwords or use a fast general-purpose hash.
- If a managed auth provider is selected, verify its security configuration and document the responsibility boundary.
- Use secure, HTTP-only cookies with appropriate SameSite settings.
- Protect session lifecycle and sensitive account actions.
- Rate-limit login and apply lockout or progressive brute-force protection.

**OPEN QUESTION:** Final auth provider, password reset policy, MFA policy, session duration, and account recovery flow.

## 3. Authorization and tenant isolation

- Every protected API endpoint checks authentication and authorization on the server.
- Scope queries to the authenticated user and authorized trip membership.
- Prevent URL/path ID tampering from exposing another user's or another trip's data.
- Admin-only actions require server-side role verification.
- All members may add expenses; payer and Admin may edit.
- Trip closure is Admin-only.
- Admin membership timestamp overrides require audit history.
- Enforce Supabase RLS as a second layer; do not rely on client-side checks.

## 4. Secrets and configuration

- No API keys or secrets in source code or frontend bundles.
- Keep secrets in server environment variables or a secret manager.
- `.env` files must be ignored by Git and never committed.
- Provide `.env.example` with placeholders only.
- Supabase service-role keys must remain server-side.
- Never print or expose secret values in logs, reports, screenshots, or error messages.

## 5. Input, database, and application security

- Validate types, lengths, formats, and allowed values server-side.
- Use parameterized queries; never build SQL by concatenating untrusted strings.
- Encode untrusted output to prevent XSS.
- Do not use unsafe `innerHTML` or `dangerouslySetInnerHTML` with untrusted content.
- Apply CSRF protection where applicable.
- Restrict CORS to the application's own domains; do not use wildcard origins with credentials.
- Apply rate limits and request/body-size limits to sensitive endpoints.

## 6. Security headers and transport

Production must use HTTPS. Configure and verify:
- Content Security Policy (CSP).
- Strict-Transport-Security (HSTS).
- X-Content-Type-Options.
- Frame protection through CSP `frame-ancestors` (or a compatible policy).

Avoid exposing debug information, stack traces, or test routes in production.

## 7. File uploads and OCR

- Validate file type and size on the server.
- Use random, non-guessable storage names.
- Store receipts privately, outside any public web root.
- Authorize every file read/download.
- Treat OCR text and metadata as untrusted input.
- Require user review before OCR output becomes an expense.

## 8. Realtime and external providers

- Authorize realtime channels and subscriptions.
- Do not trust realtime payloads as authoritative financial state.
- Keep external API credentials server-side.
- Restrict provider permissions and monitor failures.
- Do not send unnecessary personal or financial data to AI/OCR providers.

## 9. Financial integrity

- Use exact money arithmetic.
- Reconcile allocations exactly.
- Lock the conversion rate applied to an expense.
- Apply membership eligibility on the server.
- Use transactions for related expense, allocation, balance, and audit writes.
- Keep deterministic calculations separate from AI.
- Preserve audit history.

## 10. Logging, privacy, and operations

- Do not log passwords, tokens, session cookies, API keys, full receipt content, or unnecessary personal data.
- Use safe request identifiers for tracing.
- Define retention and deletion policies.
- Configure database backups and recovery before production.
- Separate development, preview/staging, and production credentials/data.
- Disable debug/test endpoints in production.

## 11. Mandatory 18-lock security audit

After application code is written, perform a **read-only first audit**. For each item report `PASS`, `FAIL`, `NOT APPLICABLE`, or `UNABLE TO VERIFY`. Include exact file and line evidence where available, a one-sentence risk, and the smallest practical fix.

| # | Mandatory lock |
|---:|---|
| 1 | No API keys/secrets in code or frontend bundle; secrets are server-side. |
| 2 | `.env` files are in `.gitignore` and are not committed. |
| 3 | Admin pages/routes require login and server-side role checks. |
| 4 | Users can access only their own authorized data; URL ID tampering cannot expose another user's data. |
| 5 | Server validates type/length/format; database access is parameterized; no SQL string building. |
| 6 | Passwords use Argon2id/bcrypt, or managed auth configuration is verified; never plaintext/fast hash. |
| 7 | XSS output is encoded; no unsafe HTML injection with untrusted content. |
| 8 | Login has rate limiting and lockout/progressive brute-force protection. |
| 9 | Every protected API endpoint checks auth and authorization on the server. |
| 10 | CORS allows only own domains; no wildcard with credentials. |
| 11 | CSP, HSTS, X-Content-Type-Options, and frame-ancestors protections are configured. |
| 12 | Debug/stack traces/test routes are disabled in production. |
| 13 | Run `npm audit` or equivalent and report vulnerable packages. |
| 14 | Inspect dead code: unused routes, old endpoints, and test files. |
| 15 | Uploads are type/size checked server-side, stored privately, and use random filenames. |
| 16 | Database least privilege and Supabase RLS/security rules are tested. Do not label a public Supabase project URL alone as a failure; test actual protections. |
| 17 | Search all Git history (`git log -p`) for secrets. Any committed key must be revoked/replaced; deleting history alone is insufficient. |
| 18 | Final report contains the full 18-lock table and the top three fixes ranked by risk. |

## 12. Audit procedure and approval gate

1. Audit only after code is written and before production release.
2. First audit is read-only.
3. Do not change files during the first audit.
4. Never print a secret value. If a secret is found, show at most the first three characters and total length; redact the remainder.
5. Missing evidence is `UNABLE TO VERIFY`, never silently `PASS`.
6. Provide exact file/line evidence where possible.
7. Include one-sentence risk and smallest fix for each failure.
8. Provide the full table and top three fixes ranked by risk.
9. Stop and wait for the user's explicit `OK` before modifying files.
10. After approved fixes, rerun tests and the full audit.

The user clarified that this audit happens **after code is written**. Do not run it against an empty documentation-only package.

## 13. Security release gate

Do not recommend production release while critical authorization, secret exposure, financial integrity, or upload vulnerabilities remain unresolved. Document residual risks and evidence.
