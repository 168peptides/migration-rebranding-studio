# Authentication & Security Audit Report

**Audit Date:** 2026-12-10  
**Scope:** `src/worker/index.ts`, `src/studio/handler.ts`, `src/runner/browser-runner.ts`, `src/core/secrets.ts`, `src/ui/studio-app.ts`

## Findings Remediated
1. **Removed predictable fallback session secret:** `src/worker/index.ts` previously fell back to `'fallback-dev-only-set-wrangler-secret'` and default `'admin'` username. All fallbacks have been removed; `src/worker/index.ts` now passes raw `env.STUDIO_ADMIN_USER`, `env.STUDIO_ADMIN_PASSWORD`, and `env.STUDIO_SESSION_SECRET`.
2. **Fail-closed enforcement:** `isAuthConfigured()` in `src/studio/handler.ts` requires non-empty `adminUser`, non-empty `adminPassword`, and `sessionSecret.length >= 16`. When missing, login and all protected `/api/*` endpoints fail closed with `HTTP 503`.
3. **Empty password rejection & timing-safe comparison:** Empty or whitespace-only passwords are rejected with `HTTP 401`. Username, password, and bearer tokens are compared using SHA-256 + `crypto.timingSafeEqual`.
4. **Cookie security flags (verified live on HTTPS):**
   - `HttpOnly: true`
   - `SameSite=Strict: true`
   - `Secure: true`
5. **Server-side session expiration & logout invalidation:** Every issued cookie contains a unique `jti` (`crypto.randomUUID()`) and `exp`. `POST /api/auth/logout` writes `jti` into D1 table `revoked_sessions` (`migrations/0002_sessions_and_runner.sql`). Live test confirmed:
   - `POST /api/auth/logout` → `200`
   - Replaying the logged-out cookie against `GET /api/dashboard` → `401 Unauthorized`
   - Tampered cookie → `401 Unauthorized`
6. **Authorization across all protected endpoints:** Automated suite (`tests/acceptance-verification.test.ts`) verified `HTTP 401` without a valid session on all 14 protected routes (`GET/POST/PUT/DELETE /api/projects*`, `/api/dashboard`, `/api/profiles`, `/api/milestones`, `/api/run/*`, `/api/runner/dispatch`, `/api/jobs`, `/api/audit`, `/api/deployment`).
7. **Secret isolation & log redaction:** UI HTML never contains credentials or secrets; `redactObject()` masks sensitive keys before writing jobs or audit logs; DB error responses never expose credentials.
