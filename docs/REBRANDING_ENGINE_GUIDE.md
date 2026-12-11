# Rebranding Engine Guide

## Capabilities
- Brand name, brand variants, company name, domain, URL, email, SEO/Open Graph, and custom replacements.
- **Dry-Run & Preview**: Inspect `proposedReplacements` before mutating any content.
- **Ambiguous Term Detection**: Terms listed in `rebranding.ambiguousTerms` are flagged as `high` risk and skipped unless explicitly approved.
- **Protected Terms & URLs**: Third-party brands, legal references, and external URLs listed in `protectedTerms`/`protectedUrls` are preserved verbatim.
- **Logo Handling**: Supports `cms-slot` (removes old logo assets and inserts a CMS-managed `<span class="cms-logo-slot">`), `placeholder`, or `replace`.
- **Rollback**: Every non-dry-run execution writes a rollback snapshot JSON file before applying transformations. Restore via `RebrandingEngine.restoreFromRollback(path)`.
- **Post-Rebrand Validation**: Automatically scans all output pages for any remaining old brand or old domain references.
