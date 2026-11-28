// Independent small-window reference. Deliberately does not import production code.
// It resolves the raw register afresh for each tick and builds the sheet directly
// from those tick readings, never from the submitted compose()/transcript().
export function tickOracle(archive) {
  if (archive.to - archive.from > 40) {
    throw new RangeError('The independent tick oracle is limited to 40 ticks.');
  }
  const keys = [...new Set(archive.records.map(row => row.key))];
  const tracks = archive.tracks.map(name => ({name, spans: []}));
  const readings = [];

  for (let tick = archive.from; tick < archive.to; tick++) {
    const selected = [];
    for (const key of keys) {
      let latest;
      for (const row of archive.records) {
        if (row.key !== key || row.published > archive.edition) continue;
        if (latest === undefined || row.rev > latest.rev) latest = row;
      }
      if (latest !== undefined && latest.action === 'SHOW') selected.push(latest);
    }

    const audible = [];
    for (const track of tracks) {
      let winner;
      for (const row of selected) {
        if (row.track !== track.name || tick < row.start || tick >= row.end) continue;
        if (winner === undefined || row.priority > winner.priority ||
            (row.priority === winner.priority && row.published > winner.published) ||
            (row.priority === winner.priority && row.published === winner.published && row.key < winner.key)) {
          winner = row;
        }
      }
      const key = winner === undefined ? null : winner.key;
      const text = winner === undefined ? null : winner.text;
      const previous = track.spans.at(-1);
      if (previous !== undefined && previous.key === key) previous.end = tick + 1;
      else track.spans.push({start: tick, end: tick + 1, key, text});
      if (winner !== undefined) audible.push([track.name, text]);
    }

    // JSON compares structure before formatting; captions may contain punctuation.
    const signature = JSON.stringify(audible);
    const previous = readings.at(-1);
    if (previous !== undefined && previous.signature === signature) previous.end = tick + 1;
    else readings.push({start: tick, end: tick + 1, signature, audible});
  }

  const sheet = readings.map(({start, end, audible}) => {
    const body = audible.length === 0 ? 'SILENCE' : audible.map(([name, text]) => `${name}=${text}`).join(' | ');
    return `[${start},${end}) ${body}\n`;
  }).join('');
  return {tracks, sheet};
}
