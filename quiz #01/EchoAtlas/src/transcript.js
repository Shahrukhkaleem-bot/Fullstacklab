function sameReading(left, right) {
  return left.length === right.length && left.every((entry, index) =>
    entry.name === right[index].name && entry.text === right[index].text);
}

// compose() supplies nonempty, contiguous tracks over one common window.
export function transcript(tracks) {
  const boundaries = new Set();
  for (const track of tracks) {
    for (const span of track.spans) {
      boundaries.add(span.start);
      boundaries.add(span.end);
    }
  }
  const ticks = [...boundaries].sort((a, b) => a - b);
  const positions = tracks.map(() => 0);
  const intervals = [];
  for (let i = 0; i + 1 < ticks.length; i++) {
    const start = ticks[i];
    const end = ticks[i + 1];
    const reading = [];
    tracks.forEach((track, index) => {
      while (track.spans[positions[index]].end <= start) positions[index]++;
      const span = track.spans[positions[index]];
      if (span.key !== null) reading.push({ name: track.name, text: span.text });
    });
    const previous = intervals.at(-1);
    if (previous && sameReading(previous.reading, reading)) previous.end = end;
    else intervals.push({ start, end, reading });
  }
  return intervals.map(({ start, end, reading }) => {
    const text = reading.length ? reading.map(entry => `${entry.name}=${entry.text}`).join(' | ') : 'SILENCE';
    return `[${start},${end}) ${text}\n`;
  }).join('');
}
