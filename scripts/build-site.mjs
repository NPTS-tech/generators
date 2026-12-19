#!/usr/bin/env node
/**
 * Build every publishable PDF into site/ and write site/manifest.json.
 *
 * Each published document lands at site/<generator-id>/<data-file-stem>.pdf,
 * so data/2027.yml in annual-report/ is served as annual-report/2027.pdf.
 *
 * Usage:
 *   node scripts/build-site.mjs [--out-dir site]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildGenerator } from '@npts/pdf-kit';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RESERVED_DIRS = new Set(['node_modules', 'packages', 'scripts', 'site']);
const MANIFEST_VERSION = 1;

function parseArgs(argv) {
  const args = { outDir: path.join(ROOT, 'site'), help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--out-dir') {
      const value = argv[++i];
      if (!value) throw new Error('--out-dir needs a directory.');
      args.outDir = path.resolve(process.cwd(), value);
    } else if (arg === '--help' || arg === '-h') args.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return args;
}

function discoverGenerators() {
  const generators = [];
  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || RESERVED_DIRS.has(entry.name)) continue;
    const dir = path.join(ROOT, entry.name);
    const configPath = path.join(dir, 'src', 'config.mjs');
    if (!fs.existsSync(path.join(dir, 'package.json')) || !fs.existsSync(configPath)) continue;
    generators.push({ id: entry.name, dir, configPath });
  }
  return generators.sort((a, b) => a.id.localeCompare(b.id));
}

function publishableDataFiles(dir) {
  const dataDir = path.join(dir, 'data');
  if (!fs.existsSync(dataDir)) return [];
  return fs
    .readdirSync(dataDir)
    .filter((name) => /\.ya?ml$/.test(name) && !/\.example\.ya?ml$/.test(name))
    .sort();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node scripts/build-site.mjs [--out-dir site]');
    return;
  }

  fs.rmSync(args.outDir, { recursive: true, force: true });
  fs.mkdirSync(args.outDir, { recursive: true });

  const documents = [];
  for (const generator of discoverGenerators()) {
    const { default: config } = await import(pathToFileURL(generator.configPath).href);
    for (const dataFile of publishableDataFiles(generator.dir)) {
      const dataRel = `${generator.id}/data/${dataFile}`;
      const results = await buildGenerator(config, {
        dataPath: path.join(generator.dir, 'data', dataFile),
        outDir: path.join(generator.dir, 'dist'),
      });
      const published = results.filter((result) => result.publish);
      if (published.length > 1) {
        throw new Error(
          `${dataRel} produced ${published.length} published documents; the site maps one data file to one PDF.`,
        );
      }
      if (!published.length) {
        console.log(`Skipping ${dataRel}: no published output`);
        continue;
      }

      const [result] = published;
      if (!result.title) throw new Error(`${dataRel}: published documents need a title.`);
      const sitePath = `${generator.id}/${dataFile.replace(/\.ya?ml$/, '')}.pdf`;
      const target = path.join(args.outDir, sitePath);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(result.pdfPath, target);
      documents.push({
        generator: generator.id,
        path: sitePath,
        title: result.title,
        year: result.year ?? null,
        bytes: fs.statSync(target).size,
      });
    }
  }

  const manifest = {
    version: MANIFEST_VERSION,
    generatedAt: new Date().toISOString(),
    commit: process.env.GITHUB_SHA || null,
    documents,
  };
  const manifestPath = path.join(args.outDir, 'manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `Wrote ${path.relative(process.cwd(), manifestPath)} (${documents.length} PDF${documents.length === 1 ? '' : 's'})`,
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exitCode = 1;
});
