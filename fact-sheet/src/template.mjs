const MAX_PAGES = 2;
const HEADER = 'NON-PROFIT TECHNICAL SUPPORT · FACT SHEET';
const FOOTER = 'NPTS · npts.tech · info@npts.tech';
const BLOCK_TYPES = ['p', 'bullets', 'steps', 'table', 'quote'];

const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// Inline markup: **bold** and [text](https://url or mailto:address).
function inline(value) {
  return esc(value)
    .replace(/\[([^\]]+)\]\(((?:https:\/\/|mailto:)[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

const list = (tag, cls, items) =>
  `<${tag} class="${cls}">\n${items.map((item) => `<li>${inline(item)}</li>`).join('\n')}\n</${tag}>`;

function renderTable(table) {
  const head = table.columns.map((col) => `<th>${inline(col)}</th>`).join('');
  const rows = table.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`)
    .join('\n');
  const widths = table.widths
    ? `<colgroup>${table.widths.map((w) => `<col style="width:${Number(w)}%">`).join('')}</colgroup>`
    : '';
  return `<table class="grid">${widths}<thead><tr>${head}</tr></thead><tbody>\n${rows}\n</tbody></table>`;
}

function renderBlock(block) {
  if (block.p !== undefined) return `<p>${inline(block.p)}</p>`;
  if (block.bullets) return list('ul', 'bullets', block.bullets);
  if (block.steps) return list('ol', 'steps', block.steps);
  if (block.table) return renderTable(block.table);
  if (block.quote) {
    return `<blockquote class="quote"><p>${inline(block.quote.text)}</p><footer>${inline(block.quote.by)}</footer></blockquote>`;
  }
  return '';
}

function renderSection(section) {
  return `<section class="sheet-section">
  <h2>${inline(section.heading)}</h2>
  ${section.blocks.map(renderBlock).join('\n  ')}
</section>`;
}

export function renderSheet(data) {
  const { sheet } = data;
  const pageCount = Math.max(...sheet.sections.map((section) => section.page ?? 1));
  const pages = Array.from({ length: pageCount }, (_, index) => {
    const number = index + 1;
    const lead =
      number === 1
        ? `<h1>${inline(sheet.title)}</h1>\n${list('ul', 'summary', sheet.summary)}\n`
        : '';
    const body = sheet.sections
      .filter((section) => (section.page ?? 1) === number)
      .map(renderSection)
      .join('\n');
    return `<section class="page" data-page="${number}">
  <header class="doc-header">${esc(HEADER)}</header>
  <div class="doc-body">
${lead}${body}
  </div>
  <footer class="page-foot"><span>${esc(FOOTER)}</span><span>${number} / ${pageCount}</span></footer>
</section>`;
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(sheet.title)} · NPTS</title>
<style>/*__FONTS__*/</style>
<style>/*__CSS__*/</style>
</head>
<body>
${pages.join('\n')}
</body>
</html>`;
}

const isTextList = (value) =>
  Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim());

function validateBlock(block, where, errors) {
  if (!block || typeof block !== 'object') {
    errors.push(`${where} must be a mapping`);
    return;
  }
  const types = BLOCK_TYPES.filter((type) => block[type] !== undefined);
  if (types.length !== 1) {
    errors.push(`${where} needs exactly one of: ${BLOCK_TYPES.join(', ')}`);
    return;
  }
  const [type] = types;
  if (type === 'p' && !(typeof block.p === 'string' && block.p.trim())) errors.push(`${where}.p must be text`);
  if ((type === 'bullets' || type === 'steps') && !isTextList(block[type])) {
    errors.push(`${where}.${type} must be a non-empty list of text`);
  }
  if (type === 'quote' && !(block.quote?.text && block.quote?.by)) errors.push(`${where}.quote needs text and by`);
  if (type === 'table') {
    const { columns, rows, widths } = block.table || {};
    if (!isTextList(columns)) {
      errors.push(`${where}.table.columns must be a non-empty list of text`);
      return;
    }
    if (!Array.isArray(rows) || !rows.length) errors.push(`${where}.table.rows must be a non-empty list`);
    (rows || []).forEach((row, i) => {
      if (!Array.isArray(row) || row.length !== columns.length || !row.every((cell) => typeof cell === 'string')) {
        errors.push(`${where}.table.rows[${i}] must list ${columns.length} text cells`);
      }
    });
    if (widths !== undefined) {
      const valid = Array.isArray(widths) && widths.length === columns.length && widths.every((w) => Number(w) > 0);
      if (!valid) errors.push(`${where}.table.widths must give one positive percentage per column`);
    }
  }
}

export function validateSheet(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['data file must be a mapping'];
  const sheet = data.sheet || {};
  if (!sheet.title) errors.push('sheet.title is required');
  if (!isTextList(sheet.summary)) errors.push('sheet.summary must be a non-empty list of text');
  if (!Array.isArray(sheet.sections) || !sheet.sections.length) {
    errors.push('sheet.sections must be a non-empty list');
    return errors;
  }

  const pages = new Set();
  sheet.sections.forEach((section, i) => {
    const where = `sheet.sections[${i}]`;
    if (!section.heading) errors.push(`${where}.heading is required`);
    const page = section.page ?? 1;
    if (!Number.isInteger(page) || page < 1 || page > MAX_PAGES) {
      errors.push(`${where}.page must be an integer from 1 to ${MAX_PAGES}`);
    } else {
      pages.add(page);
    }
    if (!Array.isArray(section.blocks) || !section.blocks.length) {
      errors.push(`${where}.blocks must be a non-empty list`);
      return;
    }
    section.blocks.forEach((block, j) => validateBlock(block, `${where}.blocks[${j}]`, errors));
  });
  for (let page = 1; page <= Math.max(0, ...pages); page++) {
    if (!pages.has(page)) errors.push(`sheet.sections must include page ${page}`);
  }
  return errors;
}
