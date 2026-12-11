# Engine Reusability & Worker-Runner Integration Test Report

**Test Runner:** Vitest (`npm test`) — **3 test files, 9/9 tests passed**  
**TypeScript Check:** `tsc --noEmit` — **0 errors**  
**Build:** `tsc` — **0 errors**

## 1. Independent Engine & CLI Parity
- `MigrationEngine` (`src/engine/migration-engine.ts`) and `RebrandingEngine` (`src/engine/rebranding-engine.ts`) execute independently of the web UI (`tests/reusability.test.ts` — `2/2` passed).
- Standalone CLI (`src/cli/index.ts`) runs the exact same engines (`audit -> crawl -> export -> rebrand --dry-run -> rebrand -> build -> compare -> test`) and passed `3/3` QA checks (`100%` coverage, `0` old-brand references).
- Two completely unrelated synthetic projects (`Apex Roasters -> Meridian Coffee` and `Nova Botanicals -> Solstice Apothecary`) executed end-to-end both locally and live on Cloudflare Workers + D1 with **zero core engine code changes** (`5/5` QA checks passed on both).

## 2. Cloudflare Worker ↔ Dedicated Node.js Runner Verification (`tests/acceptance-verification.test.ts`)
- **Runner Authentication:** Unauthorized `POST /runner/execute` rejected with `HTTP 401`.
- **Authorized Execution & Persistence:** Control plane dispatched job via `POST /api/projects/:id/runner/dispatch` with `Bearer RUNNER_SHARED_SECRET`; Node.js runner crawled `4` pages and returned structured `CrawlReport`, persisted to store (`job.status = "completed"`).
- **Callback Authentication:** Unauthorized `POST /api/runner/callback` rejected with `HTTP 401`.
- **Unavailability Handling:** Dispatching to an unreachable runner endpoint returned `HTTP 502`, marked the job `failed` with explicit error diagnostics (`Runner unavailable or failed`), and recorded an audit event without crashing the Worker.
