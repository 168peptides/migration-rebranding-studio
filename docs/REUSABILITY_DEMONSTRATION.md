# Reusability Demonstration

To prove that Migration & Rebranding Studio is genuinely reusable and contains zero hardcoded project details, `tests/reusability.test.ts` runs the exact same core engine against two completely unrelated synthetic websites:

| Attribute | Synthetic Project 1 | Synthetic Project 2 |
|---|---|---|
| Project ID | `alpha-roasters` | `beta-botanicals` |
| Old Brand -> New Brand | `Apex Roasters` -> `Meridian Coffee` | `Nova Botanicals` -> `Solstice Apothecary` |
| Old Domain -> New Domain | `apexroasters.example` -> `meridiancoffee.example` | `novabotanicals.example` -> `solsticeapothecary.example` |
| Protected Third-Party Term | `FairTrade International` | `USDA Organic Certifiers` |
| Core Engine Code Changes | 0 | 0 |
| QA Result | Passed (0 old-brand refs, 100% coverage) | Passed (0 old-brand refs, 100% coverage) |
