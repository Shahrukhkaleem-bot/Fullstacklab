# Echo Atlas technical notes

Roll number: **241828**. Verification date: **28 November 2026**.

A formatted PDF report is included at `output/pdf/241828-EchoAtlas-Report.pdf`.
It brings together the implementation explanation, hand traces, recorded checks,
and the completed exhibit's two-page printout. The report is supplemental to
the source and executable checks.

## Edition correctness

Publication cutoff and playback time are separate dimensions. `compose(archive)`
first ignores records published after the requested edition. A global key map
retains the greatest eligible **revision**, not the latest publication. Filtering
DROP records happens only after that selection, so an old SHOW cannot reappear
under a tombstone. A selected SHOW replaces the entire old record, including its
track and interval. Exact duplicate records cannot alter the map.

For each declared track, collect the window endpoints and clipped endpoints of
intersecting selected SHOW records. Between consecutive endpoints the candidate
set is constant. Scanning at the interval start therefore finds the winner for
the whole interval using `start <= tick && tick < end`. Priority wins first,
then publication, then the smaller ASCII key; revision is not an overlap
tie-breaker. JavaScript string `<` gives the required ordering for the stipulated
uppercase ASCII letters and digits; no locale-sensitive comparison is used.

Adjacent intervals merge only when their keys match, including null for Gap.
Since only one SHOW per key is selected, its caption is constant throughout the
edition. This yields maximal key spans, full window coverage, declared track
order, and one full gap for an empty track. Source records are read only; output
spans, arrays and sorted boundary lists are newly allocated. A deep-freeze test
checks both the input archive and the tracks passed to `transcript`.

## Guide timeline and exact text

`transcript(tracks)` unions the composed span boundaries. Forward-only pointers
choose one span per track on each joint interval. The reading contains the
ordered `(track name, text)` entries for audible tracks; gap tracks are omitted.
Neighbouring readings merge by those pairs, independent of source keys. An empty
reading is `SILENCE`. Formatting uses `[start,end) `, ` | ` separators, and a final
newline on every line. No caption trimming, punctuation changes, or HTML markup
interpretation occurs.

The build creates the sheet once, passes it to the escaped HTML renderer, and
writes that exact string to `dist/reading.txt`. The real build test checks a
literal expected sheet, leading/trailing spaces, `<`, `&`, quotes, and the final
newline. Browser checks also compare the rendered `<pre>` text content directly
with the text export with scripting disabled.

## Hand derivation before execution

See [the complete hand trace](docs/HAND-TRACE.md) and
`fixtures/hand-expected.json`. Both were written from the raw seven-record archive
before executing it. They cover two tracks and cutoffs **1, 3, 4**, including a
track move, a DROP, a future record, and revision 3 published before revision 2.

At cutoff 1, Voice is `A: Bell [11,13)` followed by `B: Bell [13,15)`. The visitor
sees two sources and the boundary at 13. The guide reads `Voice=Bell` throughout
[11,15), so that boundary disappears. Both are correct: the display preserves
cue provenance; the guide preserves audible track/text readings.

## Independent and metamorphic checks

`test/helpers/oracle.js` imports no production code. For every integer tick in a
window of at most 40 ticks, it resolves revisions directly from the raw register,
selects track winners, and compresses those tick observations. Its guide is
derived directly from the raw tick readings, never by calling the submitted
composer or transcript (or by using their output as an expectation).

The suite uses **250** generated archives, base seed **241828**, with a local
Mulberry32 PRNG. Case seeds are `(241828 + index * 0x9E3779B9) mod 2^32`.
Generated data varies track order, window location/length, overlapping cues,
publication/revision order, DROP records, ties, repeated words, literal markup,
and duplicates. On disagreement the test prints the seed and entire failing
archive. The handwritten cases also validate the reference checker itself.

The same generated cases verify that record shuffling and appending an exact
duplicate preserve complete tracks and sheet text. **242** cases permit two
nonempty integer windows; composing each half and normalizing the joined key
spans and guide readings reproduces the uncut edition. One-tick windows are
deliberately skipped only for the split property. The tick oracle refuses a
window above its 40-tick reference domain.

Focused tests additionally pin revision inversion, global moves, DROP/restoration,
exclusive ends, window clipping, priority/publication/ASCII precedence, hidden
boundaries, identical text under distinct keys, silence, track order and input
immutability. Before the fixes, nine of the twelve new core contract tests
failed; after implementation, the full suite has **25 passing tests**.
The recorded command output is `evidence/tests.txt`.

## Sparse-window reasoning

Let R be raw records, S selected SHOWs, T tracks, and n_i the intersecting SHOWs
on track i. Composition costs O(R + T*S + sum(n_i log n_i + n_i^2)), from revision
selection, grouping scans, boundary sorting, and winner scans. Its working and
output span storage is O(R + S + T). It never loops from `from` to `to`.

For M composed spans and B distinct joint boundaries, transcription costs
O(M + B log B + B*T), plus text serialization. It stores boundaries, track
pointers and the eventual guide readings/output. Neither algorithm allocates by
playback duration. A heap-based sweep could improve dense, very large archives,
but the simpler boundary scan is adequate for this small local exhibit and its
specified sparse case, with fewer precedence/update failure points.

`fixtures/sparse.json` spans **1,000,000,000 ticks with six records**, three tracks,
huge gaps, a withdrawn full-window cue and a future DROP. An executable test
runs it in a separate Node process with a **64 MiB heap cap** and **five-second
timeout**, checks every output span and the literal sheet, and prints elapsed
composition/transcription time. On this machine it takes milliseconds; the
exact observed measurement is recorded in the test transcript. The independent
tick checker is never called on this archive.

## A suggestion tested and rejected

Suggestion: simplify the gallery by merging adjacent spans whenever their
caption text matches, and reuse that grouping for the guide. The starter already
did the first part. The counterexample is A/B's `Bell` at tick 13 in the manual
fixture (also the focused `distinct keys retain their boundary` test). The old
gallery produced one A span and concealed B. That test failed against the
starter, and the hand table independently showed why. The suggestion was
**rejected for the gallery**. Text-based merging was kept only in the guide,
where the *entire ordered track/text reading* must match, not one caption alone.

## Responsive, keyboard, offline and print evidence

All captures use **fixtures/occupied.json, Edition 8, [4,40)**, with five tracks
in order: Narration, Translation, Atmosphere, Witness, Archive notes. This includes
the M1/M2 equal-caption boundary, literal `<Exit> &` punctuation and a 149-character
unbroken caption. `gallery.json` remains the unchanged opening example.

Chrome **158.0.8127.37** opened the local file with JavaScript disabled and the
browser context offline. Bootstrap's `col-12 col-md-6 col-xl-4` produced these
measured layouts; no page, track, or guide overflow was detected:

| Capture | CSS viewport | Tracks on first row | Following rows |
| --- | --- | ---: | --- |
| `evidence/viewport-375.png` | 375 x 900 | 1 | 1 + 1 + 1 + 1 |
| `evidence/viewport-768.png` | 768 x 900 | 2 | 2 + 1 |
| `evidence/viewport-1200.png` | 1200 x 900 | 3 | 2 |

The PNGs are full-page captures at those viewport widths (their image heights
extend beyond 900). Visual inspection confirmed order, legibility, literal
characters and wrapping. `overflow-wrap: anywhere` prevents the unbroken caption
from stretching its column; `white-space: pre-wrap` preserves caption spacing.

Keyboard check: Tab focuses “Explore the edition” with a visible 3px solid
outline; another Tab focuses “Guide's reading sheet”; Enter changes the fragment
to `#sheet` and focuses that section. After reload, Tab then Enter reaches and
focuses `#edition`. Both sections use `tabindex="-1"`. Evidence:
`keyboard-focus.png` and the keyboard entries in `browser-checks.json`.

Print check: Chromium print-media preview and an A4 PDF were generated with
background graphics disabled. Both sections are present, in black text on white,
with single-column track order and wrapped guide text. The PDF pages were
rendered with Poppler and visually inspected. An initial preview put only the
redundant footer on a third page; hiding that footer in print removed the extra
page. The final preview has **two pages**, with no clipped captions or sheet text.
Evidence: `print-preview.png`, `print-preview.pdf`, `print-page-1.png`,
`print-page-2.png`. These are automated browser print previews, not a physical
printer test. The JSON records the browser version, offline/script settings,
layout coordinates, focus checks and HTML hash.

## Reproduction and submission

From the extracted `EchoAtlas` directory:

```sh
npm test
npm run build -- fixtures/occupied.json
```

Open `dist/index.html`. `README.md` also covers the original and alternate
fixtures and exact optional capture commands. No installed dependencies are
needed for the required tests or build. The optional browser-check script uses
an existing Playwright/Chrome installation only for verification.

`241828.zip` contains source, fixtures, executable checks, these notes, the hand
trace, local Bootstrap/licence, viewport/keyboard/print evidence and a short real
Git log. It excludes `dist`, `node_modules`, `.git`, temporary verification files
and macOS metadata, following the explicit submission constraint. The completed
local build remains outside the ZIP; the two commands above recreate it.

A clean extraction of the submission passed all 25 tests and rebuilt the occupied
exhibit. Its HTML SHA-256 matched the browser capture record exactly:
`1bf55c8c6536cfac53b5c261afa6e7adebb6d13155913b3f27923bcb76b30e05`.

AI assistance was permitted by the quiz and used for implementation and review.
The independent hand derivation, executable oracle, regressions, browser evidence
and local commit history document the resulting work.
