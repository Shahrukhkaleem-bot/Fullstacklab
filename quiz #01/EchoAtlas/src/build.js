import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { compose } from './edition.js';
import { transcript } from './transcript.js';
import { render } from './page.js';

const input = process.argv[2] || new URL('../fixtures/gallery.json', import.meta.url);
const archive = JSON.parse(await readFile(input, 'utf8'));
const tracks = compose(archive);
const sheet = transcript(tracks);
await mkdir('dist', {recursive: true});
await Promise.all([
  writeFile('dist/index.html', render(archive, tracks, sheet)),
  writeFile('dist/reading.txt', sheet),
  copyFile(new URL('../vendor/grid.css', import.meta.url), 'dist/grid.css'),
  copyFile(new URL('./page.css', import.meta.url), 'dist/page.css')
]);
console.log('Open dist/index.html in your browser.');
