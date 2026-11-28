// Mulberry32: all randomness is local and seeded; Math.random() is never used.
export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(values, seed) {
  const result = [...values];
  const next = random(seed);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function generateArchive(seed) {
  const next = random(seed);
  const int = (limit) => Math.floor(next() * limit);
  const names = ['Voice <archive>', 'Sound & field', 'Translation', 'Room', 'Witness'];
  const keys = ['A', 'A1', 'A10', 'A2', '0', 'B', 'Z9', '9A', 'C'];
  const captions = ['Bell', 'Bell', 'Rain', 'Less < more & "quoted".', 'SILENCE', ' leading and trailing ', 'X'.repeat(90)];
  const tracks = shuffle(names, seed ^ 0xA51C).slice(0, 1 + int(names.length));
  const from = int(21);
  const records = [];
  for (const key of keys.slice(0, int(keys.length + 1))) {
    const revisionCount = 1 + int(5);
    for (let rev = 1; rev <= revisionCount; rev++) {
      const published = int(13); // Publication order is independent of revision.
      if (int(4) === 0) records.push({key, rev, published, action: 'DROP'});
      else {
        const start = int(61);
        records.push({key, rev, published, action: 'SHOW', track: tracks[int(tracks.length)],
          start, end: start + 1 + int(20), priority: int(4), text: captions[int(captions.length)]});
      }
    }
  }
  if (records.length > 0 && int(2) === 0) records.push({...records[int(records.length)]});
  return {edition: int(13), tracks, from, to: from + 1 + int(40), records: shuffle(records, seed ^ 0xD00D)};
}
