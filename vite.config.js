import { eventHtml } from './scripts/event-html.mjs';
import { defineConfig } from 'vite';
import { resolve } from 'path';
import fs from 'fs';
import { createHash } from 'node:crypto';

// Reproduce the reviewed historical release only for the ended 2026 event.
function archive2026() {
  const root = import.meta.dirname;
  const read = file => fs.readFileSync(resolve(root, file));
  const { event } = JSON.parse(read('public/data/info.json'));
  if (event.year !== 2026 || event.status !== 'ended') return {};
  const bytes = read('data/timetable-2026.json');
  const digest = data => createHash('sha256').update(data).digest('hex');
  const hash = digest(bytes);
  if (hash !== 'd770d5999910d9bf880f6b72c4e42ae2ab7cab1de30ed227ebfcf90cfce34fea') throw Error('Unexpected 2026 timetable revision');
  const { year, sequence, days } = JSON.parse(bytes);
  const files = new Map([[hash + '.json', bytes]]);
  if (days.length !== event.days.length) throw Error('Calendar mismatch');
  days.forEach(({ date, open, cutoff, close, image }, i) => {
    const day = event.days[i];
    if (day.date !== date || day.open.slice(11, 16) !== open ||
        day.alcoholEnd.slice(11, 16) !== cutoff || day.close.slice(11, 16) !== close)
      throw Error('Calendar mismatch');
    const photo = read('public/assets/img/timetable/timetable-' + date.replaceAll('-', '') + '.webp');
    if (digest(photo) !== image.hash) throw Error('Image mismatch');
    files.set(date + '-' + image.hash.slice(0, 20) + '.webp', photo);
  });
  return {
    board: { year, sequence, hash, images: days.map(day => day.image.hash) },
    assets: {
      name: 'archive-2026',
      generateBundle() {
        for (const [name, source] of files)
          this.emitFile({ type: 'asset', fileName: 'boards/' + name, source });
      }
    }
  };
}
const archive = archive2026();

export default defineConfig({
  plugins: [
    eventHtml(archive.board),
    archive.assets,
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
