import { defineGenerator } from '@npts/pdf-kit';
import { renderSheet, slugify, validateSheet } from './template.mjs';

export default defineGenerator(import.meta.url, {
  fonts: [
    ['IBM Plex Sans', 400, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2'],
    ['IBM Plex Sans', 600, '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2'],
  ],
  css: 'src/document.css',
  validate: validateSheet,
  documents(data) {
    return [
      {
        name: `npts-${slugify(data.sheet.title)}`,
        title: data.sheet.title,
        html: renderSheet(data),
        publish: true,
      },
    ];
  },
  bodySelector: '.doc-body',
});
