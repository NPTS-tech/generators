# NPTS Fact Sheets

Generates one PDF per `data/*.yml` file: short documents for a single audience or service (For Funders, Fractional CTO, and so on). Every sheet shares one layout in `src/`.

## Usage

Run from the generators repository root:

```bash
pnpm install
pnpm --filter @npts/fact-sheet run build -- data/for-funders.yml
pnpm --filter @npts/fact-sheet run build -- data/for-funders.yml --out-dir dist --html
```

The PDF is written to `fact-sheet/dist/npts-<title-slug>.pdf`. On the site it is published as `fact-sheet/<data-file-stem>.pdf`, e.g. `fact-sheet/for-funders.pdf`.

- A sheet is at most two US Letter pages. The generator refuses to write a PDF when content overflows a page; trim it or move a section to page 2.
- The page header (`NON-PROFIT TECHNICAL SUPPORT · FACT SHEET`) and footer (`NPTS · npts.tech · info@npts.tech`, page count) are fixed in `src/template.mjs`, so every sheet carries the same contact.

## Data reference

| Key | What goes in it |
|---|---|
| `sheet.title` | Heading on page 1. Also the title in the site manifest. |
| `sheet.summary` | Bullets in the highlighted box under the title. |
| `sheet.sections[]` | `heading`, optional `page` (1 or 2, default 1, no gaps), and ordered `blocks`. |
| `blocks[]` | Exactly one key each: `p` (text), `bullets` (list), `steps` (numbered list), `table` (`columns`, `rows` of text cells, optional `widths` in percent), or `quote` (`text`, `by`). |

Inline text supports `**bold**` and links written as `[text](https://…)` or `[text](mailto:…)`.

Prices, rates, revenue bands, reach, and case-study figures are written as `{{key}}` and come from the repository's `facts.yml`.
