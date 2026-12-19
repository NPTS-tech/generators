# NPTS Budget Request

Generates the NPTS budget request PDF from one YAML file. Content and numbers live in `data/`; layout and print rules live in `src/`.

## Usage

Run from the generators repository root:

```bash
pnpm install
pnpm --filter @npts/budget-request run build -- data/2027.yml
```

Outputs go to `budget-request/dist/`:

- `dist/npts-budget-request-2027.pdf`

```bash
pnpm --filter @npts/budget-request run build -- data/2027.yml --out-dir dist --html
```

`--html` also writes the rendered HTML next to each PDF. Accepts a single `data/*.yml` file by default when no path is passed.

- The budget total is computed from the row amounts and is available in prose as `{{budget_total}}`.
- The generator refuses to write a PDF if page content overflows. Trim the section instead of shipping clipped text.
- Playwright needs Chromium. Run `pnpm --filter @npts/pdf-kit exec playwright install chromium` from the repository root, or point `PLAYWRIGHT_BROWSERS_PATH` at an existing install. `CHROMIUM_EXECUTABLE` overrides the browser binary directly.

## Files

| Path | Purpose |
|---|---|
| `data/2027.yml` | Budget request content. |
| `data/<year>.yml` | Additional campaign content, if needed. |
| `src/template.mjs` | Renders the budget request to HTML and validates the data file. |
| `src/document.css` | Print stylesheet for the budget request. |
| `src/config.mjs` | Generator registration: fonts, CSS, validation, output naming/publication, and overflow selectors. |
| `src/generate.mjs` | Thin CLI entrypoint using `@npts/pdf-kit`. |

## Data reference

| Key | What goes in it |
|---|---|
| `brief.year` | Integer year. Used in output filenames and `{{budget_year}}`. |
| `brief.header` | Top running label, e.g. `NPTS / BUDGET REQUEST / 2027`. |
| `brief.title` | Main heading. |
| `brief.footer` | Footer label. |
| `brief.sections` | Ordered sections: `heading`, optional `paragraphs[]`, `bullets[]`, `budget`, and 1-based `page` (defaults to 1). Pages must be numbered without gaps. |
| `brief.sections[].budget` | Optional table with `total_label`, `rows[]` (`label`, numeric `amount`), and an optional `note` printed under the table. Total is computed from the rows. |

Use `**text**` for bold inline text. The budget request is US Letter, with self-hosted IBM Plex Sans embedded in the PDF so output is identical on any machine. Sections support multiple pages via `brief.sections[].page`.
