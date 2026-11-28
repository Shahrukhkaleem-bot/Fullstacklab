# Echo Atlas implementation plan

**Goal:** Complete the supplied offline exhibit and package roll number 241828's source, executable checks, and evidence.

**Architecture:** Select the greatest eligible revision for each global key, then inspect clipped cue boundaries rather than playback ticks. Build a second boundary timeline for the guide, comparing ordered track/text readings independently of cue keys. Generate static, escaped HTML and a byte-equivalent text sheet.

**Tech stack:** Supplied Node.js 22 ES modules, node:test, HTML5, local Bootstrap grid, CSS. No runtime scripting, installations or external page assets.

**Spec:** The user-supplied Echo Atlas quiz instructions, preserved in docs/REQUIREMENTS.txt.

## Constraints and decisions

- Edition eligibility is published <= edition; greatest revision wins, including DROP and track moves.
- Playback and output spans are half-open. Winning precedence: priority, publication, ASCII key.
- Track spans merge by key; guide spans merge by the complete ordered track/text reading.
- Retain the supplied architecture. Boundary scans are simplest here and bounded by record count; a heap sweep is unnecessary for the specified sparse case. A tick implementation is reserved for the independent small-window oracle.
- The visitor interface uses 1/2/3 columns at 375/768/1200 CSS pixels, literal captions, focusable fragments, and monochrome print styles.
- The submission excludes dist and installed dependencies as explicitly required. The finished exhibit is reproducible with npm run build and remains available locally outside the ZIP.

## Tasks and verification

- [x] Write a hand-derived two-track, three-cutoff archive and expectations before executing it; add an independent raw-input tick oracle and reproducible randomized/metamorphic tests.
- [x] Add focused failing contract tests, correct src/edition.js, complete src/transcript.js, and verify input immutability, sparse windows, key boundaries and silence.
- [x] Improve src/page.js and src/page.css; add an occupied fixture with enough tracks for wrapped rows, literal markup and an unbroken caption. Test rendering and build/text agreement.
- [x] Run the entire test suite and build; inspect offline with scripting disabled at three widths; record keyboard and print checks and capture evidence.
- [x] Review implementation independently; finish NOTES.md, README.md, a short real Git log, and 241828.zip; verify an extracted clean submission reproduces the exhibit.

Completion evidence: independent review found no actionable issues; the extracted ZIP passed all 25 tests and rebuilt occupied Edition 8 with the same HTML SHA-256 as the browser captures. All three offline/script-disabled layouts and both keyboard targets passed. The final monochrome A4 print preview contains two visually checked pages.

## Review focus

Late lower revisions; global moves and tombstones; endpoint adjacency; equal text from distinct keys; all-gap tracks and intervals; byte-exact sheet escaping; long captions and unchanged reading order; billion-tick windows.
