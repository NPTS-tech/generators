# NPTS Generators

One repository for NPTS document generators. Each generator is a pnpm workspace package at the repository root; rendering code that every generator needs lives once in `packages/pdf-kit`.

The repository is public. Everything it produces (annual reports, budget requests, fact sheets) is published on npts.tech, so the source YAML holds no confidential information, and publishing it creates no security exposure. `publish: false` keeps a PDF off the site, but its data file stays visible in the repository, so do not commit figures that must not be public yet.

## Layout

| Path | Purpose |
|---|---|
| `annual-report/` | Annual report generator (`@npts/annual-report`). |
| `budget-request/` | Budget request generator (`@npts/budget-request`). |
| `fact-sheet/` | Fact sheet generator (`@npts/fact-sheet`), one PDF per data file. |
| `packages/pdf-kit/` | Shared YAML loading, validation, font embedding, Playwright rendering, overflow checks, and CLI. |
| `scripts/build-site.mjs` | Builds every publishable PDF into `site/` and writes `site/manifest.json`. |
| `facts.yml` | Every reach figure, price, rate, and case-study figure, referenced from data files as `{{key}}`. |
| `.github/workflows/pages.yml` | Builds the site and deploys it to GitHub Pages on every push to `main`. |

## Content workflow

Notion holds NPTS's concepts and decisions: programs, pricing, partner details. This repository holds the published wording. Notion keeps no copies of the documents; the YAML here is the only version of each fact sheet, report, and request.

Updates are made by hand, so a person reads every change before it is published:

1. Read the relevant Notion pages.
2. Edit the document's `data/*.yml`, or `facts.yml` for a figure used across documents.
3. Build locally (`pnpm --filter @npts/<generator> run build -- data/<file>.yml`) and read the PDF.
4. Push to `main`. The Pages workflow republishes every PDF, and npts.tech lists them from the manifest.

There is no automatic sync from Notion.

## Generator contract

Each generator owns its content and presentation:

- `data/*.yml` — content. Files named `*.example.yml` are samples and are never published by CI.
- `src/template.mjs` — exports `validate(data)` and renders HTML. HTML must contain `/*__FONTS__*/` and `/*__CSS__*/` placeholders.
- `src/config.mjs` — default-exports `defineGenerator(import.meta.url, {...})` with fonts, CSS path, validator, output documents, and page selectors.
- `src/generate.mjs` — thin CLI wrapper around `@npts/pdf-kit`'s `runCli`.
- `dist/` — generated PDFs and optional HTML. Ignored by git.

`documents(data)` returns one or more `{ name, title, year, html, publish }` entries. `name` is the local output basename. `title` (required when published) and `year` (optional) are copied into the site manifest. `publish: false` builds locally but keeps the PDF off the site; drafts use it.

### Shared facts

Every reach figure, price, rate, and case-study figure lives once in `facts.yml`, and data files reference it as `{{key}}`, e.g. `"As of {{reach_as_of}}, NPTS hosts **{{reach_apps}} applications**"`. `pdf-kit` substitutes facts into every string of the data file before validation, so updating a fact and pushing republishes every PDF that uses it. A placeholder that is neither a fact nor a variable the generator fills itself (such as the budget request's `{{budget_total}}`) fails the build with its name. The budget request's line items stay in its own data file: they are that year's budget, and the generator totals them.

All generators share one CLI:

```bash
pnpm --filter @npts/<generator> run build -- [data.yml] [--out-dir dist] [--html]
```

`--out-dir` resolves relative to the generator package, and `--html` writes rendered HTML beside each PDF. Without a data path, `defaultData` in `src/config.mjs` chooses one.

Install dependencies once at the repository root:

```bash
pnpm install
pnpm --filter @npts/pdf-kit exec playwright install chromium
```

Playwright also accepts `PLAYWRIGHT_BROWSERS_PATH` or `CHROMIUM_EXECUTABLE` in environments with Chromium already installed.

## Adding a generator

1. Create `generators/<id>/` with a unique package name (`@npts/<id>`), `type: module`, a `build` script pointing at `node src/generate.mjs`, and `@npts/pdf-kit: workspace:*` plus any `@fontsource/*` packages it needs.
2. Add `data/`, `src/template.mjs`, `src/document.css`, and `src/config.mjs`.
3. Register fonts in `config.mjs` and return `{ name, title, year, html, publish }` outputs from `documents(data)`.
4. Add `src/generate.mjs` with `runCli(config)`.

No workspace or CI file edits are required: `pnpm-workspace.yaml` includes top-level packages, and `scripts/build-site.mjs` discovers any root-level directory with `package.json` and `src/config.mjs`.

## Publishing to GitHub Pages

`.github/workflows/pages.yml` runs on every push to `main` and on `workflow_dispatch`. Pages replaces the whole site on each deploy, so the workflow rebuilds every publishable PDF:

```bash
pnpm run build:site   # writes site/, ignored by git
```

For each generator, every `data/*.yml` except `*.example.yml` is built. Its published output is copied to `site/<generator-id>/<data-file-stem>.pdf`, so the hosted tree follows the repository layout:

| Source | Hosted at |
|---|---|
| `annual-report/data/2027.yml` | `https://npts-tech.github.io/generators/annual-report/2027.pdf` |
| `budget-request/data/2027.yml` | `https://npts-tech.github.io/generators/budget-request/2027.pdf` |
| — | `https://npts-tech.github.io/generators/manifest.json` |

A data file may produce at most one published document; the build fails otherwise. It also fails when a published document has no `title`.

### Manifest

npts.tech reads `manifest.json` in the browser to list documents on `/documents` and `/documents/<generator-id>`. `path` is relative to the manifest URL. Pages serves `Access-Control-Allow-Origin: *`, so cross-origin fetches work. npts.tech lists only the generators registered in its `utils/documents.ts`, so a new generator also needs an entry there.

```json
{
  "version": 1,
  "generatedAt": "2026-12-19T17:00:00.000Z",
  "commit": "<git sha>",
  "documents": [
    {
      "generator": "budget-request",
      "path": "budget-request/2027.pdf",
      "title": "NPTS Budget Request 2027",
      "year": 2027,
      "bytes": 123456
    }
  ]
}
```

`documents` is sorted by generator, then path. `year` is `null` when the generator does not set one. A breaking change to the shape bumps `version`.
