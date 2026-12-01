# TripsForge website security checklist audit

Reviewed: 2026-12-02  
Basis: `Website_Security_20_Point_Checklist-2.pdf` and the current public TripsForge repository / production response.  
Scope: code and deployment checks available through the repository and Vercel integration. This is not a full penetration test.

## Status summary

- **Verified mitigations:** security headers, API CORS removal, strong new share-code entropy, repository-history secret scan, CodeQL, dependency update automation, bounded API input parsing.
- **Open blockers:** distributed API rate limiting, dependency vulnerabilities, client-side Supabase token persistence, live cross-user authorization testing, account-level MFA / branch protection settings.
- **Not applicable / not found:** no application upload endpoint or webhook receiver was found in the reviewed code paths.

## 20 checks

| # | Checklist item | Status | Evidence / remaining work |
|---|---|---|---|
| 01 | SQL Injection (SQLi) | Partial | Reviewed Supabase query-builder / ORM usage in the inspected paths. Continue a repository-wide review of raw SQL and test all database inputs. |
| 02 | Cross-Site Scripting (XSS) | Fix in PR | Chart style generation interpolated configurable values into a style element. PR #193 validates colors and keys and adds an injection regression test. Streamdown 2.x security update is still pending PR #182. |
| 03 | Cross-Site Request Forgery (CSRF) | Architecture-dependent | The browser Supabase client uses bearer-token auth rather than an app-managed cookie session. Confirm state-changing operations do not rely on ambient cookies and test origin behavior. |
| 04 | File Upload Validation | Not applicable in reviewed code | No app upload route or upload UI was found. S3 packages alone do not establish an upload feature. Re-audit if uploads are added. |
| 05 | Server-Side Request Forgery (SSRF) | Partial | Reviewed research path uses fixed provider URLs and validates result URLs; no arbitrary URL-fetch route was identified in inspected paths. Complete review of every server fetch and redirect path. |
| 06 | BOLA / IDOR | Partial | Supabase migrations contain owner-scoped RLS policies. Live two-account read/edit/delete tests have not been completed because production test credentials are not available here. |
| 07 | Rate Limiting | **Blocked** | No shared Redis/Upstash backend is configured. Vercel Firewall custom rate limits returned plan-required HTTP 402; the active firewall config has no custom rate-limit rule. Do not rely on serverless in-memory counters. Add a shared limiter or upgrade Vercel security plan. |
| 08 | Password Hashing | Supabase-managed | No custom password database was found. Supabase Auth is responsible for password hashing; verify the Supabase project auth configuration and password policy in its dashboard. |
| 09 | Multi-Factor Authentication (MFA) | Not verified | Supabase/GitHub/Vercel/Cloudflare/domain account MFA and privileged-user enforcement require account settings access. |
| 10 | Server-Side Permissions & RLS | Partial | RLS and owner-scoped policies exist in migrations. Verify deployed policies, grants, storage policies, and direct access with anon/user/service roles. |
| 11 | Strong JWT Secrets & Validation | Supabase-managed / partial | Supabase Auth issues and validates its JWTs. No custom JWT verifier was identified in the reviewed public API. Verify issuer, audience, expiry, key rotation, and privileged server-side validation in Supabase settings. |
| 12 | Server-Side API Keys | Verified in reviewed paths | Provider keys are configured as server environment variables; the client exposes only the Supabase publishable key. Full-history Gitleaks scan passed. Continue rotating any key suspected of exposure. |
| 13 | Avoid Sensitive Tokens in LocalStorage | **Finding** | The Supabase browser client sets `persistSession: true`; Supabase JS persists session tokens in browser storage by default. This is vulnerable to token theft if XSS occurs. A true HttpOnly session migration needs server-managed auth and refresh handling; changing this to non-persistent auth would break expected sign-in persistence. |
| 14 | Secure HttpOnly Cookies | Not applicable to current session design | The app currently uses browser-persisted Supabase bearer sessions, not an app-owned HttpOnly cookie session. If migrating to cookies, enforce HttpOnly, Secure, SameSite, narrow domain/path, expiry, and logout invalidation. |
| 15 | Remove Default Credentials | Partial | No known default admin/demo login was identified in the reviewed repository search. Supabase users, seed data, and production service credentials require dashboard verification. |
| 16 | Strict CORS | Verified for API | The API response no longer returns `Access-Control-Allow-Origin: *`; invalid-input API responses were checked live. Static public HTML may receive wildcard CORS from the hosting layer; it does not grant credentialed API access. |
| 17 | Webhook Signature Verification | Not applicable in reviewed code | No webhook receiver route was found. If a provider webhook is added, verify raw-body signature, timestamp, and replay protection. |
| 18 | Source Map Exposure | Verified in reviewed build | Vite production config does not enable source maps, and the deployed HTML/bundle check found no source-map reference. Recheck after build configuration changes. |
| 19 | Clean Production Logs | Partial | Reviewed recent Vercel errors for provider quota, invalid dates, and a function memory failure; no secret value was observed. Add structured redaction and retention review; never log tokens, passwords, or full sensitive payloads. |
| 20 | Dependency Updates & Vulnerability Checks | **Open blocker** | After merged dependency updates, the last audit reported **79 advisories: 4 critical, 10 high, 51 moderate, 14 low**. Critical findings include Vitest, proxy-addr, and Tinypool. CI audit remains report-only until remediation. CodeQL and Gitleaks passed. |

## Changes merged so far

- PR #156: baseline security headers and `SECURITY.md`.
- PR #169: remove wildcard API CORS and generate new 128-bit share tokens. Existing share links were not rotated.
- PR #171: remove unresolved analytics placeholders and fix build diagnostics.
- PR #174: CodeQL, full-history Gitleaks, Dependabot, and dependency audit workflow.
- PR #175, #176, #177: update GitHub Actions runners.
- PR #178: 58 minor/patch dependency updates; CI passed.
- PR #179: dotenv update; CI passed.
- PR #188: nanoid update; CI passed.
- PR #191: pin pnpm 10.34.5 and remove the old pnpm package dependency; CI passed.
- PR #192: daily dependency updates and separate security update grouping; CI passed.

## Production checks performed

- Production security headers returned: HSTS, nosniff, frame denial, strict referrer policy, restricted Permissions-Policy, and baseline CSP.
- Invalid flight date, invalid place category, and invalid coordinates returned HTTP 400 without invoking provider search.
- Full-history Gitleaks scan passed.
- CodeQL analysis passed on the reviewed main commit.
- Production deployment reached READY after the merged security changes.

## Release sign-off

**Not signed off.** The checklist is not anomaly-free until the critical/high dependency backlog is cleared, distributed rate limiting is deployed, token-storage risk is addressed or formally accepted, live RLS/BOLA tests pass, and account-level MFA / repository protection settings are verified.
