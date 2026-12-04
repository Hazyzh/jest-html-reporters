const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const { version } = require('../package.json');
const output = path.join(root, 'readmeStatic');
const report = path.join(root, 'html-report/public-demo/report.html');

async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: 'chromium' }),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
      deviceScaleFactor: 1,
    });
    const errors = [],
      requests = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    await page.goto(pathToFileURL(report).href);
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 11
    );
    assert.equal(await page.title(), `Jest HTML Reporters · ${version}`);
    assert.equal(await page.locator('#snapshot-notice').isVisible(), true);
    const details = page.locator('.details-section');
    const top = await details.evaluate(
      (node) => node.getBoundingClientRect().top + scrollY
    );
    await page.screenshot({
      path: path.join(output, 'report-overview.png'),
      clip: { x: 0, y: 0, width: 1440, height: Math.ceil(top - 12) },
    });
    await page.click('#theme');
    await page.screenshot({
      path: path.join(output, 'report-dark.png'),
      clip: { x: 0, y: 0, width: 1440, height: Math.ceil(top - 12) },
    });
    await page.click('#theme');
    await page.fill('#search', 'checkout.spec.cjs');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.click('#expand');
    await page.waitForSelector('.suite-settings');
    assert.equal(await page.locator('.suite-settings').count(), 1);
    assert.equal(await page.locator('.source-link').count(), 1);
    assert(
      (
        await page.locator('.source-link').first().getAttribute('href')
      ).startsWith(
        'https://github.com/Hazyzh/jest-html-reporters/blob/master/examples/demo/'
      )
    );
    await page
      .locator('[data-kind="group"]')
      .filter({ hasText: 'Order totals' })
      .locator('.tree-button')
      .click();
    await details.screenshot({
      path: path.join(output, 'report-grouping.png'),
      style: '#back-top { visibility: hidden; }',
    });
    const suiteName = page
      .locator('[data-kind="suite"] .tabulator-cell[tabulator-field="name"]')
      .first();
    await suiteName.screenshot({
      path: path.join(output, 'report-source-links.png'),
    });

    // Search by test title so grouping and virtual rendering cannot hide the row.
    async function openTest(title) {
      await page.fill('#search', title);
      await page.waitForFunction((title) => {
        const collect = (rows) =>
          rows.flatMap((row) =>
            row.kind === 'test' ? [row] : collect(row._children || [])
          );
        const tests = collect(window.reportViewer.table.getData());
        return tests.length === 1 && tests[0].test.title === title;
      }, title);
      await page.click('#expand');
      const row = page.locator('[data-kind="test"]').filter({ hasText: title });
      await row.locator('.details-button').click();
      await page.waitForSelector('dialog[open]');
    }
    await openTest('successful checkout with screenshot and structured log');
    await page.waitForFunction(
      () => document.querySelector('#detail-body img')?.naturalWidth > 0
    );
    await page.locator('#detail-body img').scrollIntoViewIfNeeded();
    await page
      .locator('#detail-dialog')
      .screenshot({ path: path.join(output, 'report-attachment.png') });
    await page.keyboard.press('Escape');
    await openTest('intentional demo failure: unexpected checkout total');
    assert((await page.textContent('#detail-body')).includes('29.99'));
    assert((await page.textContent('#detail-body')).includes('32.99'));
    await page
      .locator('#detail-dialog')
      .screenshot({ path: path.join(output, 'report-message.png') });
    await page.keyboard.press('Escape');
    await openTest('keeps the selected locale');
    assert(
      (await page.textContent('#detail-body')).includes(
        'Account preferences loaded successfully.'
      )
    );
    await page
      .locator('#detail-dialog')
      .screenshot({ path: path.join(output, 'report-message-success.png') });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    fs.writeFileSync(
      path.join(root, 'html-report/public-demo/browser-verification.json'),
      JSON.stringify(
        {
          passed: true,
          screenshots: 7,
          embeddedImageLoaded: true,
          sourceLinks: true,
          errors,
          requests,
        },
        null,
        2
      )
    );
    console.log(
      'Captured seven 4.0.0 README screenshots; demo interactions, inline image, source links and offline loading passed.'
    );
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
