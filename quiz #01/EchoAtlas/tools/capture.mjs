// Optional browser evidence. The exhibit/build/tests themselves have no dependencies.
// Usage: node tools/capture.mjs [absolute path to playwright/index.mjs]
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const { chromium } = await import(process.argv[2] ? pathToFileURL(resolve(process.argv[2])).href : 'playwright');
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const fixture = JSON.parse(await readFile('fixtures/occupied.json', 'utf8'));
const sheet = await readFile('dist/reading.txt', 'utf8');
const html = await readFile('dist/index.html');
const report = {
  browser: browser.version(), fixture: 'fixtures/occupied.json', edition: fixture.edition,
  window: [fixture.from, fixture.to], javaScriptEnabled: false, network: 'offline',
  htmlSha256: createHash('sha256').update(html).digest('hex'), viewports: []
};
await mkdir('evidence', { recursive: true });
try {
  for (const width of [375, 768, 1200]) {
    const context = await browser.newContext({ viewport: { width, height: 900 },
      deviceScaleFactor: 1, javaScriptEnabled: false, offline: true });
    const page = await context.newPage();
    await page.goto(pathToFileURL(resolve('dist/index.html')).href);
    assert.equal(await page.locator('#sheet pre').textContent(), sheet);
    const layout = await page.locator('#edition article').evaluateAll(articles => articles.map(article => {
      const rect = article.getBoundingClientRect();
      return { name: article.querySelector('h3').textContent, x: rect.x, y: rect.y, width: rect.width };
    }));
    assert.deepEqual(layout.map(item => item.name), fixture.tracks);
    const firstRowCount = layout.filter(item => Math.abs(item.y - layout[0].y) < 1).length;
    assert.equal(firstRowCount, width === 375 ? 1 : width === 768 ? 2 : 3);
    const overflow = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth > window.innerWidth,
      elements: [...document.querySelectorAll('article, pre')].filter(e => e.scrollWidth > e.clientWidth + 1).length
    }));
    assert.deepEqual(overflow, { page: false, elements: 0 });
    await page.screenshot({ path: `evidence/viewport-${width}.png`, fullPage: true });
    report.viewports.push({ width, height: 900, firstRowCount, overflow, layout });
    if (width === 1200) {
      await page.keyboard.press('Tab');
      assert.equal(await page.locator(':focus').getAttribute('href'), '#edition');
      const firstFocus = await page.locator(':focus').evaluate(e => ({
        outline: getComputedStyle(e).outlineStyle, outlineWidth: getComputedStyle(e).outlineWidth
      }));
      assert.notEqual(firstFocus.outline, 'none');
      assert.notEqual(firstFocus.outlineWidth, '0px');
      await page.screenshot({ path: 'evidence/keyboard-focus.png', fullPage: false });
      await page.keyboard.press('Tab');
      assert.equal(await page.locator(':focus').getAttribute('href'), '#sheet');
      await page.keyboard.press('Enter');
      assert.ok(page.url().endsWith('#sheet'));
      assert.equal(await page.locator(':focus').getAttribute('id'), 'sheet');
      await page.goto(pathToFileURL(resolve('dist/index.html')).href);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      assert.ok(page.url().endsWith('#edition'));
      assert.equal(await page.locator(':focus').getAttribute('id'), 'edition');
      report.keyboard = { sequence: 'Tab -> Edition; Tab -> Reading sheet; Enter -> #sheet. Reload; Tab; Enter -> #edition.', firstFocus,
        fragmentTargetsFocused: ['sheet', 'edition'], result: 'pass' };
      await page.emulateMedia({ media: 'print', colorScheme: 'light' });
      await page.goto(pathToFileURL(resolve('dist/index.html')).href);
      await page.screenshot({ path: 'evidence/print-preview.png', fullPage: true });
      await page.pdf({ path: 'evidence/print-preview.pdf', format: 'A4', printBackground: false,
        margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' } });
      const printState = await page.locator('#edition, #sheet, #sheet pre').evaluateAll(elements => elements.map(e => ({
        name: e.id || 'sheet text', color: getComputedStyle(e).color,
        display: getComputedStyle(e).display, overflow: e.scrollWidth > e.clientWidth + 1
      })));
      for (const state of printState) {
        assert.notEqual(state.display, 'none');
        assert.equal(state.overflow, false);
      }
      report.print = { mode: 'Chromium print media and A4 PDF, backgrounds disabled', elements: printState, result: 'pass' };
    }
    await context.close();
  }
  await writeFile('evidence/browser-checks.json', `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
