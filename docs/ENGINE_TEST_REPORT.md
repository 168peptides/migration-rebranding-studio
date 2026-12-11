# Engine Test Report

**Date:** 2026-12-10  
**Runner:** Vitest (`v3.2.7`)  
**TypeScript Check:** `tsc --noEmit` — Passed (0 errors)  
**Build:** `tsc` — Passed (0 errors)

## Test Summary
- **Test File:** `tests/reusability.test.ts`
- **Tests Passed:** 2 / 2 (100%)
- **Verified Capabilities:**
  1. Project YAML creation, loading, and schema validation.
  2. Source inspection and crawling with CSS selector extraction and field mapping (`price` -> `priceNumber`).
  3. JSON export (`pages.json`, `sitemap.json`, `assets.json`, `summary.json`).
  4. Dry-run rebranding preview and ambiguous term detection.
  5. Full rebranding, protected term preservation, logo removal/CMS-slot replacement, theme CSS variable injection, and rollback restoration.
  6. Destination static build and manifest generation.
  7. Source-to-target comparison (100% page coverage).
  8. Automated QA (0 remaining old-brand references).
  9. Job retry/checkpointing via `JobStore`.
