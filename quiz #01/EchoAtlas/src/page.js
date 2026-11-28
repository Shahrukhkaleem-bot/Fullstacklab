function escape(value) {
  const chars = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  return String(value).replace(/[&<>"']/g, ch => chars[ch]);
}

function panel(track) {
  const rows = track.spans.map(span => {
    const gap = span.key === null;
    return '<li class="span' + (gap ? ' gap' : '') + '">' +
      '<div class="span-meta"><span class="time">[' + span.start + ', ' + span.end + ')</span>' +
      '<strong class="cue-key">' + escape(gap ? 'Gap' : span.key) + '</strong></div>' +
      (gap ? '' : '<span class="caption">' + escape(span.text) + '</span>') + '</li>';
  }).join('');
  return '<article class="track col-12 col-md-6 col-xl-4"><div class="track-panel">' +
    '<h3>' + escape(track.name) + '</h3><ol class="spans">' + rows + '</ol></div></article>';
}

export function render(archive, tracks, sheet) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="An oral-history exhibit and guide's reading sheet, preserved at a single publication edition.">
<title>Echo Atlas | Edition ${archive.edition}</title>
<link rel="stylesheet" href="grid.css"><link rel="stylesheet" href="page.css">
</head><body>
<header class="masthead">
<p class="eyebrow">Museum listening room · Oral histories</p>
<h1>Echo Atlas</h1>
<p class="subtitle">The listening room at closing time.</p>
<nav aria-label="Exhibit sections"><a href="#edition">Explore the edition</a><a href="#sheet">Guide’s reading sheet</a></nav>
</header>
<main>
<section id="edition" tabindex="-1" aria-labelledby="edition-title">
<div class="section-heading"><div><p class="eyebrow">The public archive</p><h2 id="edition-title">Edition ${archive.edition}</h2></div>
<p class="window">Playback window <strong class="time">[${archive.from}, ${archive.to})</strong></p></div>
<p class="section-note">Follow each track in order. Ranges include the start tick and stop before the end tick. Cue keys identify the source; Gap marks silence.</p>
<div class="row tracks">${tracks.map(panel).join('')}</div>
</section>
<section id="sheet" tabindex="-1" aria-labelledby="sheet-title">
<div class="section-heading"><div><p class="eyebrow">For the guide</p><h2 id="sheet-title">Reading sheet</h2></div>
<a class="text-download" href="reading.txt" download>Save the text sheet</a></div>
<p class="section-note">One shared timeline, in track order. Matching readings continue across cue changes. SILENCE means every track is quiet.</p>
<pre class="reading-sheet">${escape(sheet)}</pre>
</section>
</main>
<footer><p>Echo Atlas · A preserved listening edition</p><p>Publication cutoff ${archive.edition} · Playback ticks ${archive.from}–${archive.to}</p></footer>
</body></html>`;
}
