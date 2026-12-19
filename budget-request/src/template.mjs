const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);

const fmtMoney = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

function budgetTotal(data) {
  const rows = data.brief?.sections?.flatMap((section) => section.budget?.rows || []) || [];
  return rows.reduce((total, row) => total + (Number(row.amount) || 0), 0);
}

function inline(value, vars = {}) {
  let html = esc(value);
  html = html.replace(/\{\{(\w+)\}\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? esc(vars[key]) : match,
  );
  return html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function renderBudget(budget, vars) {
  if (!budget?.rows?.length) return '';
  const total = vars.budget_total;
  const rows = budget.rows
    .map(
      (row) => `<tr>
        <td>${inline(row.label, vars)}</td>
        <td class="amount">${esc(fmtMoney(row.amount))}</td>
      </tr>`,
    )
    .join('\n');
  return `<table class="budget">
    <thead>
      <tr><th>Budget item</th><th class="amount">Amount</th></tr>
    </thead>
    <tbody>
${rows}
    </tbody>
    <tfoot>
      <tr><td>${inline(budget.total_label || 'Total', vars)}</td><td class="amount">${esc(total)}</td></tr>
    </tfoot>
  </table>${budget.note ? `\n  <p class="budget-note">${inline(budget.note, vars)}</p>` : ''}`;
}

function renderSection(section, vars) {
  const paragraphs = (section.paragraphs || [])
    .map((text) => `<p>${inline(text, vars)}</p>`)
    .join('\n');
  const bullets = section.bullets?.length
    ? `<ul class="bullets">
${section.bullets.map((text) => `<li>${inline(text, vars)}</li>`).join('\n')}
      </ul>`
    : '';
  const budget = section.budget ? renderBudget(section.budget, vars) : '';
  return `<section class="brief-section">
    <h2>${inline(section.heading, vars)}</h2>
    ${paragraphs}
    ${bullets}
    ${budget}
  </section>`;
}

function chrome(doc, pages) {
  const pageHtml = pages
    .map(
      (body, index) => `<section class="page" data-page="${index + 1}">
  <header class="doc-header">${esc(doc.header)}</header>
  <div class="doc-body">
${body}
  </div>
  <footer class="page-foot">
    <span>${esc(doc.footer)}</span>
    <span>${index + 1}</span>
  </footer>
</section>`,
    )
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(doc.title)}</title>
<style>/*__FONTS__*/</style>
<style>/*__CSS__*/</style>
</head>
<body class="brief">
${pageHtml}
</body>
</html>`;
}

export function renderBrief(data) {
  const replaced = structuredClone(data);
  const total = fmtMoney(budgetTotal(data));
  const vars = { budget_year: replaced.brief.year, budget_total: total };
  const sections = replaced.brief.sections || [];
  const pageNumbers = [...new Set(sections.map((section) => section.page ?? 1))].sort(
    (a, b) => a - b,
  );
  const pages = pageNumbers.map((pageNumber, index) => {
    const pageSections = sections
      .filter((section) => (section.page ?? 1) === pageNumber)
      .map((section) => renderSection(section, vars))
      .join('\n');
    const title = index === 0 ? `    <h1>${inline(replaced.brief.title, vars)}</h1>\n` : '';
    return `${title}${pageSections}`;
  });
  return chrome(replaced.brief, pages);
}

export function validateData(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['data file must be a mapping'];
  const brief = data.brief || {};

  if (!Number.isInteger(brief.year)) errors.push('brief.year must be an integer year');
  if (!brief.header) errors.push('brief.header is required');
  if (!brief.title) errors.push('brief.title is required');
  if (!brief.footer) errors.push('brief.footer is required');
  if (!Array.isArray(brief.sections) || !brief.sections.length) {
    errors.push('brief.sections must be a non-empty list');
  }
  const pageNumbers = new Set();
  (brief.sections || []).forEach((section, i) => {
    if (!section.heading) errors.push(`brief.sections[${i}].heading is required`);
    const page = section.page ?? 1;
    if (!Number.isInteger(page) || page < 1) {
      errors.push(`brief.sections[${i}].page must be a positive integer`);
    } else {
      pageNumbers.add(page);
    }
    const content = [section.paragraphs, section.bullets].filter((v) => Array.isArray(v) && v.length);
    if (!content.length && !section.budget) {
      errors.push(`brief.sections[${i}] needs paragraphs, bullets, or a budget table`);
    }
    const rows = section.budget?.rows;
    if (section.budget && (!Array.isArray(rows) || !rows.length)) {
      errors.push(`brief.sections[${i}].budget.rows must be a non-empty list`);
    }
    (rows || []).forEach((row, j) => {
      if (!row.label) errors.push(`brief.sections[${i}].budget.rows[${j}].label is required`);
      if (typeof row.amount !== 'number' || !Number.isFinite(row.amount)) {
        errors.push(`brief.sections[${i}].budget.rows[${j}].amount must be a number`);
      }
    });
  });
  if (pageNumbers.size) {
    const maxPage = Math.max(...pageNumbers);
    for (let page = 1; page <= maxPage; page++) {
      if (!pageNumbers.has(page)) {
        errors.push(`brief.sections must include page ${page} when page ${maxPage} is used`);
      }
    }
  }

  return errors;
}
