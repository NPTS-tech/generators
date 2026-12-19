import { defineGenerator } from '@npts/pdf-kit';
import { renderBrief, validateData } from './template.mjs';

export default defineGenerator(import.meta.url, {
  fonts: [
    ['IBM Plex Sans', 400, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2'],
    ['IBM Plex Sans', 600, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2'],
  ],
  css: 'src/document.css',
  validate: validateData,
  documents(data) {
    return [
      {
        name: `npts-budget-request-${data.brief.year}`,
        title: `NPTS Budget Request ${data.brief.year}`,
        year: data.brief.year,
        html: renderBrief(data),
        publish: true,
      },
    ];
  },
  bodySelector: '.doc-body',
  defaultData({ files }) {
    return files.length === 1 ? `data/${files[0]}` : null;
  },
});
