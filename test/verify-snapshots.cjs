const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'jhr-snapshots-'));
const checks = [];
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !key.startsWith('JEST_HTML_REPORTERS_')
  )
);
env.JEST_HTML_REPORTERS_TEMP_DIR_PATH = path.join(temp, 'worker-temp');
function run(args, options = {}) {
  const config = {
    rootDir: temp,
    testMatch: ['<rootDir>/snapshot.spec.js'],
    transform: {},
    testEnvironment: 'node',
    reporters: [
      'default',
      [
        path.join(root, 'index.js'),
        {
          publicPath: temp,
          filename: 'report.html',
          openReport: false,
          inlineSource: true,
          ...options,
        },
      ],
    ],
  };
  const result = spawnSync(
    process.execPath,
    [
      path.join(root, 'node_modules/jest/bin/jest.js'),
      '--config',
      JSON.stringify(config),
      '--runInBand',
      ...args,
    ],
    { encoding: 'utf8', timeout: 30000, env }
  );
  assert.ifError(result.error);
  assert.equal(result.signal, null, result.stderr);
  return result;
}
function readReport(inlineSource) {
  const html = fs.readFileSync(path.join(temp, 'report.html'), 'utf8');
  if (inlineSource)
    return JSON.parse(
      html.match(
        /<script type="application\/json" id="report-data">([\s\S]*?)<\/script>/
      )[1]
    );
  const resource = 'jest-html-reporters-attach/report/result.js';
  const js = fs.readFileSync(path.resolve(temp, resource), 'utf8');
  return JSON.parse(js.slice(js.indexOf('(') + 1, js.lastIndexOf(')')));
}
try {
  fs.writeFileSync(
    path.join(temp, 'snapshot.spec.js'),
    "test('current snapshot', () => expect({ value: 1 }).toMatchSnapshot());\n"
  );
  const initial = run(['--updateSnapshot']);
  assert.equal(initial.status, 0, initial.stderr);
  fs.appendFileSync(
    path.join(temp, '__snapshots__/snapshot.spec.js.snap'),
    '\nexports[`removed test 1`] = `"obsolete"`;\n'
  );
  for (const inlineSource of [true, false]) {
    fs.rmSync(path.join(temp, 'report.html'), { force: true });
    const failed = run(['--ci'], { inlineSource, failureMessageOnly: 2 });
    assert.equal(failed.status, 1, failed.stderr);
    const report = readReport(inlineSource);
    assert.equal(report.success, false);
    assert.equal(report.snapshot.failure, true);
    assert.equal(report.obsoleteSnapshotFailure, true);
    assert.equal(report.numPassedTests, 1);
    assert.equal(report.numFailedTests, 0);
    assert.equal(report.numRuntimeErrorTestSuites, 0);
    assert.deepEqual(report.testResults[0].obsoleteSnapshots, [
      'removed test 1',
    ]);
    checks.push(
      `real Jest obsolete snapshot, failureMessageOnly=2, inlineSource=${inlineSource}`
    );
  }
  const updated = run(['--updateSnapshot']);
  assert.equal(updated.status, 0, updated.stderr);
  assert.equal(readReport(true).obsoleteSnapshotFailure, false);
  checks.push('updating obsolete snapshots clears the failure');
  fs.writeFileSync(
    path.join(temp, '__snapshots__/removed.spec.js.snap'),
    '// Jest Snapshot v1, https://jestjs.io/docs/snapshot-testing\n\nexports[`removed 1`] = `"obsolete"`;\n'
  );
  const orphaned = run(['--ci'], { failureMessageOnly: 2 });
  assert.equal(orphaned.status, 1, orphaned.stderr);
  const report = readReport(true);
  assert.equal(report.obsoleteSnapshotFailure, true);
  assert.equal(report.snapshot.filesRemoved, 1);
  assert.equal(report.testResults.length, 0);
  assert(report.snapshot.filesRemovedList[0].endsWith('removed.spec.js.snap'));
  checks.push('orphaned snapshot files still generate a failure-only report');
  const cleaned = run(['--updateSnapshot']);
  assert.equal(cleaned.status, 0, cleaned.stderr);
  assert.equal(readReport(true).obsoleteSnapshotFailure, false);
  checks.push('updating orphaned snapshots does not produce a false error');
  const output = path.join(root, 'html-report/verification');
  fs.mkdirSync(output, { recursive: true });
  const result = { passed: true, checks };
  fs.writeFileSync(
    path.join(output, 'snapshot-verification.json'),
    JSON.stringify(result, null, 2)
  );
  console.log(JSON.stringify(result, null, 2));
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
