# NPTS Annual Report

Generates the NPTS annual report PDF from one YAML file. Content and numbers live in `data/`; branding, layout, and print rules live in `src/`.

## Usage

Run from the generators repository root:

```bash
pnpm install
cp annual-report/data/2025.example.yml annual-report/data/2026.yml   # edit it
pnpm --filter @npts/annual-report run build -- data/2026.yml
```

Output goes to `annual-report/dist/npts-annual-report-<year>.pdf` (`-sample` is appended while `report.draft: true`). The example builds to `dist/npts-annual-report-2025-sample.pdf`:

```bash
pnpm --filter @npts/annual-report run sample
pnpm --filter @npts/annual-report run build -- data/2026.yml --out-dir dist --html
```

- `report.draft: true` stamps the cover and every page footer with `DRAFT — placeholder figures`. Set it to `false` once figures are final. Drafts are built locally but excluded from the publish manifest.
- `--html` writes `npts-annual-report-<year>.html` beside the PDF.
- The generator refuses to write a PDF if any page's content overflows. Trim the section or move overflow into the next page.
- Playwright needs Chromium. Run `pnpm --filter @npts/pdf-kit exec playwright install chromium` from the repository root, or point `PLAYWRIGHT_BROWSERS_PATH` at an existing install. `CHROMIUM_EXECUTABLE` overrides the browser binary directly.

## Files

| Path | Purpose |
|---|---|
| `data/2025.example.yml` | Fully commented sample report. Every value is a placeholder or a figure from npts.tech. |
| `data/<year>.yml` | Real report data. Not committed unless the org decides to publish figures from the repo. |
| `src/template.mjs` | Renders YAML to paginated HTML. Sections are conditional: omit a key and its page disappears. |
| `src/report.css` | Print stylesheet and brand tokens. |
| `src/config.mjs` | Generator registration: fonts, CSS, validation, document naming/publication, and overflow selectors. |
| `src/generate.mjs` | Thin CLI entrypoint using `@npts/pdf-kit`. |

## Data reference

| Key | What goes in it |
|---|---|
| `report.year` | Integer year. Used on cover, headers, footers, and default output filename. |
| `report.headline` / `report.subtitle` | Cover headline and mission sentence. |
| `report.draft` | `true` adds draft stamps; `false` omits them. |
| `organization` | Name, mission, tax status, address, email, website, donate URL. |
| `letter` | `heading`, `lede`, `paragraphs[]`, `signer`, `signer_role`. |
| `impact` | `heading`, `lede`, `stats[]` (`value`, `label`, optional `note`), `paragraphs[]`, `highlights[]`. Renders four stats per row. |
| `programs` | `heading`, `lede`, `items[]` (`name`, `summary`, `meta`). Paginated four per page. |
| `applications` | List of `{slug, title, status, age, summary, partner}`. Paginated six per page. Optional `applications_heading`, `applications_summary`, `applications_lede`. |
| `students` | `heading`, `lede`, `stats[]`, `highlights[]`, and one `story` (`tag`, `title`, `body`). |
| `finance` | `currency`, `revenue[]`, `expenses[]` (each `{label, amount}` with numeric `amount`), `notes[]`, `heading`, `lede`, `net_label`. Totals, shares, bars, and net are computed from the rows. |
| `outlook` | `heading`, `lede`, `items[]` (`title`, `summary`). |
| `supporters` | List of donor names or acknowledgement categories; `supporters_note` for permission wording. |
| `board` | List of `{name, role}`; `board_note` for the volunteer disclosure. |

## Branding

Colors and type come from `npts.tech/tailwind-npts.js` and `npts.tech/tailwind.config.js`:

| Token | Value | Use |
|---|---|---|
| `bg` / `deep` | `oklch(0.17 0.008 150)` / `oklch(0.13 0.008 150)` | Page background / grid lines |
| `fg` / `mid` / `dim` | `oklch(0.93 0.006 150)` / `0.72` / `0.55` (hue 150) | Text on every page |
| `acc` | `oklch(0.82 0.170 150)` | Accent across the report |
| `card` / `line` | `oklch(0.20 0.008 150)` / `oklch(0.28 0.020 150)` | Card fills and hairline rules |
| `sans` / `mono` | IBM Plex Sans / IBM Plex Mono | Prose / labels, numbers, metadata |

Fonts are self-hosted from `@fontsource` packages and embedded in the PDF, so output is identical on any machine. Page size is US Letter. The dark terminal grid theme runs across every page — cover, interior, and back cover — with light Plex text and the bright green accent on the `term-bg` background. Interior pages differ in density, not palette: cards use `term-card`, rules use `term-line`, and every sheet carries the grid.

## Suggested report format

8–12 pages, published annually, after the year's Form 990 is filed. Fixed order:

1. **Cover** — org wordmark, year, one sentence that says what NPTS is for.
2. **From the board** — 300–500 words: what changed this year, one decision you made, one thing that went wrong and what you did about it. Signed by a person, not "the board".
3. **Impact at a glance** — four numbers, each with period and definition. Keep the same four every year so readers can compare. Prefer operational outcomes (apps kept in production, uptime, students mentored, dollars charged to partners) over reach metrics.
4. **Programs** — the three services as delivered, with the cost to partners stated explicitly.
5. **Partners and supported applications** — portfolio counts plus one row per application: title, status, age, partner, outcome. Add maintenance work that is otherwise invisible: restores verified, incidents resolved, dependency upgrades.
6. **Student pipeline** — mentored count, where students came from, what they shipped, where they went. One named story with a before/after is worth more than a list of activities.
7. **Financials** — revenue by source, expenses by category, net change. Three to six categories, rounded to whole dollars, reconciled to the Form 990. Explain in-kind items separately. This is the page institutional funders read first.
8. **Looking ahead** — three or four specific commitments. Each should have a result you can check next year; avoid "continue to support" items.
9. **Thanks and governance** — supporters (with written permission), board and team, volunteer disclosure, tax status, contact, donation link.

Content rules that keep the report credible:

- Every number has an owner and a source. Put the source in the data file or a note, not in your head.
- Report a miss alongside the wins; the site's own principle is "say what we can't do".
- Do not include partner or student names without permission. The sample uses `[partner name]` and `[Name]` deliberately.
- Keep the draft stamp on until the books and the 990 agree.
- One report per year, generated from the repo, so next year is a data edit rather than a redesign.
