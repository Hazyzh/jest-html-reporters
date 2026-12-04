const fs = require('fs');
const path = require('path');
const os = require('os');
const {
  resolveOptions,
  prepareReport,
  renderReport,
  recount,
} = require('../report-data');

const result = () => ({
  config: { rootDir: '/project' },
  startTime: 1,
  endTime: 2,
  _reporterOptions: { inlineSource: true },
  logInfoMapping: {},
  attachInfos: {},
  testResults: [
    {
      testFilePath: '/project/a.test.js',
      perfStats: { start: 1, end: 2 },
      failureMessage: 'failed',
      testResults: [
        { status: 'failed' },
        { status: 'pending' },
        { status: 'skipped' },
      ],
    },
    {
      testFilePath: '/project/b.test.js',
      perfStats: { start: 1, end: 2 },
      testResults: [{ status: 'passed' }],
    },
    {
      testFilePath: '/project/c.test.js',
      perfStats: { start: 1, end: 2 },
      testExecError: { message: 'setup' },
      failureMessage: 'setup',
      testResults: [],
    },
  ],
});

describe('production report generation', () => {
  test.each([
    ['0', false],
    ['1', true],
    ['FALSE', false],
    ['true', true],
  ])('normalizes boolean option %s', (value, expected) => {
    expect(resolveOptions({ expand: value }).expand).toBe(expected);
  });
  test('preserves the inlineSource default and honors true/false environment strings', () => {
    expect(resolveOptions().inlineSource).toBe(false);
    const previous = process.env.JEST_HTML_REPORTERS_INLINE_SOURCE;
    try {
      process.env.JEST_HTML_REPORTERS_INLINE_SOURCE = 'false';
      expect(resolveOptions({ inlineSource: true }).inlineSource).toBe(false);
      process.env.JEST_HTML_REPORTERS_INLINE_SOURCE = 'true';
      expect(resolveOptions().inlineSource).toBe(true);
    } finally {
      if (previous === undefined)
        delete process.env.JEST_HTML_REPORTERS_INLINE_SOURCE;
      else process.env.JEST_HTML_REPORTERS_INLINE_SOURCE = previous;
    }
  });
  test('filters skipped tests and recomputes counts, retaining setup errors', () => {
    const original = result();
    recount(original);
    const prepared = prepareReport(original, { stripSkippedTest: true });
    expect(prepared.numTotalTests).toBe(2);
    expect(prepared.numTotalTestSuites).toBe(3);
    expect(prepared.numPendingTests).toBe(0);
    expect(prepared.numFailedTestSuites).toBe(2);
    expect(prepared.testResults[2].testExecError).toBeDefined();
    expect(original.testResults[0].testResults.length).toBe(3);
  });
  test('failure-only mode keeps aggregate counts, mode 2 suppresses passing runs', () => {
    const original = result();
    recount(original);
    const prepared = prepareReport(original, { failureMessageOnly: '1' });
    expect(prepared.testResults.length).toBe(2);
    expect(prepared.numTotalTests).toBe(original.numTotalTests);
    original.testResults = [original.testResults[1]];
    expect(prepareReport(original, { failureMessageOnly: '2' })).toBeNull();
  });
  test('encodes JSON safely and losslessly in the inline script data element', () => {
    const data = {
      message: '</script></textarea><script>alert(1)</script>&quot;\u2028',
    };
    const json = renderReport('/* REPORT_DATA */', data);
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toEqual(data);
  });
  test('embeds local media only in inline mode', () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'jhr-media-'));
    try {
      fs.writeFileSync(path.join(directory, 'evidence.txt'), 'evidence');
      const input = result();
      input.attachInfos = { file: { test: [{ filePath: 'evidence.txt' }] } };
      expect(
        prepareReport(input, { inlineSource: true }, directory).attachInfos.file
          .test[0].filePath
      ).toBe('data:text/plain;base64,ZXZpZGVuY2U=');
      expect(
        prepareReport(input, { inlineSource: false }, directory).attachInfos
          .file.test[0].filePath
      ).toBe('evidence.txt');
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
  test('rejects directory separators after environment resolution', () => {
    expect(() => resolveOptions({ filename: '../escape.html' })).toThrow(
      /filename/
    );
    expect(() => resolveOptions({ filename: '..\\escape.html' })).toThrow(
      /filename/
    );
  });
});
