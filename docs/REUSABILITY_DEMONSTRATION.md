# Reusability Demonstration (Two Independent Synthetic Projects)

To prove Migration & Rebranding Studio works across completely unrelated websites, domains, brands, content structures, and configurations **without modifying a single line of core engine code**, we executed the full 8-milestone pipeline on two synthetic projects both locally and live on Cloudflare Workers + D1:

| Parameter | Synthetic Project 1 (`demo-apex-to-meridian`) | Synthetic Project 2 (`demo-nova-to-solstice`) |
|---|---|---|
| Source Brand & Company | `Apex Roasters` / `Apex Roasters LLC` | `Nova Botanicals` / `Nova Botanicals Inc.` |
| Target Brand & Company | `Meridian Coffee` / `Meridian Coffee Co.` | `Solstice Apothecary` / `Solstice Apothecary LLC` |
| Old Domain → New Domain | `apexroasters.example` → `meridiancoffee.example` | `novabotanicals.example` → `solsticeapothecary.example` |
| Protected Third-Party Terms | `FairTrade International`, `Rainforest Alliance` | `USDA Organic Certifiers` |
| Ambiguous Terms Flagged | `Apex` (`19` occurrences flagged for manual approval) | None |
| Pages Crawled & Built | `4 / 4` (`100%` coverage) | `4 / 4` (`100%` coverage) |
| Structured Fields Extracted | `.price` → `priceNumeric: 24`, `.sku` → `SKU-ETH-250` | `.price` → `priceNumeric: 38.5`, `.sku` → `NB-CHM-60` |
| Old Logos Removed & Replaced | `1` (`cms-logo-slot` inserted) | `1` (`cms-logo-slot` inserted) |
| Remaining Old-Brand Leaks | `0` | `0` |
| Milestones Completed | `8 / 8` (`100%`, approval gates passed) | `8 / 8` (`100%`, approval gates passed) |
| Automated QA Result | **PASSED (`5 / 5`)** | **PASSED (`5 / 5`)** |
| Core Engine Code Changes | **0 lines** | **0 lines** |
