const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const output = path.resolve(__dirname, '../../html-report/verification');
const comparison = JSON.parse(
  fs.readFileSync(path.join(output, 'comparison.json'), 'utf8')
);
const url = (name) => pathToFileURL(path.join(output, name + '.html')).href;
const hash = (value) => createHash('sha256').update(value).digest('hex');
async function main() {
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium',
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1050 },
    });
    const errors = [],
      network = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) network.push(request.url());
    });
    await page.goto(url('sample'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length > 0
    );
    const diagnostics = await page.evaluate(() => ({
      roots: window.reportViewer.table.getData().length,
      scriptInjected: !!window.__INJECTED__,
      json: document.querySelector('#report-data').textContent,
    }));
    assert.equal(diagnostics.roots, 12);
    assert.equal(diagnostics.scriptInjected, false);
    assert.equal(hash(diagnostics.json), comparison.reports.sample.dataSha256);
    assert.equal(await page.title(), 'Jest test report');
    assert.equal(
      await page.locator('.status-filter-trigger, #group').count(),
      0
    );
    assert.equal(
      await page.getAttribute('#coverage', 'href'),
      './coverage/index.html'
    );
    assert((await page.textContent('#information')).includes('Max workers'));
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value) => {
            window.__copied = value;
          },
        },
      })
    );
    await page.locator('.copy-command').first().click();
    await page.waitForFunction(
      () => window.__copied === 'yarn test ./test/multipleTests.test.js'
    );
    assert(
      (
        await page.locator('.source-link').first().getAttribute('href')
      ).endsWith('/test/multipleTests.test.js')
    );
    await page.locator('.details-button').first().click();
    await page.waitForSelector('dialog[open]');
    assert.equal(await page.locator('#detail-body .suite-settings').count(), 0);
    assert(
      !(await page.locator('#detail-body').innerText()).includes(
        'Copy test command'
      )
    );
    await page.keyboard.press('Escape');
    await page.locator('.tree-button').first().click();
    assert.equal(await page.locator('.suite-settings').count(), 1);
    assert.equal(
      await page
        .locator('[data-kind="settings"]')
        .first()
        .getAttribute('data-kind'),
      'settings'
    );
    await page.locator('[aria-label="Merge level for this file"]').fill('2');
    await page.locator('[aria-label="Merge level for this file"]').press('Tab');
    await page.waitForFunction(() => {
      const children = window.reportViewer.table.getData()[0]._children;
      return (
        children[0].kind === 'settings' &&
        children[1].kind === 'group' &&
        document.querySelector('[aria-label="Merge level for this file"]')
          .value === '2'
      );
    });
    await page.locator('[data-kind="group"] .tree-button').first().click();
    await page.waitForFunction(() =>
      window.reportViewer.table
        .getRows()[0]
        .getTreeChildren()[1]
        .isTreeExpanded()
    );
    await page.check('#execution-time');
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0].duration !== 262
    );
    assert(
      await page.evaluate(() =>
        window.reportViewer.table
          .getRows()[0]
          .getTreeChildren()[1]
          .isTreeExpanded()
      )
    );
    await page.uncheck('#execution-time');
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0].duration === 262
    );
    await page.getByLabel('Merge Data', { exact: true }).uncheck();
    await page.waitForFunction(() =>
      window.reportViewer.table
        .getData()[0]
        ._children.slice(1)
        .every((row) => row.kind === 'test')
    );
    await page.getByLabel('Merge Data', { exact: true }).check();
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0]._children[1].kind === 'group'
    );
    await page.click('#reset');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 12
    );
    await page.screenshot({
      path: path.join(output, 'sample-desktop.png'),
      fullPage: true,
    });
    await page
      .getByRole('button', { name: 'Expand row', exact: true })
      .first()
      .focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() =>
      window.reportViewer.table.getRows()[0].isTreeExpanded()
    );
    await page.check('#execution-time');
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0].duration !== 262
    );
    assert(
      await page.evaluate(() =>
        window.reportViewer.table.getRows()[0].isTreeExpanded()
      )
    );
    await page.uncheck('#execution-time');
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0].duration === 262
    );
    await page
      .getByRole('button', { name: 'Collapse row', exact: true })
      .first()
      .focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(
      () => !window.reportViewer.table.getRows()[0].isTreeExpanded()
    );
    await page.click('#expand');
    assert.equal(await page.locator('.suite-settings').count(), 1);
    assert(
      await page.evaluate(() =>
        window.reportViewer.table.getRows()[0].isTreeExpanded()
      )
    );
    await page.locator('#details-title').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(output, 'sample-expanded.png') });
    await page.click('#collapse');
    assert.equal(
      await page.evaluate(() =>
        window.reportViewer.table.getRows()[0].isTreeExpanded()
      ),
      false
    );
    await page.selectOption('#filter-scope', 'tests');
    await page.selectOption('#status', 'passed');
    await page.waitForFunction(() => {
      const collect = (rows) =>
        rows.flatMap((row) =>
          row.kind === 'test' ? [row] : collect(row._children || [])
        );
      const tests = collect(window.reportViewer.table.getData());
      return (
        tests.length === window.realData.numPassedTests &&
        tests.every((test) => test.status === 'passed')
      );
    });
    await page.selectOption('#status', 'todo');
    await page.waitForFunction(
      () =>
        window.reportViewer.table
          .getData()
          .reduce((count, row) => count + row.count, 0) ===
        window.realData.numTodoTests
    );
    await page.selectOption('#filter-scope', 'files');
    await page.selectOption('#status', 'failed');
    await page.waitForFunction(() =>
      window.reportViewer.table
        .getData()
        .every((row) => row.status === 'failed')
    );
    await page.fill('#search', 'Long title');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.click('#expand');
    await page.locator('.tabulator-row .details-button').last().click();
    await page.waitForSelector('dialog[open]');
    assert(
      (await page.textContent('#detail-body')).includes('</script></textarea>')
    );
    assert(
      (await page.locator('#detail-body .ansi-log span').count()) > 0,
      'ANSI error colors should render'
    );
    assert.equal(await page.evaluate(() => !!window.__INJECTED__), false);
    await page.keyboard.press('Escape');
    await page.click('#reset');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 12
    );
    const wallTime = await page.evaluate(
      () => window.reportViewer.table.getData()[0].duration
    );
    await page.check('#execution-time');
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0].duration !== 262
    );
    assert.notEqual(
      await page.evaluate(
        () => window.reportViewer.table.getData()[0].duration
      ),
      wallTime
    );
    await page.uncheck('#execution-time');
    await page.waitForFunction(
      () => window.reportViewer.table.getData()[0].duration === 262
    );
    const allBars = await page.locator('#suite-chart rect').count();
    const firstHandle = await page.locator('#chart-from').boundingBox();
    const lastHandle = await page.locator('#chart-to').boundingBox();
    assert.equal(firstHandle.x, lastHandle.x);
    assert.equal(firstHandle.width, lastHandle.width);
    await page.locator('#chart-from').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#chart-from').inputValue(), '2');
    assert.equal(await page.locator('#suite-chart rect').count(), allBars - 1);
    await page.keyboard.press('Home');
    await page.locator('#chart-to').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('#suite-chart rect').count(), allBars - 1);
    await page.keyboard.press('End');
    await page.evaluate(() => {
      const input = document.querySelector('#chart-to');
      input.value = '3';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.equal(await page.locator('#suite-chart rect').count(), 3);
    assert(allBars > 3);
    await page.locator('#suite-chart').scrollIntoViewIfNeeded();
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    await page.locator('#suite-chart rect').first().hover();
    await page.waitForSelector('#chart-tooltip:not([hidden])');
    assert(
      (await page.textContent('#chart-tooltip')).includes('Test duration ratio')
    );
    await page.locator('#suite-chart rect').first().click();
    await page.waitForFunction(() =>
      window.reportViewer.table.getRows().some((row) => row.isTreeExpanded())
    );
    await page.locator('#timing-ratio [role="button"]').first().focus();
    await page.keyboard.press('Enter');
    await page.selectOption('#status', 'noPass');
    await page.waitForFunction(() =>
      window.reportViewer.table
        .getData()
        .every((row) => row.status === 'failed' || row.status === 'skipped')
    );
    await page.selectOption('#status', 'execError');
    await page.waitForFunction(
      () =>
        window.reportViewer.table.getData().length === 1 &&
        window.reportViewer.table.getData()[0].count === 0
    );
    await page.locator('.details-button').first().click();
    assert((await page.textContent('#detail-body')).length > 0);
    await page.keyboard.press('Escape');
    await page.click('#reset');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 12
    );
    await page.fill('#search', 'no-matching-prototype-test-xyz');
    await page.waitForFunction(() => !document.querySelector('#empty').hidden);
    assert.equal(
      await page.evaluate(() => window.reportViewer.table.getData().length),
      0
    );
    await page.click('#reset');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 12
    );
    await page.fill('#search', 'Successful image attachment');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.click('#expand');
    await page.locator('.tabulator-row .details-button').last().click();
    await page.waitForFunction(
      () => document.querySelector('#detail-body img')?.naturalWidth > 0
    );
    await page.waitForFunction(
      () => document.querySelector('#detail-body video')?.readyState >= 1
    );
    assert.equal(await page.locator('#detail-body a[download]').count(), 3);
    await page.screenshot({
      path: path.join(output, 'attachments.png'),
      fullPage: true,
    });
    await page.click('#close-dialog');
    await page.click('#reset');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 12
    );
    await page.click('.tabulator-col[tabulator-field="duration"]');
    await page.waitForFunction(
      () => window.reportViewer.table.getSorters().length > 0
    );
    assert(
      await page.evaluate(() => {
        const values = window.reportViewer.table
          .getRows('active')
          .map((row) => row.getData().duration);
        return (
          values.every((v, i) => !i || values[i - 1] <= v) ||
          values.every((v, i) => !i || values[i - 1] >= v)
        );
      })
    );
    await page.locator('#additional-insights > summary').click();
    await page.locator('#slowest button').first().click();
    await page.waitForFunction(() =>
      window.reportViewer.table.getRows().some((row) => row.isTreeExpanded())
    );
    await page.click('#theme');
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');
    await page.screenshot({
      path: path.join(output, 'sample-dark.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(output, 'sample-mobile.png'),
      fullPage: true,
    });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    );
    await page.setViewportSize({ width: 1440, height: 1050 });
    const stressStart = Date.now();
    await page.goto(url('stress'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 100
    );
    const stressReadyMs = Date.now() - stressStart;
    const expansionStart = Date.now();
    await page.click('#expand');
    await page.waitForFunction(() =>
      window.reportViewer.table.getRows().every((row) => row.isTreeExpanded())
    );
    const stressExpandMs = Date.now() - expansionStart;
    assert(
      stressExpandMs < 5000,
      `10,000-test expansion took ${stressExpandMs}ms; expected under 5s`
    );
    const renderedRows = await page.locator('.tabulator-row').count();
    assert(
      renderedRows < 1000,
      `Expected virtualized DOM, got ${renderedRows} rows`
    );
    assert.equal(
      await page.evaluate(() => {
        const count = (rows) =>
          rows.reduce(
            (sum, row) =>
              sum +
              (row.getData().kind === 'test'
                ? 1
                : count(row.getTreeChildren())),
            0
          );
        return count(window.reportViewer.table.getRows());
      }),
      10000
    );
    assert(
      await page.evaluate(() => {
        const expanded = (rows) =>
          rows.every(
            (row) =>
              !row.getTreeChildren().length ||
              (row.isTreeExpanded() && expanded(row.getTreeChildren()))
          );
        return expanded(window.reportViewer.table.getRows());
      })
    );
    const collapseStart = Date.now();
    await page.click('#collapse');
    await page.waitForFunction(() =>
      window.reportViewer.table.getRows().every((row) => !row.isTreeExpanded())
    );
    const stressCollapseMs = Date.now() - collapseStart;
    assert(
      stressCollapseMs < 5000,
      `10,000-test collapse took ${stressCollapseMs}ms; expected under 5s`
    );
    await page.fill('#search', 'service-099');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.screenshot({
      path: path.join(output, 'stress-filtered.png'),
      fullPage: true,
    });
    assert.equal(await page.evaluate(() => !!window.__INJECTED__), false);
    assert.equal(
      hash(await page.textContent('#report-data')),
      comparison.reports.stress.dataSha256
    );
    await page.goto(url('configured'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 12
    );
    assert.equal(await page.title(), 'Release verification · 中文');
    assert.equal(await page.getAttribute('html', 'data-theme'), 'dark');
    assert.equal(await page.locator('#project-link').isVisible(), false);
    assert(
      await page.evaluate(
        () => document.querySelector('#logo').naturalWidth > 0
      )
    );
    assert.equal(
      await page
        .locator('[aria-label="Merge level for this file"]')
        .first()
        .inputValue(),
      '2'
    );
    assert(
      await page.evaluate(() =>
        window.reportViewer.table.getRows()[0].isTreeExpanded()
      )
    );
    assert.equal(
      await page.locator('#information a').textContent(),
      'Build 123'
    );
    await page.fill('#search', 'Long title');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.locator('.details-button').first().click();
    assert(
      (await page.textContent('#detail-body')).includes(
        'Fixture console log: <b>literal text</b>'
      )
    );
    assert((await page.textContent('#detail-body')).includes('prototype'));
    await page.keyboard.press('Escape');
    await page.screenshot({
      path: path.join(output, 'configured.png'),
      fullPage: true,
    });
    await page.click('#back-top');
    await page.waitForFunction(() => scrollY < 20);
    await page.goto(url('filtered'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length > 0
    );
    assert(
      await page.evaluate(() =>
        window.reportViewer.table
          .getData()
          .every((row) =>
            row._children.every((child) => child.kind !== 'group')
          )
      )
    );
    assert(
      await page.evaluate(() => {
        const rows = window.reportViewer.table.getData();
        return rows.every(
          (row) =>
            row.suite.failureMessage &&
            row.suite.testResults.every(
              (test) => !['pending', 'skipped'].includes(test.status)
            )
        );
      })
    );
    await page.goto(url('empty'));
    await page.waitForFunction(() =>
      document.querySelector('#visible-count').textContent.includes('0 / 0')
    );
    assert(await page.locator('#empty').isVisible());
    assert.equal(await page.locator('#chart-from').isDisabled(), true);
    assert(!(await page.locator('main').innerText()).includes('NaN'));
    await page.goto(url('safety'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length > 0
    );
    assert.equal(
      await page.locator('#information b').textContent(),
      'Legacy HTML'
    );
    assert.equal(
      await page.locator('#information .legacy-custom-info td').textContent(),
      'Build 123'
    );
    assert(
      await page
        .locator('#information .legacy-custom-info')
        .getAttribute('style')
    );
    await page.waitForFunction(
      () => document.querySelector('#information img')?.naturalWidth === 960
    );
    assert.equal(await page.locator('#information script').count(), 1);
    assert.equal(
      await page.evaluate(() => !!window.__CUSTOM_INFOS_SCRIPT__),
      false
    );
    await page
      .getByRole('button', { name: 'Custom action', exact: true })
      .click();
    assert.equal(
      await page.evaluate(() => window.__CUSTOM_INFOS_CLICKED__),
      true
    );
    assert.equal(await page.locator('a.source-link').count(), 0);
    assert.equal(await page.evaluate(() => !!window.__INJECTED__), false);
    await page.goto(url('external'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 12
    );
    assert.equal(await page.title(), 'Jest test report');
    assert.equal(await page.locator('script[src]').count(), 2);
    await page.locator('.details-button').first().click();
    await page.waitForSelector('dialog[open]');
    await page.keyboard.press('Escape');
    await page.screenshot({
      path: path.join(output, 'external.png'),
      fullPage: true,
    });
    await page.goto(url('obsolete'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 1
    );
    assert.equal(await page.locator('#snapshot-notice').isVisible(), true);
    assert.equal(await page.textContent('.pass-rate-value'), '100.0%');
    assert.equal(await page.evaluate(() => window.realData.numFailedTests), 0);
    assert.equal(
      await page.evaluate(() => window.reportViewer.table.getData()[0].count),
      1
    );
    await page.click('#expand');
    await page.waitForSelector('[data-kind="snapshot"]');
    assert.equal(await page.locator('[data-kind="test"]').count(), 1);
    const snapshotRow = page.locator('[data-kind="snapshot"]');
    assert((await snapshotRow.textContent()).includes('Snapshot error'));
    assert((await snapshotRow.innerText()).includes('—'));
    await snapshotRow.locator('.details-button').click();
    await page.waitForSelector('dialog[open]');
    assert(
      (await page.textContent('#detail-body')).includes(
        'removed snapshot </script><b>literal</b> 1'
      )
    );
    assert.equal(
      await page.locator('#detail-body b, #detail-body script').count(),
      0
    );
    await page.keyboard.press('Escape');
    await page.locator('[data-kind="suite"] .details-button').click();
    assert(
      (await page.textContent('#detail-body')).includes('Obsolete snapshots')
    );
    await page.keyboard.press('Escape');
    for (const scope of ['files', 'tests']) {
      await page.selectOption('#filter-scope', scope);
      await page.selectOption('#status', 'failed');
      await page.waitForSelector('[data-kind="snapshot"]');
      assert.equal(await snapshotRow.count(), 1);
      if (scope === 'tests')
        assert.equal(await page.locator('[data-kind="test"]').count(), 0);
      await page.selectOption('#status', 'execError');
      await page.waitForFunction(
        () => window.reportViewer.table.getData().length === 0
      );
      await page.selectOption('#status', 'all');
    }
    await page.fill('#search', 'removed snapshot');
    await page.waitForFunction(() => {
      const rows = window.reportViewer.table.getData();
      return (
        rows.length === 1 &&
        rows[0]._children.length === 1 &&
        rows[0]._children[0].kind === 'snapshot'
      );
    });
    await page.waitForSelector('[data-kind="snapshot"]');
    assert.equal(await page.locator('[data-kind="test"]').count(), 0);
    await page.click('#snapshot-details');
    assert.equal(
      await page.textContent('#detail-title'),
      'Obsolete snapshot issues'
    );
    assert(
      (await page.textContent('#detail-body')).includes(
        'removed snapshot </script><b>literal</b> 1'
      )
    );
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.locator('#snapshot-details').isVisible());
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    );
    await page.screenshot({
      path: path.join(output, 'obsolete-mobile.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1050 });
    await page.goto(url('updated'));
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 1
    );
    assert.equal(await page.locator('#snapshot-notice').isVisible(), false);
    await page.click('#expand');
    assert.equal(await page.locator('[data-kind="snapshot"]').count(), 0);
    await page.goto(url('orphaned'));
    await page.waitForFunction(() => !!window.reportViewer);
    assert.equal(await page.locator('#snapshot-notice').isVisible(), true);
    assert.equal(
      await page.evaluate(() => window.reportViewer.table.getData().length),
      0
    );
    await page.click('#snapshot-details');
    assert(
      (await page.textContent('#detail-body')).includes('removed.test.js.snap')
    );
    await page.keyboard.press('Escape');
    for (const name of ['sample', 'stress', 'configured', 'filtered']) {
      await page.goto(url(name));
      await page.waitForFunction(
        () => window.reportViewer?.table.getData().length > 0
      );
      assert.equal(
        hash(await page.textContent('#report-data')),
        comparison.reports[name].dataSha256
      );
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    const result = {
      passed: true,
      checks: [
        'generated report data hashes',
        'file:// without HTTP requests',
        'tree expand/collapse by mouse and keyboard',
        'status filter including not-passed and execution errors',
        'search and empty state',
        'per-file grouping for more than eight tests, in the first expanded row',
        'numeric sorting',
        'file navigation',
        'shared detail dialog and Escape',
        'inline image/video playback metadata/generic file download',
        'literal hostile text and ANSI colors',
        'suite console type and origin',
        'pageTitle/logo/hideIcon/darkTheme/expand/dataMergeLevel/customInfos',
        'coverage and source links',
        'copy runnable test command',
        'wall vs execution time',
        'SVG bar/pie/tooltip/duration ratio and range selection',
        'back to top',
        '390px viewport',
        '10000-test virtual rendering',
        'filtered output and merge disabled',
        'zero tests',
        'obsolete and orphaned snapshots, filters, literal details, updated snapshots and mobile notice',
        'legacy custom HTML, styles, images and event attributes; protected source links',
        'legacy inlineSource=false resource loading',
      ],
      stressReadyMs,
      stressExpandMs,
      stressCollapseMs,
      renderedRowsAfterExpand: renderedRows,
      consoleErrors: errors,
      networkRequests: network,
    };
    fs.writeFileSync(
      path.join(output, 'verification.json'),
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
