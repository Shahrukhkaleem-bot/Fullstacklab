import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { compose } from '../src/edition.js';
import { transcript } from '../src/transcript.js';

const show = (key, changes = {}) => ({ key, rev: 1, published: 1, action: 'SHOW',
  track: 'Voice', start: 0, end: 8, priority: 0, text: key, ...changes });
const archive = (records, changes = {}) => ({ edition: 5, from: 0, to: 8,
  tracks: ['Voice', 'Sound'], records, ...changes });
const span = (start, end, key = null, text = key) => ({ start, end, key, text });

test('greatest eligible revision wins even when a lower revision arrives later', () => {
  const rows = [show('A', { rev: 4, published: 2, text: 'approved' }),
    show('A', { rev: 2, published: 5, text: 'late old copy' }),
    show('A', { rev: 5, published: 6, text: 'future' })];
  assert.deepEqual(compose(archive(rows))[0].spans, [span(0, 8, 'A', 'approved')]);
});

test('a revision replaces the global key including its track and interval', () => {
  const rows = [show('A'), show('A', { rev: 2, track: 'Sound', start: 2, end: 4 })];
  assert.deepEqual(compose(archive(rows)), [
    { name: 'Voice', spans: [span(0, 8)] },
    { name: 'Sound', spans: [span(0, 2), span(2, 4, 'A'), span(4, 8)] }
  ]);
});

test('DROP removes a key, a later SHOW restores it, and earlier editions stay intact', () => {
  const rows = [show('A'), { key: 'A', rev: 2, published: 3, action: 'DROP' },
    show('A', { rev: 3, published: 6, text: 'restored' })];
  assert.deepEqual(compose(archive(rows, { edition: 2 }))[0].spans, [span(0, 8, 'A')]);
  assert.deepEqual(compose(archive(rows))[0].spans, [span(0, 8)]);
  assert.deepEqual(compose(archive(rows, { edition: 6 }))[0].spans, [span(0, 8, 'A', 'restored')]);
});

test('half-open intervals exclude ending cues and clip outside boundaries', () => {
  const rows = [show('A', { start: 0, end: 3, priority: 9 }),
    show('B', { start: 3, end: 5 }), show('C', { start: 5, end: 20 }),
    show('D', { start: 0, end: 2, priority: 20 }), show('E', { start: 7, end: 9, priority: 20 })];
  assert.deepEqual(compose(archive(rows, { from: 2, to: 7 }))[0].spans,
    [span(2, 3, 'A'), span(3, 5, 'B'), span(5, 7, 'C')]);
});

test('ties use publication rather than revision, then raw ASCII key order', () => {
  const rows = [show('A', { rev: 20, published: 1 }),
    show('B', { published: 4 }), show('Z', { published: 4 }),
    show('A2', { published: 4, start: 3 }), show('A10', { published: 4, start: 3 }),
    show('9', { published: 4, start: 6 })];
  assert.deepEqual(compose(archive(rows))[0].spans,
    [span(0, 3, 'B'), span(3, 6, 'A10'), span(6, 8, '9')]);
});

test('priority beats publication and hidden cue boundaries do not split the winner', () => {
  const rows = [show('A', { priority: 1 }), show('B', { published: 5, start: 2, end: 4 })];
  assert.deepEqual(compose(archive(rows))[0].spans, [span(0, 8, 'A')]);
});

test('distinct keys retain their boundary while the guide merges equal readings', () => {
  const rows = [show('A', { end: 4, text: 'Bell' }), show('B', { start: 4, text: 'Bell' })];
  const tracks = compose(archive(rows));
  assert.deepEqual(tracks[0].spans, [span(0, 4, 'A', 'Bell'), span(4, 8, 'B', 'Bell')]);
  assert.equal(transcript(tracks), '[0,8) Voice=Bell\n');
});

test('joint guide omits gaps, keeps declared order, and covers leading/trailing silence', () => {
  const rows = [show('A', { start: 1, end: 5, text: 'Bell' }),
    show('B', { track: 'Sound', start: 3, end: 6, text: '<wind> & rain' })];
  assert.equal(transcript(compose(archive(rows, { tracks: ['Sound', 'Voice', 'Empty'] }))),
    '[0,1) SILENCE\n[1,3) Voice=Bell\n[3,5) Sound=<wind> & rain | Voice=Bell\n' +
    '[5,6) Sound=<wind> & rain\n[6,8) SILENCE\n');
});

test('the same words on a different track are a different guide reading', () => {
  assert.equal(transcript(compose(archive([
    show('A', { end: 4, text: 'Bell' }),
    show('B', { track: 'Sound', start: 4, text: 'Bell' })
  ]))), '[0,4) Voice=Bell\n[4,8) Sound=Bell\n');
});

test('a completely silent edition has one line and a final newline', () => {
  assert.equal(transcript(compose(archive([], { from: 10, to: 16 }))), '[10,16) SILENCE\n');
});

test('composition and transcription preserve deeply frozen caller inputs', () => {
  const input = archive([show('B'), show('A', { start: 3 })]);
  const original = structuredClone(input);
  const freeze = value => { Object.freeze(value); Object.values(value).forEach(child => {
    if (child && typeof child === 'object') freeze(child);
  }); return value; };
  const tracks = compose(freeze(input));
  const before = structuredClone(tracks);
  transcript(freeze(tracks));
  assert.deepEqual(input, original);
  assert.deepEqual(tracks, before);
});

test('a billion-tick sparse archive finishes with bounded memory in a separate process', t => {
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/sparse.json', import.meta.url), 'utf8'));
  assert.equal(fixture.to - fixture.from, 1_000_000_000);
  assert.ok(fixture.records.length <= 100);
  const code = `import { compose } from ${JSON.stringify(new URL('../src/edition.js', import.meta.url).href)};
    import { transcript } from ${JSON.stringify(new URL('../src/transcript.js', import.meta.url).href)};
    const start = performance.now();
    const tracks = compose(${JSON.stringify(fixture)});
    console.log(JSON.stringify({ tracks, sheet: transcript(tracks), ms: performance.now() - start }));`;
  const result = spawnSync(process.execPath, ['--max-old-space-size=64', '--input-type=module', '-e', code],
    { encoding: 'utf8', timeout: 5000 });
  assert.equal(result.error, undefined, String(result.error));
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.deepEqual(output.tracks, [
    { name: 'Voice', spans: [span(0, 10), span(10, 20, 'A', 'Bell'), span(20, 999999990),
      span(999999990, 1000000000, 'C', 'Closing')] },
    { name: 'Sound', spans: [span(0, 500000000), span(500000000, 500000002, 'B', 'Wind'),
      span(500000002, 1000000000)] },
    { name: 'Empty', spans: [span(0, 1000000000)] }
  ]);
  assert.equal(output.sheet, '[0,10) SILENCE\n[10,20) Voice=Bell\n[20,500000000) SILENCE\n' +
    '[500000000,500000002) Sound=Wind\n[500000002,999999990) SILENCE\n' +
    '[999999990,1000000000) Voice=Closing\n');
  t.diagnostic(`Sparse window: ${fixture.to} ticks, ${fixture.records.length} records, ${output.ms.toFixed(3)} ms; 64 MiB heap cap.`);
});
