import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { render } from '../src/page.js';

const archive = { edition: 3, from: 10, to: 16 };
const literal = '  <Bell> & "whistle"  ';
const tracks = [{ name: 'Voice & witness', spans: [
  { start: 10, end: 11, key: null, text: null },
  { start: 11, end: 14, key: 'A', text: literal },
  { start: 14, end: 16, key: 'B', text: literal }
] }];
const sheet = '[10,11) SILENCE\n[11,16) Voice & witness=' + literal + '\n';

function sheetFromHtml(html) {
  const encoded = html.match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/)?.[1];
  assert.notEqual(encoded, undefined, 'The page must contain its reading sheet');
  const entities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
  return encoded.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => entities[entity]);
}

test('gallery exposes half-open ranges, distinct keys, exact literal captions and gaps', () => {
  const html = render(archive, tracks, sheet);
  assert.match(html, /Edition 3/);
  assert.match(html, /\[10, 16\)/);
  assert.match(html, /Voice &amp; witness/);
  for (const range of ['[10, 11)', '[11, 14)', '[14, 16)']) {
    assert.ok(html.includes(range), `Missing half-open range ${range}`);
  }
  assert.match(html, />A<\/strong>/);
  assert.match(html, />B<\/strong>/);
  assert.match(html, />Gap<\/strong>/);
  assert.ok(html.includes('  &lt;Bell&gt; &amp; &quot;whistle&quot;  '));
  assert.ok(!html.includes('<Bell>'));
  assert.equal(sheetFromHtml(html), sheet);
});

test('offline page has ordered responsive columns and focusable fragment targets', () => {
  const html = render(archive, [...tracks, { name: 'Second', spans: tracks[0].spans }], sheet);
  assert.match(html, /class="[^"]*col-12 col-md-6 col-xl-4/);
  assert.ok(html.indexOf('Voice &amp; witness</h3>') < html.indexOf('Second</h3>'));
  for (const id of ['edition', 'sheet']) {
    assert.ok(html.includes(`href="#${id}"`));
    assert.match(html, new RegExp(`<section[^>]*id="${id}"[^>]*tabindex="-1"`));
  }
  assert.doesNotMatch(html, /<script\b|\s(?:src|href)="(?:https?:)?\/\//i);
  assert.match(html, /href="grid.css"/);
  assert.match(html, /href="page.css"/);
});

test('CSS preserves caption spacing, wraps unbroken words, shows focus and supports print', async () => {
  const css = await readFile(new URL('../src/page.css', import.meta.url), 'utf8');
  assert.match(css, /white-space:\s*pre-wrap/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media print/);
});

test('alternate-fixture build writes an exact matching sheet and local assets', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'echo-atlas-page-'));
  try {
    const fixture = { edition: 3, from: 10, to: 16, tracks: ['Voice & witness'], records: [
      { key: 'A', rev: 1, published: 2, action: 'SHOW', track: 'Voice & witness', start: 11, end: 14, priority: 0, text: literal },
      { key: 'B', rev: 1, published: 2, action: 'SHOW', track: 'Voice & witness', start: 14, end: 16, priority: 0, text: literal }
    ] };
    const fixturePath = join(temporary, 'literal.json');
    await writeFile(fixturePath, JSON.stringify(fixture));
    execFileSync(process.execPath, [fileURLToPath(new URL('../src/build.js', import.meta.url)), fixturePath], { cwd: temporary, stdio: 'pipe' });
    const html = await readFile(join(temporary, 'dist/index.html'), 'utf8');
    const exported = await readFile(join(temporary, 'dist/reading.txt'), 'utf8');
    assert.equal(exported, sheet);
    assert.equal(sheetFromHtml(html), exported);
    assert.ok(exported.endsWith('\n') && !exported.endsWith('\n\n'));
    assert.equal(await readFile(join(temporary, 'dist/grid.css'), 'utf8'), await readFile(new URL('../vendor/grid.css', import.meta.url), 'utf8'));
    assert.equal(await readFile(join(temporary, 'dist/page.css'), 'utf8'), await readFile(new URL('../src/page.css', import.meta.url), 'utf8'));
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});
