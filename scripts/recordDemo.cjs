const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'html-report/public-demo');
async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : { channel: 'chromium' }),
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: {
      dir: path.join(output, 'recordings'),
      size: { width: 1280, height: 720 },
    },
  });
  const page = await context.newPage();
  const video = page.video();
  const errors = [],
    requests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) requests.push(request.url());
  });
  const hold = (ms) => page.waitForTimeout(ms); // Deliberate pauses for the README recording.
  async function openTest(title) {
    await page.selectOption('#status', 'all');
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
    await page.locator('[data-kind="test"] .details-button').click();
    await page.waitForSelector('dialog[open]');
  }
  try {
    await page.goto(pathToFileURL(path.join(output, 'report.html')).href);
    await page.waitForFunction(
      () => window.reportViewer?.table.getData().length === 11
    );
    assert.equal(await page.evaluate(() => window.realData.numTotalTests), 72);
    await hold(1800);
    await page
      .locator('.details-section')
      .evaluate((node) =>
        node.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    await hold(1600);
    await page.fill('#search', 'checkout.spec.cjs');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.click('#expand');
    await page.waitForSelector('.suite-settings');
    await hold(1800);
    await page.fill('#search', '');
    await page.selectOption('#filter-scope', 'tests');
    await page.selectOption('#status', 'failed');
    await hold(1400);
    await openTest('intentional demo failure: unexpected checkout total');
    assert((await page.textContent('#detail-body')).includes('32.99'));
    await hold(2200);
    await page.keyboard.press('Escape');
    await openTest('successful checkout with screenshot and structured log');
    await page.waitForFunction(
      () => document.querySelector('#detail-body img')?.naturalWidth > 0
    );
    await page.locator('#detail-body img').scrollIntoViewIfNeeded();
    await hold(2400);
    await page.keyboard.press('Escape');
    await openTest('shows structured messages and multiple log entries');
    assert((await page.textContent('#detail-body')).includes('authorization'));
    await hold(1800);
    await page.keyboard.press('Escape');
    await page.fill('#search', 'console.spec.cjs');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.locator('[data-kind="suite"] .details-button').click();
    assert(
      (await page.textContent('#detail-body')).includes(
        'Inventory cache expired'
      )
    );
    await hold(1600);
    await page.keyboard.press('Escape');
    await openTest('plays an inline video attachment');
    await page.waitForFunction(
      () => document.querySelector('#detail-body video')?.readyState >= 1
    );
    await page.locator('#detail-body video').evaluate((video) => video.play());
    await hold(2200);
    await page.keyboard.press('Escape');
    await openTest('downloads a text attachment');
    assert(
      await page
        .getByRole('link', { name: 'Download attachment' })
        .getAttribute('download')
    );
    await hold(1000);
    await page.keyboard.press('Escape');
    await openTest('keeps remote media as an explicit link');
    assert.equal(await page.locator('#detail-body img').count(), 0);
    assert(
      (
        await page
          .getByRole('link', { name: 'Open attachment' })
          .getAttribute('href')
      ).startsWith('https://raw.githubusercontent.com/')
    );
    await page.keyboard.press('Escape');
    await page.click('#reset');
    await page.selectOption('#status', 'execError');
    await page.waitForFunction(
      () => window.reportViewer.table.getData().length === 1
    );
    await page.locator('[data-kind="suite"] .details-button').click();
    assert((await page.textContent('#detail-body')).includes('DATABASE_URL'));
    await hold(1600);
    await page.keyboard.press('Escape');
    await page.click('#snapshot-details');
    assert(
      (await page.textContent('#detail-body')).includes('removed assertion')
    );
    await hold(1700);
    await page.keyboard.press('Escape');
    await page.click('#reset');
    await page.click('#theme');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await hold(1800);
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    fs.writeFileSync(
      path.join(output, 'expanded-verification.json'),
      JSON.stringify(
        {
          passed: true,
          files: 11,
          cases: 72,
          checks: [
            'nested groups',
            'status filtering',
            'assertion errors',
            'screenshots',
            'structured logs',
            'video playback',
            'downloadable CSV',
            'remote media link without requests',
            'suite execution error',
            'obsolete snapshots',
            'dark theme',
          ],
          errors,
          requests,
        },
        null,
        2
      )
    );
  } finally {
    await context.close();
    await browser.close();
  }
  const input = await video.path();
  const ffmpeg = process.env.FFMPEG_PATH || 'ffmpeg';
  // Some installed Chrome builds pad the screencast with empty gray rows.
  // Inspect a frame and remove only that uniform padding, preserving UI content.
  const width = 1280,
    height = 720;
  const frame = execFileSync(
    ffmpeg,
    [
      '-loglevel',
      'error',
      '-i',
      input,
      '-ss',
      '0.5',
      '-frames:v',
      '1',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      'pipe:1',
    ],
    { maxBuffer: width * height * 4 }
  );
  const padding = [...frame.subarray(-3)];
  let contentHeight = height;
  if (padding.every((value) => Math.abs(value - 128) <= 4)) {
    for (; contentHeight > height / 2; contentHeight--) {
      let uniform = true;
      for (let x = 0; x < width; x += 16) {
        const index = ((contentHeight - 1) * width + x) * 3;
        if (
          padding.some(
            (value, channel) => Math.abs(value - frame[index + channel]) > 4
          )
        ) {
          uniform = false;
          break;
        }
      }
      if (!uniform) break;
    }
  }
  if (contentHeight <= height / 2) contentHeight = height;
  execFileSync(ffmpeg, [
    '-y',
    '-loglevel',
    'error',
    '-i',
    input,
    '-filter_complex',
    `[0:v]crop=${width}:${contentHeight},fps=6,mpdecimate,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`,
    '-fps_mode',
    'vfr',
    '-loop',
    '0',
    path.join(root, 'readmeStatic/show.gif'),
  ]);
  console.log(
    `Recorded real browser interactions: ${fs.statSync(path.join(root, 'readmeStatic/show.gif')).size} byte GIF`
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
