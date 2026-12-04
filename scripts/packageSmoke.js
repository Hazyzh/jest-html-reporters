const assert = require('assert');
const fs = require('fs');
const path = require('path');
const packageRoot = process.argv[2],
  output = process.argv[3];
const Reporter = require(packageRoot);
const helper = require(path.join(packageRoot, 'helper.js'));
const dataPath = path.join(output, 'example.test.js');
const context = {
  [Symbol('jest-state')]: {
    state: { testPath: dataPath, currentTestName: 'package smoke' },
    matchers: {},
  },
};
const input = {
  startTime: Date.now(),
  success: true,
  numTotalTests: 1,
  numTotalTestSuites: 1,
  numPassedTests: 1,
  numFailedTests: 0,
  numPendingTests: 0,
  numTodoTests: 0,
  numPassedTestSuites: 1,
  numFailedTestSuites: 0,
  numPendingTestSuites: 0,
  numRuntimeErrorTestSuites: 0,
  testResults: [
    {
      testFilePath: dataPath,
      perfStats: { start: 1, end: 2 },
      numPassingTests: 1,
      numFailingTests: 0,
      numPendingTests: 0,
      numTodoTests: 0,
      testResults: [
        {
          title: 'package smoke',
          fullName: 'package smoke',
          ancestorTitles: [],
          status: 'passed',
          duration: 1,
          failureMessages: [],
        },
      ],
    },
  ],
};
(async () => {
  for (const inlineSource of [true, false]) {
    const filename = inlineSource ? 'single.html' : 'external.html';
    const reporter = new Reporter(
      { rootDir: output, maxWorkers: 1, collectCoverage: false },
      {
        publicPath: output,
        filename,
        inlineSource,
        openReport: false,
        includeConsoleLog: true,
      }
    );
    await helper.addMsg({ message: 'Packed helper message', context });
    await helper.addAttach({
      attach: Buffer.from('Packed attachment'),
      description: 'Packed helper file',
      bufferFormat: 'txt',
      fileCustomName: 'artifact',
      context,
    });
    await reporter.onTestResult(
      {},
      {
        testFilePath: dataPath,
        console: [
          { type: 'log', message: 'Packed console', origin: 'smoke.js:1' },
        ],
      }
    );
    await reporter.onRunComplete(new Set(), input);
    const html = fs.readFileSync(path.join(output, filename), 'utf8');
    assert(html.includes('id="details-title"'));
    assert(
      require(path.join(packageRoot, 'package.json')).version ===
        require('../package.json').version
    );
    if (inlineSource) {
      assert(html.includes(require('../package.json').version));
      assert(html.includes('The MIT License'));
      assert(html.includes('Oli Folkerd'));
      assert(!/<script[^>]+src=/.test(html));
      assert(html.includes('data:text/plain;base64,'));
      assert(html.includes('Packed helper message'));
    } else {
      assert(!html.includes('<<<JEST-HTML-REPLACE-PLACEHOLDER>>>'));
      const directory = path.join(
        output,
        'jest-html-reporters-attach/external'
      );
      for (const name of ['index.js', 'result.js', 'artifact.txt'])
        assert(fs.existsSync(path.join(directory, name)));
      assert(
        fs
          .readFileSync(path.join(directory, 'result.js'), 'utf8')
          .includes('Packed helper message')
      );
    }
  }
  console.log(
    'Packed entry and helper APIs work in both output modes with runtime dependencies only.'
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
