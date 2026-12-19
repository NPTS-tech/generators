const esc = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);

const chunk = (items, size) => {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

const fmtNumber = (value) => {
  if (typeof value === 'number') return value.toLocaleString('en-US');
  return String(value ?? '');
};

const fmtMoney = (value, currency = 'USD') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const paragraphs = (items = [], className = '') =>
  items
    .map((text) => `<p${className ? ` class="${className}"` : ''}>${esc(text)}</p>`)
    .join('\n');

function wordmark(cls = '') {
  return `<span class="wordmark ${cls}">npts<span class="tld">.tech</span></span>`;
}

function statGrid(stats = [], cols = Math.min(stats.length, 4)) {
  if (!stats.length) return '';
  const gridCols = cols <= 2 ? 2 : cols === 3 ? 3 : 4;
  const cls = gridCols === 4 ? 'stat-grid' : `stat-grid cols-${gridCols}`;
  return `<div class="${cls}">
    ${stats
      .map(
        (s) => `<div class="stat">
          <div class="value">${esc(fmtNumber(s.value))}</div>
          <div class="label">${esc(s.label ?? '')}</div>
          ${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}
        </div>`,
      )
      .join('\n')}
  </div>`;
}

function renderApplications(apps = []) {
  if (!apps.length) return '';
  return `<div class="app-grid">
    ${apps
      .map((app) => {
        const status = app.status ?? 'production';
        const build = /build/i.test(status);
        return `<article class="app-card">
          <div class="top">
            <span class="slug">${esc(app.slug ?? './project')}</span>
            <span class="status${build ? ' build' : ''}">${esc(status)}${app.age ? ` · ${esc(app.age)}` : ''}</span>
          </div>
          <h3>${esc(app.title ?? '')}</h3>
          <p>${esc(app.summary ?? '')}</p>
          ${app.partner ? `<div class="partner">${esc(app.partner)}</div>` : ''}
        </article>`;
      })
      .join('\n')}
  </div>`;
}

function renderFinance(finance = {}) {
  const currency = finance.currency || 'USD';
  const revenue = Array.isArray(finance.revenue) ? finance.revenue : [];
  const expenses = Array.isArray(finance.expenses) ? finance.expenses : [];
  if (!revenue.length && !expenses.length) return '';

  const sum = (list) => list.reduce((total, row) => total + (Number(row.amount) || 0), 0);
  const revTotal = sum(revenue);
  const expTotal = sum(expenses);
  const net = revTotal - expTotal;
  const sign = (n) => (n < 0 ? '−' : '');

  const rows = (list, total, kind) => {
    const max = Math.max(...list.map((r) => Number(r.amount) || 0), 1);
    return list
      .map((row) => {
        const amount = Number(row.amount) || 0;
        const pct = total > 0 ? (amount / total) * 100 : 0;
        const width = max > 0 ? (amount / max) * 100 : 0;
        return `<div class="fin-row ${kind}">
          <div class="label">${esc(row.label ?? '')}</div>
          <div class="amount">${esc(fmtMoney(amount, currency))}</div>
          <div class="bar-track"><div class="bar-fill" style="width:${width.toFixed(1)}%"></div></div>
          <div class="pct">${pct.toFixed(0)}%</div>
        </div>`;
      })
      .join('\n');
  };

  return `<div class="fin-grid">
    <section class="fin-block">
      <h3>Revenue</h3>
      ${revenue.length ? rows(revenue, revTotal, 'revenue') : '<p class="small muted">No revenue recorded.</p>'}
      <div class="fin-total"><span>Total revenue</span><span class="amount">${esc(fmtMoney(revTotal, currency))}</span></div>
    </section>
    <section class="fin-block">
      <h3>Expenses</h3>
      ${expenses.length ? rows(expenses, expTotal, 'expense') : '<p class="small muted">No expenses recorded.</p>'}
      <div class="fin-total"><span>Total expenses</span><span class="amount">${esc(fmtMoney(expTotal, currency))}</span></div>
    </section>
  </div>
  <div class="fin-notes">
    <p class="label">${esc(finance.net_label || 'Change in net assets')}</p>
    <div class="fin-total"><span>${net < 0 ? 'Net loss' : 'Net'}</span><span class="amount">${esc(sign(net) + fmtMoney(Math.abs(net), currency))}</span></div>
    ${(finance.notes || []).map((n) => `<p>${esc(n)}</p>`).join('\n')}
  </div>`;
}

export function renderReport(data) {
  const report = data.report || {};
  const org = data.organization || {};
  const year = report.year;
  const draft = Boolean(report.draft);
  const pages = [];

  // 1. Cover
  pages.push({
    cls: 'cover',
    chapter: null,
    body: `
      <div class="cover-top">
        ${wordmark()}
        <span class="year">[ ANNUAL REPORT / ${esc(year)} ]</span>
      </div>
      <div class="cover-mid">
        <div class="cover-rule"></div>
        <div class="eyebrow">[ ${esc(report.title || `Annual Report ${year}`)} ]</div>
        <h1>${esc(report.headline || org.mission || '')}</h1>
        <p class="mission">${esc(report.subtitle || org.mission || '')}</p>
      </div>
      <div class="cover-bottom">
        <div class="meta">
          <span class="acc">${esc(org.name || 'NPTS')}</span><br>
          ${esc(org.tax_status || '')}${org.address ? ` · ${esc(org.address)}` : ''}<br>
          ${esc(org.website || 'npts.tech')}
        </div>
        ${draft ? '<div class="draft-stamp">Draft · placeholder figures</div>' : ''}
      </div>`,
  });

  // 2. Letter from the board
  if (data.letter) {
    const letter = data.letter;
    pages.push({
      cls: '',
      chapter: '[ From the board ]',
      body: `
        <div class="eyebrow">[ From the board ]</div>
        <h2>${esc(letter.heading || 'A note from the board')}</h2>
        ${letter.lede ? `<p class="lede">${esc(letter.lede)}</p>` : ''}
        <div class="letter-body">${paragraphs(letter.paragraphs || [])}</div>
        ${letter.signer ? `<div class="letter-sign"><div class="name">${esc(letter.signer)}</div>${letter.signer_role ? `<div class="role">${esc(letter.signer_role)}</div>` : ''}</div>` : ''}`,
    });
  }

  // 3. Impact
  if (data.impact) {
    const impact = data.impact;
    pages.push({
      cls: '',
      chapter: '[ Impact ]',
      body: `
        <div class="eyebrow">[ Impact / ${esc(year)} ]</div>
        <h2>${esc(impact.heading || 'The year in numbers')}</h2>
        ${impact.lede ? `<p class="lede">${esc(impact.lede)}</p>` : ''}
        ${statGrid(impact.stats || [], 4)}
        ${impact.paragraphs?.length ? paragraphs(impact.paragraphs) : ''}
        ${
          impact.highlights?.length
            ? `<ul class="highlight-list">${impact.highlights.map((h) => `<li>${esc(h)}</li>`).join('\n')}</ul>`
            : ''
        }`,
    });
  }

  // 4. Programs (paginated 4 per page)
  if (data.programs?.items?.length) {
    const programs = data.programs;
    const pagesOfPrograms = chunk(programs.items, 4);
    pagesOfPrograms.forEach((group, index) => {
      const first = index === 0;
      pages.push({
        cls: '',
        chapter: first ? '[ Programs ]' : '[ Programs / cont. ]',
        body: `
          ${first ? `<div class="eyebrow">[ Programs ]</div>
          <h2>${esc(programs.heading || 'What we do')}</h2>
          ${programs.lede ? `<p class="lede">${esc(programs.lede)}</p>` : ''}` : '<div class="eyebrow">[ Programs / cont. ]</div>'}
          <div class="program-list">
            ${group
              .map((program, i) => {
                const num = String(index * 4 + i + 1).padStart(2, '0');
                return `<article class="program">
                  <div class="num">${num}</div>
                  <div>
                    <h3>${esc(program.name ?? '')}</h3>
                    <p>${esc(program.summary ?? '')}</p>
                    ${program.meta ? `<div class="meta">${esc(program.meta)}</div>` : ''}
                  </div>
                </article>`;
              })
              .join('\n')}
          </div>`,
      });
    });
  }

  // 5. Partners & applications (paginated 6 per page)
  if (data.applications?.length) {
    const apps = data.applications;
    const pagesOfApps = chunk(apps, 6);
    pagesOfApps.forEach((group, index) => {
      const first = index === 0;
      pages.push({
        cls: '',
        chapter: first ? '[ Partners ]' : '[ Partners / cont. ]',
        body: `
          ${first ? `<div class="eyebrow">[ Partners ]</div>
          <h2>${esc(data.applications_heading || 'The software we keep alive.')}</h2>
          ${data.applications_summary ? `<p class="small mono muted" style="margin-bottom:16px">${esc(data.applications_summary)}</p>` : ''}
          ${data.applications_lede ? `<p class="lede">${esc(data.applications_lede)}</p>` : ''}` : '<div class="eyebrow">[ Partners / cont. ]</div>'}
          ${renderApplications(group)}`,
      });
    });
  }

  // 6. Students
  if (data.students) {
    const s = data.students;
    pages.push({
      cls: '',
      chapter: '[ Student pipeline ]',
      body: `
        <div class="eyebrow">[ Student pipeline ]</div>
        <h2>${esc(s.heading || 'Students do real work or none at all.')}</h2>
        ${s.lede ? `<p class="lede">${esc(s.lede)}</p>` : ''}
        ${statGrid(s.stats || [], Math.min((s.stats || []).length, 3))}
        <div class="two-col">
          <div>
            ${s.highlights?.length ? `<ul class="highlight-list">${s.highlights.map((h) => `<li>${esc(h)}</li>`).join('\n')}</ul>` : ''}
          </div>
          ${
            s.story
              ? `<div class="pullquote">
            <div class="tag">${esc(s.story.tag || 'Partner story')}</div>
            <h3>${esc(s.story.title || '')}</h3>
            <p>${esc(s.story.body || '')}</p>
          </div>`
              : ''
          }
        </div>`,
    });
  }

  // 7. Financials
  if (data.finance && (data.finance.revenue?.length || data.finance.expenses?.length)) {
    pages.push({
      cls: '',
      chapter: '[ Financials ]',
      body: `
        <div class="eyebrow">[ Financials ]</div>
        <h2>${esc(data.finance.heading || 'Every dollar accounted for.')}</h2>
        ${data.finance.lede ? `<p class="lede">${esc(data.finance.lede)}</p>` : ''}
        ${renderFinance(data.finance)}`,
    });
  }

  // 8. Looking ahead + thanks + governance
  const outlook = data.outlook?.items || [];
  const supporters = data.supporters || [];
  const board = data.board || [];
  if (outlook.length || supporters.length || board.length) {
    pages.push({
      cls: '',
      chapter: '[ Looking ahead ]',
      body: `
        ${
          outlook.length
            ? `<div class="eyebrow">[ Looking ahead ]</div>
        <h2>${esc(data.outlook.heading || 'What comes next')}</h2>
        ${data.outlook.lede ? `<p class="lede">${esc(data.outlook.lede)}</p>` : ''}
        <div class="outlook-list">
          ${outlook
            .map(
              (item, i) => `<div class="outlook-item">
                <div class="num">${String(i + 1).padStart(2, '0')}</div>
                <div><h3>${esc(item.title ?? '')}</h3><p>${esc(item.summary ?? '')}</p></div>
              </div>`,
            )
            .join('\n')}
        </div>`
            : ''
        }
        <div class="split-blocks">
          ${
            supporters.length
              ? `<div>
            <div class="block-label">Thank you</div>
            <p class="supporters">${supporters.map((s) => `<span>${esc(s)}</span>`).join(' · ')}</p>
            ${data.supporters_note ? `<p class="small muted">${esc(data.supporters_note)}</p>` : ''}
          </div>`
              : ''
          }
          ${
            board.length
              ? `<div>
            <div class="block-label">Board &amp; team</div>
            <ul class="board-list">
              ${board.map((b) => `<li><span>${esc(b.name ?? '')}</span><span class="role">${esc(b.role ?? '')}</span></li>`).join('\n')}
            </ul>
            ${data.board_note ? `<p class="small muted" style="margin-top:8px">${esc(data.board_note)}</p>` : ''}
          </div>`
              : ''
          }
        </div>`,
    });
  }

  // 9. Back cover
  pages.push({
    cls: 'backcover',
    chapter: null,
    body: `
      <div>
        <div class="big-mark">npts<span class="tld">.tech</span></div>
      </div>
      <div>
        <div class="eyebrow">[ ${esc(report.back_eyebrow || 'Keep the lights on')} ]</div>
        <h2>${esc(report.back_headline || report.headline || org.mission || '')}</h2>
        <p class="mission">${esc(org.mission || '')}</p>
      </div>
      <div class="contact">
        <div><span class="k">Contact</span><span class="acc">${esc(org.email || 'hello@npts.tech')}</span><br>${esc(org.address || 'Richardson, TX')}</div>
        <div><span class="k">Web</span><span class="acc">${esc(org.website || 'npts.tech')}</span><br>${esc(org.tax_status || '')}</div>
        <div><span class="k">Donate</span><span class="acc">${esc(org.donate_url || 'npts.tech/donate')}</span><br>${esc(report.year)} report</div>
      </div>`,
  });

  const total = pages.length;
  const sections = pages
    .map((p, index) => {
      const pageNo = index + 1;
      const chrome =
        p.chapter === null
          ? ''
          : `<div class="page-head">
              <span>npts.tech <span class="acc">/ annual report ${esc(year)}</span></span>
              <span>${esc(p.chapter)}</span>
            </div>`;
      const foot =
        p.chapter === null
          ? ''
          : `<div class="page-foot">
              <span>${esc(org.name || 'NPTS')} · ${esc(year)} annual report</span>
              ${draft ? '<span class="draft">Draft — placeholder figures</span>' : '<span></span>'}
              <span>${pageNo} / ${total}</span>
            </div>`;
      return `<section class="page${p.cls ? ` ${p.cls}` : ''}" data-page="${pageNo}">
        ${chrome}
        <div class="page-body">${p.body}</div>
        ${foot}
      </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(org.name || 'NPTS')} — ${esc(report.title || `Annual Report ${year}`)}</title>
<style>/*__FONTS__*/</style>
<style>/*__CSS__*/</style>
</head>
<body>
${sections}
</body>
</html>`;
}

export function validateReport(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return ['data file must be a mapping'];
  }
  const report = data.report || {};
  const org = data.organization || {};
  if (!Number.isInteger(report.year)) errors.push('report.year must be an integer year');
  if (!report.headline && !report.subtitle) errors.push('report.headline is required (cover headline)');
  if (!org.mission) errors.push('organization.mission is required');
  if (data.applications && !Array.isArray(data.applications)) errors.push('applications must be a list');
  if (data.finance) {
    for (const key of ['revenue', 'expenses']) {
      const rows = data.finance[key];
      if (rows && !Array.isArray(rows)) errors.push(`finance.${key} must be a list`);
      if (Array.isArray(rows)) {
        rows.forEach((row, i) => {
          if (typeof row.amount !== 'number') errors.push(`finance.${key}[${i}].amount must be a number`);
        });
      }
    }
  }
  return errors;
}
