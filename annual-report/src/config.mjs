import { defineGenerator } from '@npts/pdf-kit';
import { renderReport, validateReport } from './template.mjs';

export default defineGenerator(import.meta.url, {
  fonts: [
    ['IBM Plex Sans', 400, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2'],
    ['IBM Plex Sans', 500, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2'],
    ['IBM Plex Sans', 600, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2'],
    ['IBM Plex Mono', 400, '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2'],
    ['IBM Plex Mono', 500, '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2'],
    ['IBM Plex Mono', 600, '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2'],
  ],
  css: 'src/report.css',
  validate: validateReport,
  documents(data) {
    const year = data.report.year;
    const draft = Boolean(data.report.draft);
    return [
      {
        name: `npts-annual-report-${year}${draft ? '-sample' : ''}`,
        title: data.report.title,
        year,
        html: renderReport(data),
        publish: !draft,
      },
    ];
  },
  bodySelector: '.page-body',
  chapterSelector: '.page-head > span:last-child',
  defaultData({ files }) {
    const current = `${new Date().getFullYear()}.yml`;
    return files.includes(current) ? `data/${current}` : null;
  },
});
