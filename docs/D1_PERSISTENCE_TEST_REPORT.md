# Cloudflare D1 Persistence & Migration Test Report

**Database:** `migration-rebranding-studio-db` (`d7007347-4241-425d-a72e-0bafffc12aa9`)  
**Migration Workflow:** Versioned Wrangler migrations (`npx wrangler d1 migrations apply migration-rebranding-studio-db --remote`)

## 1. Versioned Migrations Applied & Preserved Records
- `0001_init.sql` — 6 core tables (`projects`, `profiles`, `milestones`, `jobs`, `artifacts`, `audit_logs`)
- `0002_sessions_and_runner.sql` — 2 additional tables (`revoked_sessions`, `runner_dispatches`)
- Verified via `SELECT name FROM d1_migrations ORDER BY id` — both migrations recorded cleanly.
- Verified existing records preserved across upgrade: `projects_preserved = 2` (`demo-apex-to-meridian`, `demo-nova-to-solstice`), `jobs_preserved = 12`.

## 2. Live Remote D1 CRUD & Validation Results
Executed directly against `https://migration-rebranding-studio-dev.168peptides.workers.dev`:
- **Malformed project config (`POST /api/projects` with invalid ID):** `HTTP 400`
- **Create project (`POST /api/projects`):** `HTTP 201` (`d1-live-crud-test`)
- **Retrieve project (`GET /api/projects/d1-live-crud-test`):** `HTTP 200`
- **Edit project (`PUT /api/projects/d1-live-crud-test`):** `HTTP 200` (`editedName: "D1 Live CRUD Test (Edited)"`)
- **Delete project (`DELETE /api/projects/d1-live-crud-test`):** `HTTP 200`
- **Confirm deletion (`GET /api/projects/d1-live-crud-test`):** `HTTP 404`
- **Existing synthetic projects preserved:** `["demo-nova-to-solstice", "demo-apex-to-meridian"]`
- **Audit logs persisted in D1:** `28` recorded events (`GET /api/audit`)
- **Database failure handling (`tests/acceptance-verification.test.ts`):** Simulated `D1_ERROR` returns `HTTP 500` cleanly without leaking credentials or secrets.
