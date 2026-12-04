const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'jhr-standalone-'));
const oldEnv = { ...process.env };
for (const key of Object.keys(process.env))
  if (key.startsWith('JEST_HTML_REPORTERS_')) delete process.env[key];
process.env.JEST_HTML_REPORTERS_TEMP_DIR_PATH = path.join(temp, 'worker-temp');
const {
  resolveOptions,
  prepareReport,
  writeReport,
  serialize,
  recount,
  openIfRequested,
} = require('../report-data.js');
const { sample } = require('./fixtures/report.cjs')();
const output = path.resolve(__dirname, '../html-report/verification');
const checks = [];
async function main() {
  try {
    const original = JSON.stringify(sample);
    const normalized = resolveOptions(
      {
        ...sample._reporterOptions,
        expand: 'false',
        darkTheme: 'true',
        dataMergeLevel: '3',
        failureMessageOnly: '2',
        inlineSource: false,
        customInfos: '{"Build":"123"}',
        publicPath: '<rootDir>/reports',
      },
      temp
    );
    assert.equal(normalized.expand, false);
    assert.equal(normalized.darkTheme, true);
    assert.equal(normalized.dataMergeLevel, 3);
    assert.equal(normalized.failureMessageOnly, 2);
    assert.equal(normalized.inlineSource, false);
    assert.equal(normalized.publicPath, path.join(temp, 'reports'));
    assert.deepEqual(normalized.customInfos, [
      { title: 'Build', value: '123' },
    ]);
    assert.throws(
      () => resolveOptions({ filename: '../escape.html' }),
      /filename/
    );
    assert.throws(
      () => resolveOptions({ filename: '..\\escape.html' }),
      /filename/
    );
    assert.throws(
      () => resolveOptions({ customInfos: 'broken' }),
      /customInfos/
    );
    assert.throws(
      () => resolveOptions({ dataMergeLevel: 11 }),
      /dataMergeLevel/
    );
    checks.push('typed options and filename validation');
    const env = {
      JEST_HTML_REPORTERS_PUBLIC_PATH: '<rootDir>/env-output',
      JEST_HTML_REPORTERS_FILE_NAME: 'env.html',
      JEST_HTML_REPORTERS_EXPAND: 'false',
      JEST_HTML_REPORTERS_PAGE_TITLE: 'Environment title',
      JEST_HTML_REPORTERS_LOGO_IMG_PATH: 'logo.png',
      JEST_HTML_REPORTERS_HIDE_ICON: 'true',
      JEST_HTML_REPORTERS_CUSTOM_INFOS: '{"Environment":"ci"}',
      JEST_HTML_REPORTERS_TEST_COMMAND: 'npm test -- ',
      JEST_HTML_REPORTERS_OPEN_REPORT: 'false',
      JEST_HTML_REPORTERS_FAILURE_MESSAGE_ONLY: '1',
      JEST_HTML_REPORTERS_ENABLE_MERGE_DATA: 'true',
      JEST_HTML_REPORTERS_DATA_MERGE_LEVEL: '4',
      JEST_HTML_REPORTERS_INLINE_SOURCE: 'false',
      JEST_HTML_REPORTERS_URL_FOR_TEST_FILES: 'https://example.com/source',
      JEST_HTML_REPORTERS_DARK_THEME: 'false',
      JEST_HTML_REPORTERS_INCLUDE_CONSOLE_LOG: 'true',
      JEST_HTML_REPORTERS_STRIP_SKIPPED_TEST: 'true',
    };
    Object.assign(process.env, env);
    const fromEnv = resolveOptions(
      { ...sample._reporterOptions, pageTitle: 'ignored' },
      temp
    );
    assert.equal(fromEnv.pageTitle, 'Environment title');
    assert.equal(fromEnv.filename, 'env.html');
    assert.equal(fromEnv.publicPath, path.join(temp, 'env-output'));
    assert.equal(fromEnv.expand, false);
    assert.equal(fromEnv.hideIcon, true);
    assert.equal(fromEnv.logoImgPath, 'logo.png');
    assert.equal(fromEnv.testCommand, 'npm test -- ');
    assert.equal(fromEnv.openReport, false);
    assert.equal(fromEnv.failureMessageOnly, 1);
    assert.equal(fromEnv.enableMergeData, true);
    assert.equal(fromEnv.dataMergeLevel, 4);
    assert.equal(fromEnv.inlineSource, false);
    assert.equal(fromEnv.urlForTestFiles, 'https://example.com/source');
    assert.equal(fromEnv.darkTheme, false);
    assert.equal(fromEnv.includeConsoleLog, true);
    assert.equal(fromEnv.stripSkippedTest, true);
    assert.deepEqual(fromEnv.customInfos, [
      { title: 'Environment', value: 'ci' },
    ]);
    for (const key of Object.keys(env)) delete process.env[key];
    checks.push(
      'all documented environment variables override reporter options'
    );
    const failed = prepareReport(sample, { failureMessageOnly: 1 }, temp);
    assert(failed.testResults.every((suite) => suite.failureMessage));
    assert.equal(failed.numTotalTests, sample.numTotalTests);
    const noFailures = {
      ...sample,
      testResults: sample.testResults.filter((suite) => !suite.failureMessage),
    };
    assert.equal(
      prepareReport(noFailures, { failureMessageOnly: 2 }, temp),
      null
    );
    const suppressed = path.join(temp, 'suppressed.html');
    fs.writeFileSync(suppressed, 'stale report');
    const result = writeReport(noFailures, {
      failureMessageOnly: 2,
      publicPath: temp,
      filename: 'suppressed.html',
    });
    assert.equal(result.created, false);
    assert(!fs.existsSync(suppressed));
    checks.push('failureMessageOnly modes 0/1/2 and stale report removal');
    const skip = JSON.parse(original);
    skip.testResults[0].testResults.push({
      ...skip.testResults[0].testResults[0],
      status: 'skipped',
    });
    recount(skip);
    const stripped = prepareReport(skip, { stripSkippedTest: true }, temp);
    assert(
      stripped.testResults.every((suite) =>
        suite.testResults.every(
          (test) => !['pending', 'skipped'].includes(test.status)
        )
      )
    );
    assert.equal(stripped.numPendingTests, 0);
    assert.equal(stripped.numPendingTestSuites, 0);
    assert.equal(
      stripped.numTotalTests,
      stripped.testResults.reduce(
        (sum, suite) => sum + suite.testResults.length,
        0
      )
    );
    assert(stripped.testResults.some((suite) => suite.testExecError));
    checks.push(
      'stripSkippedTest recounts totals and preserves execution errors'
    );
    assert.deepEqual(
      prepareReport(sample, { includeConsoleLog: false }, temp).logInfoMapping,
      {}
    );
    assert(
      Object.keys(
        prepareReport(sample, { includeConsoleLog: true }, temp).logInfoMapping
      ).length
    );
    assert.equal(JSON.stringify(sample), original);
    checks.push('console inclusion and immutable input');
    fs.writeFileSync(
      path.join(temp, 'logo.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="#287fba"/></svg>'
    );
    fs.writeFileSync(
      path.join(temp, 'attachment.txt'),
      'offline text attachment'
    );
    const media = JSON.parse(original),
      test = media.testResults[0].testResults[0];
    media.attachInfos[media.testResults[0].testFilePath] = {
      [test.fullName]: [
        {
          filePath: 'attachment.txt',
          description: 'Local generic file',
          createTime: sample.startTime,
        },
      ],
    };
    const embedded = prepareReport(media, { logoImgPath: 'logo.svg' }, temp);
    assert(
      embedded._reporterOptions.logoImg.startsWith('data:image/svg+xml;base64,')
    );
    assert(
      embedded.attachInfos[media.testResults[0].testFilePath][
        test.fullName
      ][0].filePath.startsWith('data:text/plain;base64,')
    );
    assert.equal(
      prepareReport(
        media,
        {
          logoImgPath: require('node:url').pathToFileURL(
            path.join(temp, 'logo.svg')
          ).href,
        },
        temp
      )._reporterOptions.logoImg,
      embedded._reporterOptions.logoImg
    );
    assert.throws(
      () => prepareReport(media, { logoImgPath: 'missing.svg' }, temp),
      /Cannot embed/
    );
    checks.push('local logo and generic attachments embedded with MIME types');
    const serialized = serialize({ text: '</script></textarea>&quot;\u2028' });
    assert(!serialized.includes('</script>'));
    assert.deepEqual(JSON.parse(serialized), {
      text: '</script></textarea>&quot;\u2028',
    });
    checks.push('HTML-safe lossless JSON');
    const inputPath = path.join(temp, 'input.json');
    fs.writeFileSync(inputPath, JSON.stringify(sample));
    const optionsPath = path.join(temp, 'options.json');
    fs.writeFileSync(
      optionsPath,
      JSON.stringify({
        pageTitle: 'CLI configuration',
        logoImgPath: undefined,
        includeConsoleLog: false,
        publicPath: temp,
      })
    );
    const cli = spawnSync(
      process.execPath,
      [
        path.join(__dirname, '../scripts/generateReport.js'),
        '--input',
        inputPath,
        '--options',
        optionsPath,
        '--out',
        path.join(temp, 'cli.html'),
      ],
      { encoding: 'utf8' }
    );
    assert.equal(cli.status, 0, cli.stderr);
    assert(
      fs
        .readFileSync(path.join(temp, 'cli.html'), 'utf8')
        .includes('CLI configuration')
    );
    checks.push('JSON + options CLI output');
    const StandaloneReporter = require('../index.js'),
      helper = require('../helper.js');
    assert(
      helper.tempDirPath.startsWith(
        process.env.JEST_HTML_REPORTERS_TEMP_DIR_PATH
      )
    );
    const reporter = new StandaloneReporter(
      {
        rootDir: temp,
        maxWorkers: 2,
        collectCoverage: true,
        coverageDirectory: path.join(temp, 'coverage'),
        coverageReporters: ['html'],
      },
      {
        publicPath: path.join(temp, 'live'),
        filename: 'result.html',
        inlineSource: true,
        includeConsoleLog: true,
        pageTitle: 'Live reporter',
      }
    );
    const suitePath = sample.testResults[0].testFilePath,
      context = {};
    context[Symbol('jest-state')] = {
      state: {
        testPath: suitePath,
        currentTestName: sample.testResults[0].testResults[0].fullName,
      },
      matchers: {},
    };
    await helper.addMsg({ message: 'Live helper message', context });
    await helper.addAttach({
      attach: Buffer.from('live attachment'),
      bufferFormat: 'txt',
      description: 'Live helper attachment',
      context,
      fileCustomName: 'evidence',
    });
    await reporter.onTestResult(
      {},
      {
        testFilePath: suitePath,
        console: [
          { message: 'Live console', origin: 'live.test.js:1', type: 'info' },
        ],
      }
    );
    const report = await reporter.onRunComplete(new Set(), sample);
    assert(report.created);
    assert(report.data.config.coverageLinkPath.includes('coverage/index.html'));
    assert.equal(report.data._reporterOptions.inlineSource, true);
    assert(report.data.testResults.some((suite) => suite.testExecError));
    assert.equal(
      report.data.logInfoMapping[suitePath][0].message,
      'Live console'
    );
    const attached =
      report.data.attachInfos[suitePath][
        context[Object.getOwnPropertySymbols(context)[0]].state.currentTestName
      ];
    assert(attached.some((item) => item.description === 'Live helper message'));
    assert(
      attached.some((item) =>
        item.filePath?.startsWith('data:text/plain;base64,')
      )
    );
    assert(!fs.existsSync(helper.tempDirPath));
    assert(!fs.existsSync(reporter._publishResourceDir));
    checks.push(
      'reporter lifecycle, worker helpers, coverage link, console and temp cleanup'
    );
    fs.writeFileSync(
      path.join(temp, 'live.spec.js'),
      `const {addMsg,addAttach}=require(${JSON.stringify(path.resolve(__dirname, '../helper.js'))});
test('successful attachment',async()=>{console.log('Jest lifecycle console');await addMsg({message:{phase:'live'}});await addAttach({attach:Buffer.from('live file'),bufferFormat:'txt',description:'Jest attachment'});expect(1).toBe(1);});
test.skip('skipped integration',()=>{});
test('failure evidence',()=>expect(1).toBe(2));`
    );
    const config = {
      rootDir: temp,
      testMatch: ['<rootDir>/live.spec.js'],
      transform: {},
      testEnvironment: 'node',
      verbose: false,
      reporters: [
        [
          path.join(__dirname, '../index.js'),
          {
            publicPath: '<rootDir>/jest-report',
            filename: 'live.html',
            inlineSource: true,
            includeConsoleLog: true,
            pageTitle: 'Actual Jest run',
            openReport: false,
          },
        ],
      ],
    };
    const jest = spawnSync(
      process.execPath,
      [
        path.resolve(__dirname, '../node_modules/jest/bin/jest.js'),
        '--config',
        JSON.stringify(config),
        '--runInBand',
      ],
      { cwd: temp, encoding: 'utf8', timeout: 30000 }
    );
    assert.equal(jest.status, 1, jest.stderr);
    const liveFile = path.join(temp, 'jest-report/live.html');
    assert(fs.existsSync(liveFile), jest.stderr);
    const liveHtml = fs.readFileSync(liveFile, 'utf8'),
      liveData = JSON.parse(
        liveHtml.match(
          /<script type="application\/json" id="report-data">([\s\S]*?)<\/script>/
        )[1]
      );
    assert.equal(liveData.numTotalTests, 3);
    assert.equal(liveData.numFailedTests, 1);
    assert.equal(liveData.numPendingTests, 1);
    assert.equal(liveData._reporterOptions.pageTitle, 'Actual Jest run');
    assert(
      liveData.attachInfos[liveData.testResults[0].testFilePath][
        'successful attachment'
      ].some((item) => item.filePath?.startsWith('data:text/plain;base64,'))
    );
    assert(
      liveData.logInfoMapping[liveData.testResults[0].testFilePath].some(
        (log) => log.message === 'Jest lifecycle console'
      )
    );
    checks.push(
      'actual Jest process produces a self-contained report with pass/fail/skip/console/helper attachment'
    );
    config.reporters[0][1].inlineSource = false;
    config.reporters[0][1].filename = 'external.html';
    const external = spawnSync(
      process.execPath,
      [
        path.resolve(__dirname, '../node_modules/jest/bin/jest.js'),
        '--config',
        JSON.stringify(config),
        '--runInBand',
      ],
      { cwd: temp, encoding: 'utf8', timeout: 30000 }
    );
    assert.equal(external.status, 1, external.stderr);
    const directory = path.join(
      temp,
      'jest-report/jest-html-reporters-attach/external'
    );
    assert(fs.existsSync(path.join(directory, 'index.js')));
    assert(fs.existsSync(path.join(directory, 'result.js')));
    assert(
      fs.existsSync(
        path.join(
          directory,
          fs.readdirSync(directory).find((name) => name.endsWith('.txt'))
        )
      )
    );
    const externalData = JSON.parse(
      fs
        .readFileSync(path.join(directory, 'result.js'), 'utf8')
        .replace(/^window\.jest_html_reporters_callback__\(/, '')
        .replace(/\)$/, '')
    );
    assert.equal(externalData.numFailedTests, 1);
    checks.push(
      'legacy inlineSource=false keeps report resources and buffer attachments'
    );
    const originalOpen = require('open'),
      openPath = require.resolve('open'),
      calls = [];
    require.cache[openPath].exports = async (...args) => {
      calls.push(args);
    };
    try {
      await openIfRequested({
        created: true,
        path: 'report.html',
        data: { _reporterOptions: { openReport: true } },
      });
      await openIfRequested({
        created: true,
        path: 'report.html',
        data: { _reporterOptions: { openReport: { wait: false } } },
      });
      await openIfRequested({ created: false });
      await openIfRequested({
        created: true,
        data: { _reporterOptions: { openReport: false } },
      });
      assert.deepEqual(calls, [
        ['report.html', {}],
        ['report.html', { wait: false }],
      ]);
    } finally {
      require.cache[openPath].exports = originalOpen;
    }
    checks.push(
      'openReport boolean and options object without launching a browser'
    );
    const verification = { passed: true, checks };
    fs.writeFileSync(
      path.join(output, 'generator-verification.json'),
      JSON.stringify(verification, null, 2)
    );
    console.log(JSON.stringify(verification, null, 2));
  } finally {
    process.env = oldEnv;
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
