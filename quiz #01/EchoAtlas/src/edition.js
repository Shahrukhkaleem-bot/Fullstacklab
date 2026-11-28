function selectRecords(records, edition) {
  const byKey = new Map();
  for (const row of records) {
    if (row.published > edition) continue;
    const before = byKey.get(row.key);
    // Revision is authoritative; publication only determines eligibility.
    // An identical duplicate cannot change this selection.
    if (!before || row.rev > before.rev) byKey.set(row.key, row);
  }
  return [...byKey.values()].filter(row => row.action === 'SHOW');
}

function segmentAt(candidates, start, end) {
  let winner;
  for (const cue of candidates) {
    if (cue.start > start || start >= cue.end) continue;
    if (!winner || cue.priority > winner.priority ||
      (cue.priority === winner.priority && (cue.published > winner.published ||
        (cue.published === winner.published && cue.key < winner.key)))) {
      winner = cue;
    }
  }
  return {start, end, key: winner?.key ?? null, text: winner?.text ?? null};
}

function makeTrack(rows, name, from, to) {
  const candidates = rows.filter(row => row.track === name && row.end > from && row.start < to);
  const boundaries = new Set([from, to]);
  for (const row of candidates) {
    boundaries.add(Math.max(from, row.start));
    boundaries.add(Math.min(to, row.end));
  }
  const ticks = [...boundaries].sort((a, b) => a - b);
  const spans = [];
  for (let i = 0; i + 1 < ticks.length; i++) {
    const next = segmentAt(candidates, ticks[i], ticks[i + 1]);
    const previous = spans.at(-1);
    // The visitor must retain provenance even when two captions match.
    if (previous && previous.key === next.key) previous.end = next.end;
    else spans.push(next);
  }
  return { name, spans };
}

export function compose(archive) {
  const { records, edition, tracks, from, to } = archive;
  const selected = selectRecords(records, edition);
  return tracks.map(track => makeTrack(selected, track, from, to));
}
