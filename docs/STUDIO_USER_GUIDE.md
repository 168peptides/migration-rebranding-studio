# Migration & Rebranding Studio — User Guide

## 1. Accessing the Web Control Panel
- **Cloudflare Development URL:** `https://migration-rebranding-studio-dev.168peptides.workers.dev`
- **Local Development Server:** `npm run studio:dev` → `http://localhost:4100`
- Sign in using your configured admin username and password (`STUDIO_ADMIN_USER` / `STUDIO_ADMIN_PASSWORD` in Cloudflare Secrets or `.cursor/secrets/secrets.local.json`).

## 2. Creating a New Migration Project (Zero Code Changes)
1. Open **Section 2 — Project Creation Wizard** (or click **+ Load 2 Synthetic Demo Projects** in the top bar to test immediately).
2. Optionally choose a **Reusable Profile** (e.g., *E-Commerce Storefront + CMS Rebrand*).
3. Enter Source URL, Crawl Adapter, Old/New Brand & Domain, GitHub Org/Repo, Target Platform/Database, and Approval Gate preference.
4. Click **Create Project & Initialize Milestones**.

## 3. Configuring Details Across Sections 3–6 & 15
- **Section 3:** Save the current project as a reusable profile or inspect full JSON config.
- **Section 4:** Configure auth mode (`none`, `chrome-profile`, `playwright-storage`, `bearer`, `basic`, `cookie-jar`), browser profile, credential reference key (never raw secrets), max pages/depth, and include/exclude regex patterns.
- **Section 5:** Configure Target URL, CMS type/admin URL, database provider, content types, and data entities.
- **Section 6:** Configure GitHub organization, repository, branch, and Pull Request workflow.
- **Section 15:** Review Cloudflare control-plane health, dedicated browser runner info, and project deployment environment.

## 4. Running the 8-Milestone Workflow (Section 7)
1. Run `M1-config` → `M2-discovery` → `M3-extraction` → `M4-export`. (Prerequisites are enforced automatically.)
2. Run `M5-rebrand` to generate the **Dry-Run Preview**. Review replacements in **Section 11**, optionally approve ambiguous terms, then click **Approve Gate** to apply rebranding and store a rollback snapshot.
3. Run `M6-build` → `M7-qa`. Inspect results in **Section 10** and **Section 12**.
4. Run `M8-deploy` and click **Approve Gate** once QA passes 100%.

## 5. Operating via Standalone CLI
The CLI invokes the exact same reusable engines:
```bash
npm run migration:new -- --id my-proj --name "My Project" --source https://old.example/ --old-brand "Old" --new-brand "New" --old-domain old.example --new-domain new.example
npm run migration:audit -- --config ./projects/my-proj/project.yaml
npm run migration:crawl -- --config ./projects/my-proj/project.yaml
npm run migration:export -- --config ./projects/my-proj/project.yaml
npm run migration:rebrand -- --config ./projects/my-proj/project.yaml --dry-run
npm run migration:rebrand -- --config ./projects/my-proj/project.yaml
npm run migration:build -- --config ./projects/my-proj/project.yaml
npm run migration:compare -- --config ./projects/my-proj/project.yaml
npm run migration:test -- --config ./projects/my-proj/project.yaml
```
