"""Optional PDF report build: requires ReportLab and pypdf, not used by npm."""
from pathlib import Path
from io import BytesIO
from xml.sax.saxutils import escape
import json
import re

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak,
)
from pypdf import PdfReader, PdfWriter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'output' / 'pdf' / '241828-EchoAtlas-Report.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
FONTS = Path('C:/Windows/Fonts')
if (FONTS / 'arial.ttf').exists():
    for name, filename in [('Body', 'arial.ttf'), ('Bold', 'arialbd.ttf'), ('Mono', 'consola.ttf')]:
        pdfmetrics.registerFont(TTFont(name, str(FONTS / filename)))
else:
    # Portable PDF base fonts; this report uses Latin/ASCII content only.
    for name, font in [('Body', 'Helvetica'), ('Bold', 'Helvetica-Bold'), ('Mono', 'Courier')]:
        pdfmetrics.registerFont(pdfmetrics.Font(name, font, 'WinAnsiEncoding'))

INK = colors.HexColor('#172d29')
GREEN = colors.HexColor('#215e4f')
GRAY = colors.HexColor('#4b605b')
RULE = colors.HexColor('#bac9c2')
PALE = colors.HexColor('#f1f6f3')
W, H = A4
WIDTH = W - 88
styles = {
    'title': ParagraphStyle('title', fontName='Bold', fontSize=27, leading=32, textColor=INK, spaceAfter=10),
    'lead': ParagraphStyle('lead', fontName='Body', fontSize=12, leading=17, textColor=GRAY, spaceAfter=15),
    'heading': ParagraphStyle('heading', fontName='Bold', fontSize=13, leading=17, textColor=GREEN, spaceBefore=13, spaceAfter=7, keepWithNext=True),
    'body': ParagraphStyle('body', fontName='Body', fontSize=10.3, leading=14.6, textColor=INK, spaceAfter=8),
    'small': ParagraphStyle('small', fontName='Body', fontSize=9, leading=12, textColor=GRAY, spaceAfter=6),
    'cell': ParagraphStyle('cell', fontName='Body', fontSize=9.1, leading=12, textColor=INK),
    'headcell': ParagraphStyle('headcell', fontName='Bold', fontSize=9.1, leading=12, textColor=colors.white),
    'code': ParagraphStyle('code', fontName='Mono', fontSize=9.3, leading=13.5, textColor=INK),
    'metric': ParagraphStyle('metric', fontName='Bold', fontSize=15, leading=21, textColor=GREEN, alignment=TA_CENTER),
}
story = []


def para(text, kind='body'):
    return Paragraph(escape(text).replace('\n', '<br/>'), styles[kind])


def p(text, kind='body'):
    story.append(para(text, kind))


def heading(text):
    p(text, 'heading')


def table(headers, rows, widths):
    data = [[para(h, 'headcell') for h in headers]]
    data += [[para(str(cell), 'cell') for cell in row] for row in rows]
    result = Table(data, colWidths=widths, repeatRows=1, hAlign='LEFT')
    result.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), GREEN),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, PALE]),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 8),
        ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LINEBELOW', (0, -1), (-1, -1), .5, RULE),
    ]))
    story.extend([result, Spacer(1, 7)])


def code(text):
    block = Table([[para(text.rstrip('\n'), 'code')]], colWidths=[WIDTH])
    block.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), PALE),
        ('BOX', (0, 0), (-1, -1), .5, RULE),
        ('LEFTPADDING', (0, 0), (-1, -1), 11),
        ('RIGHTPADDING', (0, 0), (-1, -1), 11),
        ('TOPPADDING', (0, 0), (-1, -1), 9),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 9),
    ]))
    story.extend([block, Spacer(1, 7)])


def new_page(title, subtitle):
    story.append(PageBreak())
    p(title, 'title')
    p(subtitle, 'lead')


hand = json.loads((ROOT / 'fixtures/hand-expected.json').read_text(encoding='utf-8'))
tests = (ROOT / 'evidence/tests.txt').read_text(encoding='utf-8-sig')
browser = json.loads((ROOT / 'evidence/browser-checks.json').read_text(encoding='utf-8'))
assert '# pass 25' in tests and '# fail 0' in tests
sparse_ms = re.search(r'6 records, ([\d.]+) ms', tests).group(1)

p('Echo Atlas', 'title')
p('Technical report and completed exhibit\nRoll number 241828 | 28 November 2026', 'lead')
table(['Tests passed', 'Generated archives', 'Playback scale'], [['25 / 25', '250, seed 241828', '1,000,000,000 ticks']], [WIDTH / 3] * 3)
p('The Listening Room at Closing Time preserves exactly what a curator approved at a publication cutoff. The visitor sees source keys and literal captions; the guide receives one shared reading timeline.')
heading('Run the submitted solution')
p('Extract 241828.zip, open a terminal in EchoAtlas, and use Node.js 22 LTS. No package installation or internet connection is needed.')
code('npm test\nnpm run build -- fixtures/occupied.json')
p('Open dist/index.html directly in a browser. The same build writes dist/reading.txt and the two local CSS files. JavaScript may remain disabled. The captured exhibit is Edition 8, playback [4,40).')
heading('How the approved edition is selected')
p('First keep records with published <= edition. For each global cue key, choose the greatest eligible revision. A DROP removes that key; a SHOW replaces its complete description, including track and interval. A lower revision arriving later cannot overwrite a higher revision. Identical copies have no effect.')
p('On each track, inspect only the window endpoints and clipped cue boundaries. A cue covers a tick when start <= tick < end. Highest priority wins, then most recent publication, then the smaller ASCII key. Merge adjacent spans only when their winning keys match. Retain all declared tracks, including full-window gaps.')
heading('How the guide is composed')
p('Union the track boundaries and collect the ordered (track name, caption) reading on each interval. Omit silent tracks. Merge neighbouring intervals only when the entire reading matches, even if source keys change. Empty readings become SILENCE. Every formatted line ends in one newline.')
code('[10,11) SILENCE\n[11,14) Voice=Bell\n[14,16) SILENCE')
p('The sheet is created once, escaped for the page and exported unchanged as text. Captions preserve literal < and & characters and their original spacing. Neither public interface mutates its input.', 'small')

new_page('Hand-derived example', 'Two tracks, three cutoffs, one fixed playback window: [10,18).')
p('The original manual tables and literal expectations were recorded before executing this fixture. Sources: docs/HAND-TRACE.md, fixtures/hand-trace.json and fixtures/hand-expected.json.')
table(['Key', 'Rev', 'Published', 'Complete record'], [
    ['A', 1, 1, 'SHOW Voice [11,13), priority 1, Bell'],
    ['A', 2, 3, 'SHOW Sound [15,17), priority 2, Chime'],
    ['B', 1, 1, 'SHOW Voice [13,15), priority 1, Bell'],
    ['B', 2, 4, 'DROP'],
    ['C', 3, 2, 'SHOW Sound [12,16), priority 1, Rain'],
    ['C', 2, 3, 'SHOW Voice [10,18), priority 9, Old translation'],
    ['D', 1, 5, 'SHOW Sound [10,18), priority 5, Later'],
], [34, 34, 67, WIDTH - 135])
heading('Cutoff 1')
p('Only A revision 1 and B revision 1 are eligible. Declared order is Voice, then Sound. A dash below means Gap.')
table(['Playback', 'Voice', 'Sound', 'Guide reading'], [
    ['[10,11)', '-', '-', 'SILENCE'],
    ['[11,13)', 'A', '-', 'Voice=Bell'],
    ['[13,15)', 'B', '-', 'Voice=Bell'],
    ['[15,18)', '-', '-', 'SILENCE'],
], [78, 51, 51, WIDTH - 180])
code(hand[0]['sheet'])
heading('One boundary, two correct presentations')
p('At tick 13 the public track changes from A to B. The visitor needs that boundary to distinguish the two sources, even though both captions say Bell. The guide has the same Voice=Bell reading on both sides, so it correctly merges [11,13) and [13,15) into [11,15). Sound remains one uninterrupted [10,18) gap.')
p('This is also the worked counterexample to merging gallery spans solely by caption text. That suggestion was tested against the starter and rejected because it concealed B. Matching whole track/text readings is appropriate for the guide only.')

new_page('Later editions', 'Publication eligibility is evaluated before revision selection.')
heading('Cutoff 3: a move and a late lower revision')
p('Selected records: A revision 2, B revision 1, C revision 3. A moves completely from Voice to Sound. C revision 2 was published later but cannot replace revision 3. D is still ineligible. A has higher priority than C on Sound at tick 15.')
table(['Playback', 'Voice', 'Sound', 'Guide reading'], [
    ['[10,12)', '-', '-', 'SILENCE'],
    ['[12,13)', '-', 'C', 'Sound=Rain'],
    ['[13,15)', 'B', 'C', 'Voice=Bell | Sound=Rain'],
    ['[15,17)', '-', 'A', 'Sound=Chime'],
    ['[17,18)', '-', '-', 'SILENCE'],
], [78, 51, 51, WIDTH - 180])
code(hand[1]['sheet'])
p('C ends at tick 16 while hidden by A, so 16 creates no output boundary. Voice normalizes to Gap [10,13), B [13,15), Gap [15,18).', 'small')
heading('Cutoff 4: withdrawal')
p('B revision 2 is a DROP, so Voice becomes silent over the full window. A and C retain their cutoff-3 descriptions; D remains unpublished.')
table(['Playback', 'Voice', 'Sound', 'Guide reading'], [
    ['[10,12)', '-', '-', 'SILENCE'],
    ['[12,15)', '-', 'C', 'Sound=Rain'],
    ['[15,17)', '-', 'A', 'Sound=Chime'],
    ['[17,18)', '-', '-', 'SILENCE'],
], [78, 51, 51, WIDTH - 180])
code(hand[2]['sheet'])
p('The cutoff-1 edition remains unchanged after these later moves and withdrawals. Its eligibility filter still excludes the later records. All sheets cover the window exactly once and finish with a newline.', 'small')

new_page('Verification and delivery', 'Recorded checks for the completed source and the same occupied exhibit.')
table(['Check', 'Recorded result'], [
    ['Executable suite', '25 passed; 0 failed'],
    ['Independent raw-input oracle', '250 archives, base seed 241828; windows at most 40 ticks'],
    ['Metamorphic checks', 'Record shuffle and exact duplicate invariance; 242 split/join cases'],
    ['Sparse archive', f'1 billion ticks, 6 records; {sparse_ms} ms composition/transcription'],
    ['Sparse resource guard', 'Separate Node process, 64 MiB heap cap, five-second timeout'],
], [155, WIDTH - 155])
p('The oracle imports no production code. It resolves records directly at each tick and builds both expected tracks and guide readings independently. Failures print the seed and complete raw archive. Frozen-input and alternate-fixture build tests cover preservation and exact sheet export.')
heading('Why a billion ticks stays small')
p('With R records, S selected SHOWs, T tracks and n_i candidates on track i, composition takes O(R + T*S + sum(n_i log n_i + n_i^2)). For M spans and B joint boundaries, transcription takes O(M + B log B + B*T), plus text output. Work and storage depend on boundaries, not playback duration.')
heading('Offline layout and access')
table(['CSS viewport', 'Tracks per row', 'Result'], [
    ['375 x 900', '1', 'Declared order; no horizontal overflow'],
    ['768 x 900', '2', 'Declared order; no horizontal overflow'],
    ['1200 x 900', '3', 'Declared order; no horizontal overflow'],
], [103, 93, WIDTH - 196])
p(f'Chrome {browser["browser"]} opened the local file offline with JavaScript disabled. Five occupied tracks demonstrate wrapping, including a 149-character unbroken caption. The <pre> text matches reading.txt exactly.')
p('Keyboard: Tab reaches each header link with a visible 3px outline. Enter focuses #sheet or #edition. Print: black text on white, single-column reading order, no clipping; two A4 pages with background graphics off. The following appendix reproduces that inspected printout.')
heading('Files to review')
p('NOTES.md contains full reasoning; docs/HAND-TRACE.md contains the manual derivation; evidence/ contains captures and logs; GIT-LOG.txt records local commits.', 'small')
p('The ZIP includes source and fixtures, excluding generated dist, installed dependencies and Git metadata. A clean extraction passed all tests and rebuilt the same captured HTML. This PDF supplements the executable submission.', 'small')
p('AI assistance was permitted by the quiz and used for implementation and review. Derivations, the independent checker and recorded evidence document the work.', 'small')


def page_header(c, doc):
    c.saveState()
    c.setFont('Bold', 8)
    c.setFillColor(GREEN)
    c.drawString(44, H - 31, 'ECHO ATLAS / TECHNICAL REPORT')
    c.setFont('Body', 8)
    c.drawRightString(W - 44, H - 31, 'ROLL NUMBER 241828')
    c.setStrokeColor(RULE)
    c.setLineWidth(.5)
    c.line(44, 39, W - 44, 39)
    c.restoreState()


buffer = BytesIO()
doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=44, leftMargin=44,
                        topMargin=54, bottomMargin=52, title='Echo Atlas - Technical Report - 241828',
                        author='Roll number 241828')
doc.build(story, onFirstPage=page_header, onLaterPages=page_header)
report = PdfReader(BytesIO(buffer.getvalue()))
if len(report.pages) != 4:
    (ROOT / '.verification').mkdir(exist_ok=True)
    (ROOT / '.verification' / 'report-draft.pdf').write_bytes(buffer.getvalue())
assert len(report.pages) == 4, f'Unexpected report pagination: {len(report.pages)}'
appendix = PdfReader(ROOT / 'evidence/print-preview.pdf')
assert len(appendix.pages) == 2
writer = PdfWriter()
pages = list(report.pages) + list(appendix.pages)
for index, page in enumerate(pages):
    overlay = BytesIO()
    page_width, page_height = float(page.mediabox.width), float(page.mediabox.height)
    stamp = canvas.Canvas(overlay, pagesize=(page_width, page_height))
    stamp.setFont('Body', 8)
    stamp.setFillColor(GRAY)
    stamp.drawString(44, 25, 'Echo Atlas | 241828' if index < 4 else 'Appendix: completed exhibit printout | 241828')
    stamp.drawRightString(page_width - 44, 25, f'Page {index + 1} of {len(pages)}')
    stamp.save()
    page.merge_page(PdfReader(BytesIO(overlay.getvalue())).pages[0])
    writer.add_page(page)
writer.add_metadata({'/Title': 'Echo Atlas - Technical Report - 241828', '/Author': 'Roll number 241828',
                     '/Subject': 'Edition composer, hand trace, verification and completed exhibit'})
with OUT.open('wb') as output:
    writer.write(output)
print(f'Created {OUT} ({len(pages)} pages)')
