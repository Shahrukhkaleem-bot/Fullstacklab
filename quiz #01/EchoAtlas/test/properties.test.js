import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compose} from '../src/edition.js';
import {transcript} from '../src/transcript.js';
import {tickOracle} from './helpers/oracle.js';
import {generateArchive, shuffle} from './helpers/generate.js';

const BASE_SEED = 241828;
const CASE_COUNT = 250;
const handArchive = JSON.parse(await readFile(new URL('../fixtures/hand-trace.json', import.meta.url), 'utf8'));
const handExpectations = JSON.parse(await readFile(new URL('../fixtures/hand-expected.json', import.meta.url), 'utf8'));

function actual(archive) {
  const tracks = compose(archive);
  return {tracks, sheet: transcript(tracks)};
}

function generatedCases(context, check) {
  context.diagnostic(`base seed=${BASE_SEED}; generated archives=${CASE_COUNT}`);
  for (let index = 0; index < CASE_COUNT; index++) {
    const seed = (BASE_SEED + Math.imul(index, 0x9E3779B9)) >>> 0;
    const archive = generateArchive(seed);
    try {
      check(archive, seed);
    } catch (error) {
      // The complete raw archive and individual seed are enough to reproduce it.
      console.error(`Disagreement: base seed=${BASE_SEED}, case=${index}, seed=${seed}\n${JSON.stringify(archive, null, 2)}`);
      throw error;
    }
  }
}

for (const expected of handExpectations) {
  test(`hand-derived cutoff ${expected.edition}: full tracks and exact sheet`, () => {
    const archive = {...handArchive, edition: expected.edition};
    const result = {tracks: expected.tracks, sheet: expected.sheet};
    assert.deepEqual(tickOracle(archive), result, 'independent oracle agrees with handwritten result');
    assert.deepEqual(actual(archive), result);
  });
}

test('independent tick checker compares full tracks and sheet for 250 seeded archives', context => {
  generatedCases(context, archive => assert.deepEqual(actual(archive), tickOracle(archive)));
});

test('reordering records and appending one exact duplicate preserve tracks and sheet', context => {
  generatedCases(context, (archive, seed) => {
    const before = actual(archive);
    assert.deepEqual(actual({...archive, records: shuffle(archive.records, seed ^ 0xF00D)}), before);
    if (archive.records.length > 0) {
      assert.deepEqual(actual({...archive, records: [...archive.records, {...archive.records[0]}]}), before);
    }
  });
});

function normalizeSpans(spans) {
  const normalized = [];
  for (const span of spans) {
    const previous = normalized.at(-1);
    if (previous && previous.end === span.start && previous.key === span.key && previous.text === span.text) {
      previous.end = span.end;
    } else normalized.push({...span});
  }
  return normalized;
}

function joinSheets(left, right) {
  const lines = [];
  for (const line of (left + right).slice(0, -1).split('\n')) {
    const match = /^\[(\d+),(\d+)\) (.*)$/.exec(line);
    assert.ok(match, `invalid sheet line: ${line}`);
    const [, start, end, reading] = match;
    const previous = lines.at(-1);
    if (previous && previous.end === Number(start) && previous.reading === reading) previous.end = Number(end);
    else lines.push({start: Number(start), end: Number(end), reading});
  }
  return lines.map(({start, end, reading}) => `[${start},${end}) ${reading}\n`).join('');
}

test('splitting a window and normalizing both outputs reproduces the uncut edition', context => {
  let splitCount = 0;
  generatedCases(context, (archive, seed) => {
    if (archive.to - archive.from < 2) return; // Two nonempty integer windows are impossible here.
    const cut = archive.from + 1 + (seed % (archive.to - archive.from - 1));
    const left = actual({...archive, to: cut});
    const right = actual({...archive, from: cut});
    const joinedTracks = left.tracks.map((track, index) => ({name: track.name,
      spans: normalizeSpans([...track.spans, ...right.tracks[index].spans])}));
    assert.deepEqual({tracks: joinedTracks, sheet: joinSheets(left.sheet, right.sheet)}, actual(archive));
    splitCount++;
  });
  assert.ok(splitCount >= 100, 'at least 100 generated archives exercise the split property');
  context.diagnostic(`nonempty split cases=${splitCount}`);
});

test('tick checker refuses windows longer than its explicitly bounded reference domain', () => {
  assert.throws(() => tickOracle({...handArchive, from: 0, to: 41}), RangeError);
});
