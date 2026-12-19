import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { parse } from 'yaml';

export function defineGenerator(moduleUrl, config) {
  return {
    ...config,
    root: path.resolve(path.dirname(fileURLToPath(moduleUrl)), '..'),
  };
}

function listYamlFiles(root) {
  const dataDir = path.join(root, 'data');
  if (!fs.existsSync(dataDir)) return [];
  return fs
    .readdirSync(dataDir)
    .filter((name) => name.endsWith('.yml'))
    .sort();
}

function resolveDataPath(config, dataPath) {
  if (dataPath) {
    if (path.isAbsolute(dataPath)) return dataPath;
    const fromCwd = path.resolve(process.cwd(), dataPath);
    if (fs.existsSync(fromCwd)) return fromCwd;
    return path.resolve(config.root, dataPath);
  }

  const files = listYamlFiles(config.root);
  const picked = config.defaultData
    ? config.defaultData({ root: config.root, files })
    : files.length === 1
      ? `data/${files[0]}`
      : null;

  if (picked) {
    return path.isAbsolute(picked) ? picked : path.resolve(config.root, picked);
  }

  const example = files[0] ? `data/${files[0]}` : 'data/<year>.yml';
  throw new Error(`No data file given and no default exists. Pass a file, e.g. ${example}.`);
}

function buildFontCss(config) {
  const require = createRequire(path.join(config.root, 'package.json'));
  return (config.fonts || [])
    .map(([family, weight, modulePath]) => {
      const file = require.resolve(modulePath);
      const data = fs.readFileSync(file).toString('base64');
      return `@font-face { font-family: "${family}"; font-style: normal; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format("woff2"); }`;
    })
    .join('\n');
}

function injectAssets(html, fonts, css) {
  return html.replace('/*__FONTS__*/', fonts).replace('/*__CSS__*/', css);
}

async function findOverflow(page, config) {
  return page.evaluate(
    ({ bodySelector, chapterSelector }) =>
      [...document.querySelectorAll('.page')]
        .map((el) => {
          const body = bodySelector ? el.querySelector(bodySelector) : null;
          const chapter = chapterSelector ? el.querySelector(chapterSelector)?.textContent?.trim() || null : null;
          return {
            page: el.dataset.page,
            chapter,
            overflowsY: el.scrollHeight > el.clientHeight + 1 || (body && body.scrollHeight > body.clientHeight + 1),
            overflowsX: el.scrollWidth > el.clientWidth + 1,
          };
        })
        .filter((result) => result.overflowsY || result.overflowsX),
    {
      bodySelector: config.bodySelector || '.page-body',
      chapterSelector: config.chapterSelector || null,
    },
  );
}

function formatOverflow(overflow) {
  return overflow
    .map((result) => {
      const axes = [result.overflowsY && 'y', result.overflowsX && 'x'].filter(Boolean).join('+');
      const label = result.chapter ? ` (${result.chapter})` : '';
      return `  - page ${result.page}${label}: ${axes} overflow`;
    })
    .join('\n');
}

// Figures repeated across documents (reach, prices) live once in the repository's facts.yml.
// Data files reference them as {{key}}; buildGenerator substitutes them before validation.
export const FACTS_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../facts.yml');
const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

export function loadFacts(factsPath = FACTS_PATH) {
  const facts = parse(fs.readFileSync(factsPath, 'utf8')) ?? {};
  if (typeof facts !== 'object' || Array.isArray(facts)) throw new Error(`${factsPath} must be a mapping of key: value`);
  for (const [key, value] of Object.entries(facts)) {
    if (!/^\w+$/.test(key)) throw new Error(`${factsPath}: key "${key}" may use only letters, digits and _`);
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new Error(`${factsPath}: ${key} must be text or a number`);
    }
  }
  return facts;
}

// Replaces {{key}} with the fact's value in every string of `data`. Unknown keys are left for
// the generator's own variables; any still present in the rendered HTML fail the build.
export function applyFacts(data, facts) {
  if (typeof data === 'string') {
    return data.replace(PLACEHOLDER, (match, key) => (Object.hasOwn(facts, key) ? String(facts[key]) : match));
  }
  if (Array.isArray(data)) return data.map((item) => applyFacts(item, facts));
  if (data && typeof data === 'object') {
    return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, applyFacts(value, facts)]));
  }
  return data;
}

/**
 * Render, validate overflow and write the PDFs declared by a generator config.
 *
 * Returns [{ name, title, year, pdfPath, htmlPath, publish }].
 */
export async function buildGenerator(
  config,
  { dataPath = null, outDir = null, html = false, browser = null } = {},
) {
  if (typeof config.validate !== 'function') throw new Error('Generator config must expose validate(data).');
  if (typeof config.documents !== 'function') throw new Error('Generator config must expose documents(data).');

  const dataAbs = resolveDataPath(config, dataPath);
  if (!fs.existsSync(dataAbs)) throw new Error(`Data file not found: ${dataAbs}`);

  const data = applyFacts(parse(fs.readFileSync(dataAbs, 'utf8')), loadFacts());
  const errors = config.validate(data);
  if (errors.length) {
    throw new Error(`Invalid data (${path.relative(config.root, dataAbs) || dataAbs}):\n  - ${errors.join('\n  - ')}`);
  }

  const fonts = buildFontCss(config);
  const css = fs.readFileSync(path.join(config.root, config.css), 'utf8');
  const documents = await config.documents(data);
  if (!Array.isArray(documents) || !documents.length) {
    throw new Error('Generator produced no documents for this data file.');
  }
  for (const doc of documents) {
    const unknown = [...new Set([...String(doc?.html ?? '').matchAll(PLACEHOLDER)].map((m) => m[1]))];
    if (unknown.length) {
      throw new Error(
        `Unknown placeholder${unknown.length > 1 ? 's' : ''} in ${path.relative(config.root, dataAbs)}: ${unknown.map((k) => `{{${k}}}`).join(', ')}. Add ${unknown.length > 1 ? 'them' : 'it'} to ${path.relative(process.cwd(), FACTS_PATH)} or fix the spelling.`,
      );
    }
  }

  const resolvedOutDir = outDir
    ? path.resolve(process.cwd(), outDir)
    : path.join(config.root, 'dist');
  fs.mkdirSync(resolvedOutDir, { recursive: true });

  const ownsBrowser = !browser;
  const activeBrowser =
    browser ||
    (await chromium.launch({
      executablePath: process.env.CHROMIUM_EXECUTABLE || undefined,
    }));

  try {
    const page = await activeBrowser.newPage();
    const results = [];
    try {
      for (const doc of documents) {
        if (!doc?.name) throw new Error('Every document needs an output name.');
        if (typeof doc.html !== 'string') throw new Error(`Document ${doc.name} has no HTML string.`);

        const htmlText = injectAssets(doc.html, fonts, css);
        await page.setContent(htmlText, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);

        const overflow = await findOverflow(page, config);
        if (overflow.length) {
          throw new Error(
            `Content overflows its page:\n${formatOverflow(overflow)}\nTrim the section or split it; the generator will not clip silently.`,
          );
        }

        const pdfAbs = path.join(resolvedOutDir, `${doc.name}.pdf`);
        const htmlAbs = html ? path.join(resolvedOutDir, `${doc.name}.html`) : null;
        if (htmlAbs) fs.writeFileSync(htmlAbs, htmlText);

        const pdf = await page.pdf({
          printBackground: true,
          preferCSSPageSize: true,
        });
        fs.writeFileSync(pdfAbs, pdf);
        console.log(`Wrote ${path.relative(process.cwd(), pdfAbs)} (${(pdf.length / 1024).toFixed(1)} KB)`);
        results.push({
          name: doc.name,
          title: doc.title ?? null,
          year: doc.year ?? null,
          pdfPath: pdfAbs,
          htmlPath: htmlAbs,
          publish: doc.publish !== false,
        });
      }
    } finally {
      await page.close();
    }
    return results;
  } finally {
    if (ownsBrowser) await activeBrowser.close();
  }
}

function parseArgs(argv) {
  const args = { data: null, outDir: null, html: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--out-dir' || arg === '-o') args.outDir = argv[++i];
    else if (arg === '--html') args.html = true;
    else if (arg === '--help' || arg === '-h') args.help = true;
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else if (!args.data) args.data = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  if (args.outDir === undefined) throw new Error('--out-dir needs a directory');
  return args;
}

function usage() {
  return `Usage: node src/generate.mjs [data.yml] [--out-dir dir] [--html]

  data.yml        YAML data file (default: generator default data file)
  --out-dir, -o   Output directory (default: package dist/)
  --html          Also write rendered HTML beside each PDF`;
}

export async function runCli(config) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.help) {
      console.log(usage());
      return;
    }
    await buildGenerator(config, {
      dataPath: args.data,
      outDir: args.outDir,
      html: args.html,
    });
  } catch (err) {
    console.error(err.message || err);
    if (/Executable doesn't exist|browserType.launch/.test(String(err.message || err))) {
      console.error(
        '\nHint: run `pnpm --filter @npts/pdf-kit exec playwright install chromium`, or set PLAYWRIGHT_BROWSERS_PATH / CHROMIUM_EXECUTABLE to an installed Chromium.',
      );
    }
    process.exitCode = 1;
  }
}
