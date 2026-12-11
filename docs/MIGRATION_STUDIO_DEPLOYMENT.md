# Migration Studio Deployment Guide

## Architecture Separation
- **Cloudflare Workers (`src/worker/index.ts`, `wrangler.toml`)**: Hosts the lightweight control plane, health/status API, and web UI at `https://migration-rebranding-studio-dev.<subdomain>.workers.dev`.
- **Dedicated Node.js Browser Runner (`src/server/api.ts`, `src/cli/index.ts`)**: Runs Playwright/Chromium and filesystem-intensive crawl/export jobs outside Cloudflare Workers limits.

## Development Deployment Commands
```bash
# Authenticate Wrangler with the target Cloudflare account (5f5f36df78f965b3070865b24d777e2b)
npx wrangler login

# Set runtime secrets (never commit these)
npx wrangler secret put STUDIO_ADMIN_USER
npx wrangler secret put STUDIO_ADMIN_PASSWORD
npx wrangler secret put STUDIO_SESSION_SECRET

# Deploy to Cloudflare Workers development URL
npm run worker:deploy
```
