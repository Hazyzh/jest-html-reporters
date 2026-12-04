'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { renderReport } = require('../report-data.js');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'html-report/public-demo');
fs.mkdirSync(output, { recursive: true });
// Use an isolated helper directory so demo generation cannot interfere with tests.
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !key.startsWith('JEST_HTML_REPORTERS_')
  )
);
env.JEST_HTML_REPORTERS_TEMP_DIR_PATH = path.join(output, 'helper-temp');
fs.rmSync(path.join(output, 'raw.html'), { force: true });
const run = spawnSync(
  process.execPath,
  [
    require.resolve('jest/bin/jest'),
    '--config',
    path.join(root, 'examples/demo/jest.config.cjs'),
    '--runInBand',
    '--ci',
  ],
  { cwd: root, env, encoding: 'utf8', timeout: 60000 }
);
process.stdout.write(run.stdout || '');
process.stderr.write(run.stderr || '');
assert.ifError(run.error);
assert.equal(
  run.status,
  1,
  'The demo contains intentional assertion, setup and snapshot failures'
);
const html = fs.readFileSync(path.join(output, 'raw.html'), 'utf8');
const raw = JSON.parse(
  html.match(
    /<script type="application\/json" id="report-data">([\s\S]*?)<\/script>/
  )[1]
);
assert.equal(raw.numPassedTests, 62);
assert.equal(raw.numFailedTests, 2);
assert.equal(raw.numPendingTests, 4);
assert.equal(raw.numTodoTests, 4);
assert.equal(raw.numTotalTests, 72);
assert.equal(raw.numTotalTestSuites, 11);
assert.equal(raw.numRuntimeErrorTestSuites, 1);
assert.equal(raw.obsoleteSnapshotFailure, true);
// Rewrite filesystem paths in values and mapping keys, including error stacks.
// The public example must not expose the developer's local home directory.
const data = JSON.parse(
  JSON.stringify(raw).split(root).join('/workspace/jest-html-reporters')
);
const template = fs.readFileSync(
  path.join(root, 'dist/singleFile.html'),
  'utf8'
);
const publicHtml = renderReport(template, data);
assert(!publicHtml.includes('/Users/'));
assert(!publicHtml.includes('/* REPORT_DATA */'));
fs.writeFileSync(path.join(output, 'report.html'), publicHtml);
console.log(
  `Public 4.0.0 demo: ${path.join(output, 'report.html')} (${Buffer.byteLength(publicHtml)} bytes)`
);
