# Reusable Migration Engine Guide

Migration & Rebranding Studio is a configuration-driven, standalone migration platform written in TypeScript/Node.js.

## Architecture
- **Core (`src/core/`)**: YAML/JSON configuration loader & validator, secret resolver (never logs values), and persistent `JobStore` with checkpointing, retry, and audit logging.
- **Crawl Adapters (`src/engine/adapters/`)**:
  - `http`: Sitemap discovery + recursive HTTP/HTML crawler with depth/page limits, include/exclude regex patterns, and SHA-256 duplicate detection.
  - `filesystem`: Local static directory crawler for offline archives and synthetic test projects.
  - `firecrawl`: Firecrawl REST API integration.
  - `playwright`: Dedicated Node.js browser runner interface for dynamic SPAs and authenticated dashboards (kept separate from Cloudflare Workers).
- **Migration Engine (`src/engine/migration-engine.ts`)**: Orchestrates `audit`, `inspect`, `crawl`, `export`, `rebrand`, `build`, `compare`, and `test` (QA).
- **Rebranding Engine (`src/engine/rebranding-engine.ts`)**: Safe, rule-based brand, domain, email, metadata, theme, and logo transformation with dry-run, ambiguous term detection, protected terms, and rollback snapshots.
