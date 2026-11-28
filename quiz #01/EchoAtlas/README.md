# Echo Atlas - roll number 241828

An offline oral-history exhibit, its edition composer, and the guide's reading sheet.
Use Node.js 22 LTS (verified with 22.14.0). The supplied Bootstrap grid and licence
are included. No package installation, internet connection, or server is required.

## Reproduce the submitted exhibit

Extract `241828.zip`, open a terminal in its `EchoAtlas` folder, and run:

```sh
npm test
npm run build -- fixtures/occupied.json
```

Open `dist/index.html` directly in a browser. The same build writes
`dist/reading.txt`, `dist/grid.css`, and `dist/page.css`. Browser scripting may be
disabled; every caption, fragment link, and the guide remain usable. Keep all four
files together when copying the built exhibit elsewhere.

The occupied fixture is Edition 8, playback [4,40), and is the exact edition used
for all three viewport captures. `npm test` runs 25 tests, including 250 generated
archives and the billion-tick case. The generated build directory is excluded
from the submission as required by the quiz; these commands recreate it.

## Other archives

```sh
npm run build
npm run build -- fixtures/hand-trace.json
npm run build -- fixtures/sparse.json
npm run build -- fixtures/your-file.json
```

The first command uses the unchanged supplied `fixtures/gallery.json`. An explicit
fixture path is relative to the current directory (absolute paths also work).
Assets are resolved from the source location; output is always `dist` in the
current directory. Rebuild after changing the input or source. The hand trace
fixture defaults to cutoff 1; its tests also exercise cutoffs 3 and 4.

## Contents

- `src/`: edition composition, joint transcript, static renderer, CSS and build.
- `fixtures/`: starter, occupied exhibit, hand trace with literal expected output,
  and the sparse billion-tick archive.
- `test/`: focused regressions, independent raw-input tick oracle, seeded property
  tests, input immutability, and real alternate-fixture build checks.
- `docs/HAND-TRACE.md`: tables derived before execution at three cutoffs.
- `NOTES.md`: reasoning, complexity, tested suggestion, and verification record.
- `output/pdf/241828-EchoAtlas-Report.pdf`: printable technical report, hand traces,
  verification summary and the completed exhibit printout.
- `evidence/`: three viewport captures, keyboard focus, print preview/PDF pages,
  browser measurements and the test transcript.
- `GIT-LOG.txt`: short snapshot of the real local commit history.
- `tools/capture.mjs`: optional executable browser evidence capture/check.
- `tools/create_report.py`: optional PDF report generator (requires ReportLab and
  pypdf); run `python tools/create_report.py` to recreate the supplemental report.

## Optional: reproduce browser evidence

The core build and tests remain dependency-free. To run the optional capture
script, use an already-installed Playwright package and Google Chrome:

```sh
npm run build -- fixtures/occupied.json
node tools/capture.mjs /absolute/path/to/playwright/index.mjs
```

If Playwright is available through normal Node module resolution, omit the path.
The script opens the built file offline with JavaScript disabled, checks all three
widths, compares the actual page's sheet text with the export, tests keyboard
navigation, and saves print-media and A4 PDF previews. It does not download
anything or require Playwright in the submission.

To render the saved print PDF into review images, with Poppler available:

```sh
pdftoppm -scale-to 1200 -png evidence/print-preview.pdf evidence/print-page
```

Manual equivalent: disable browser JavaScript, open `dist/index.html`, use CSS
viewport widths 375, 768 and 1200 with the same fixture, Tab between the two header
links and press Enter, then inspect A4 print preview with background graphics off.

## Reproduce a generated case

Every failure prints the base seed, case seed, and complete raw archive. For
example, this prints the first generated case without invoking production code:

```sh
node --input-type=module -e "import {generateArchive} from './test/helpers/generate.js'; console.log(JSON.stringify(generateArchive(241828), null, 2))"
```
