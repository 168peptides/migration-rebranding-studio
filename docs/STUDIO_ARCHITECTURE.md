# Migration & Rebranding Studio — Architecture

```text
+-------------------------------------------------------------------+
|               Web Control Panel (15 Sections SPA)                 |
|                  src/ui/studio-app.ts                             |
+---------------------------------+---------------------------------+
                                  | HTTPS + HMAC-SHA256 HttpOnly Cookie
+---------------------------------v---------------------------------+
|          Unified Control-Plane API & Milestone Engine             |
|       src/studio/handler.ts   +   src/core/milestones.ts          |
+----------------+--------------------------------+-----------------+
                 |                                |
   Cloudflare Workers Runtime            Local Node.js Runner / CLI
     (src/worker/index.ts)          (src/server/api.ts, src/cli/index.ts)
                 |                                |
   +-------------v--------------+     +-----------v-----------------+
   |  D1StudioStore (Cloudflare |     | FileStudioStore (.studio-   |
   |  D1: migration-rebranding- |     | data/) + Filesystem/        |
   |  studio-db, 6 tables)      |     | Playwright/Firecrawl Runner |
   +-------------+--------------+     +-----------+-----------------+
                 |                                |
                 +---------------+----------------+
                                 |
+--------------------------------v----------------------------------+
|       Shared Reusable Migration & Rebranding Core Engines         |
|  - src/engine/runtime-engine.ts   - src/engine/rebranding-engine  |
|  - src/engine/adapters/html-extractor.ts (Cheerio DOM/metadata)   |
+-------------------------------------------------------------------+
```

## Key Architectural Guarantees
1. **Strict Product Separation:** Zero references to Square, ProTide Health, or 168 Peptidess exist in this repository.
2. **Single Source of Truth for Engines:** Web UI (Cloudflare Workers & Node.js), REST API, and CLI all call the same `RebrandingEngine`, `extractPageFromHtml`, and crawl/QA logic.
3. **Browser Execution Decoupling:** Cloudflare Workers handles fast control-plane operations, HTTP/sitemap crawling, D1 persistence, rebranding, comparison, and QA. Resource-intensive Playwright/Chromium authenticated sessions execute on the dedicated Node.js runner (`npm run studio:dev` / CLI).
4. **Security & Secret Isolation:** Credentials are stored only in Cloudflare Worker Secrets or gitignored `.cursor/secrets/secrets.local.json`, referenced by key, never sent to browser JavaScript, and redacted via `redactObject()` before writing job logs or audit entries.
