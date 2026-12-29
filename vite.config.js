import { eventHtml } from './scripts/event-html.mjs';
import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';

export default defineConfig({
  plugins: [
    eventHtml(),
    {
      name: 'copy-drinks',
      apply: 'build',
      writeBundle({ dir }, bundle) {
        const source = 'exhibitors/drinks.html';
        if (!dir || bundle[source]?.type !== 'asset') {
          this.error('Missing output directory or generated exhibitors/drinks.html');
        }
        fs.copyFileSync(resolve(dir, source), resolve(dir, 'drinks.html'));
      }
    }
  ],
  root: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        about: resolve(import.meta.dirname, 'about/index.html'),
        outline: resolve(import.meta.dirname, 'about/outline.html'),
        guide: resolve(import.meta.dirname, 'guide/index.html'),
        faq: resolve(import.meta.dirname, 'guide/faq.html'),
        ticket: resolve(import.meta.dirname, 'ticket/index.html'),
        access: resolve(import.meta.dirname, 'access/index.html'),
        parking: resolve(import.meta.dirname, 'access/parking.html'),
        timetable: resolve(import.meta.dirname, 'timetable/index.html'),
        exhibitors: resolve(import.meta.dirname, 'exhibitors.html'),
        beers: resolve(import.meta.dirname, 'beers.html'),
        foods: resolve(import.meta.dirname, 'foods.html'),
        'exhibitors/beers': resolve(import.meta.dirname, 'exhibitors/beers.html'),
        'exhibitors/foods': resolve(import.meta.dirname, 'exhibitors/foods.html'),
        'exhibitors/drinks': resolve(import.meta.dirname, 'exhibitors/drinks.html'),
        'exhibitors/breweries': resolve(import.meta.dirname, 'exhibitors/breweries.html'),
        shops: resolve(import.meta.dirname, 'shops.html'),
        news: resolve(import.meta.dirname, 'news/index.html'),
        newsDetail: resolve(import.meta.dirname, 'news/detail.html'),
        contact: resolve(import.meta.dirname, 'contact/index.html'),
      }
    }
  },
  server: {
    port: 3000,
    open: true
  }
});
