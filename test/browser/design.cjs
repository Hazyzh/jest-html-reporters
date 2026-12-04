const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = path.resolve(__dirname, '../../html-report/polish');
const report = path.resolve(
  __dirname,
  '../../html-report/verification/sample.html'
);

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium',
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
  });
  const checks = [],
    errors = [],
    requests = [];
  let sampledText = 0;
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) requests.push(request.url());
    });
    await page.goto(pathToFileURL(report).href);
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length > 0
    );
    assert.deepEqual(
      await page
        .locator('main > section > .section-heading > h2')
        .allTextContents()
        .then((items) => items.map((value) => value.trim())),
      ['Dashboard', 'Information', 'Details']
    );
    assert.equal(await page.locator('.metric-card').count(), 8);
    const totals = await page.evaluate(() => ({
      displayed: document.querySelector('[data-status="all"] .metric-value')
        .textContent,
      expected: window.realData.numTotalTests.toLocaleString(),
    }));
    assert.equal(totals.displayed, totals.expected);
    assert.equal(
      await page.evaluate(
        () =>
          getComputedStyle(document.querySelector('.report-header'))
            .backgroundColor
      ),
      'rgb(238, 246, 242)'
    );
    assert.equal(
      await page.locator('#additional-insights').getAttribute('open'),
      null
    );
    checks.push(
      'legacy Dashboard / Information / Details order',
      'live dashboard totals',
      'green-themed header and compact statistics',
      'secondary insights disclosed on demand'
    );
    await page.setViewportSize({ width: 1920, height: 1100 });
    assert.equal(
      await page
        .locator('main')
        .evaluate((node) => node.getBoundingClientRect().width),
      1800
    );
    assert.equal(
      await page
        .locator('main')
        .evaluate((node) => getComputedStyle(node).paddingLeft),
      '32px'
    );
    checks.push('1800px content width on wide screens');
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.click('#theme');
      assert.equal(
        await page
          .locator('.report-header')
          .evaluate((node) => getComputedStyle(node).backgroundColor),
        theme === 'dark' ? 'rgb(20, 37, 30)' : 'rgb(238, 246, 242)'
      );
      for (const width of [1440, 1024, 720, 390]) {
        await page.setViewportSize({
          width,
          height: width === 390 ? 844 : 1100,
        });
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve))
            )
        );
        await page.locator('#table').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => {
          const table = document.querySelector('#table');
          const columns = [...table.querySelectorAll('.tabulator-col')];
          const width = columns.reduce(
            (sum, column) => sum + column.getBoundingClientRect().width,
            0
          );
          return Math.abs(width - Math.max(800, table.clientWidth)) < 20;
        });
        await page.evaluate(() => window.scrollTo(0, 0));
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          ),
          `${theme}/${width}: page overflow`
        );
        const columns = await page.evaluate(() => {
          const top = document
            .querySelector('.metric-card')
            .getBoundingClientRect().top;
          return [...document.querySelectorAll('.metric-card')].filter(
            (card) => Math.abs(card.getBoundingClientRect().top - top) < 2
          ).length;
        });
        assert.equal(columns, width > 1200 ? 8 : width > 600 ? 4 : 2);
        if (width === 390)
          assert(await page.locator('.mobile-table-help').isVisible());
        const contrast = await page.evaluate(() => {
          const rgba = (value) => {
            const a = (value.match(/[\d.]+/g) || []).map(Number);
            return a.length > 2
              ? [a[0], a[1], a[2], a[3] ?? 1]
              : [255, 255, 255, 0];
          };
          const lum = (color) =>
            color
              .slice(0, 3)
              .map((v) => {
                v /= 255;
                return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
              })
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
          const background = (element) => {
            for (let n = element; n; n = n.parentElement) {
              const color = rgba(getComputedStyle(n).backgroundColor);
              if (color[3] === 1) return color;
            }
            return [255, 255, 255, 1];
          };
          const failures = [];
          let count = 0;
          for (const node of document.querySelectorAll(
            '.metric-label,.metric-percent,.metric-value,.time-cell,.count-badge,.status-pill,.toolbar label,.info-item dt,.info-item dd,#coverage,.details-button,.table-help,#visible-count,#page-title'
          )) {
            if (
              !node.getClientRects().length ||
              !node.textContent.trim() ||
              node.closest('button:disabled')
            )
              continue;
            const style = getComputedStyle(node),
              a = lum(background(node)),
              b = lum(rgba(style.color));
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            const large =
              parseFloat(style.fontSize) >= 24 ||
              (parseFloat(style.fontSize) >= 18.66 &&
                Number(style.fontWeight) >= 700);
            count++;
            if (ratio < (large ? 3 : 4.5))
              failures.push({
                text: node.textContent.trim().slice(0, 45),
                className: node.className,
                ratio: Number(ratio.toFixed(2)),
              });
          }
          return { failures, count };
        });
        assert.deepEqual(
          contrast.failures,
          [],
          `${theme}/${width}: sampled text contrast`
        );
        sampledText += contrast.count;
        await page.screenshot({
          path: path.join(output, `${theme}-${width}-after.png`),
          fullPage: true,
        });
      }
    }
    checks.push(
      'desktop/tablet/mobile layout without page overflow',
      '8 / 4 / 2 responsive metric columns',
      'sampled text contrast in both themes',
      'mobile table scrolling guidance'
    );
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.locator('.metric-card[data-status="failed"]').click();
    await page.waitForFunction(
      () =>
        document.querySelector('#status').value === 'failed' &&
        window.reportViewer.table.getRows()[0]?.isTreeExpanded()
    );
    assert.equal(
      await page
        .locator('.metric-card[data-status="failed"]')
        .getAttribute('aria-pressed'),
      'true'
    );
    await page.locator('#reset').click();
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 12
    );
    await page.fill('#search', 'Long title');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.click('#expand');
    await page.locator('.details-button').last().click();
    await page.waitForSelector('dialog[open]');
    assert(
      (await page.textContent('#detail-body')).includes('</script></textarea>')
    );
    await page.screenshot({
      path: path.join(output, 'dark-error-dialog-after.png'),
    });
    await page.keyboard.press('Escape');
    checks.push(
      'statistics filter and reveal matching file',
      'long titles, colored errors and dialog keyboard close'
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(
      await page
        .locator('.metric-card')
        .first()
        .evaluate((node) => getComputedStyle(node).transitionDuration),
      '0s'
    );
    checks.push('reduced-motion preference');
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    const result = {
      passed: true,
      reference: 'https://hazyzh.github.io/report.html',
      viewportChecks: 8,
      sampledText,
      checks,
      errors,
      requests,
    };
    fs.writeFileSync(
      path.join(output, 'design-verification.json'),
      JSON.stringify(result, null, 2)
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
