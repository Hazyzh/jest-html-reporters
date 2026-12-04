/** @jest-environment jsdom */
import { ansi, link, richText, safeUrl, text } from '../src/dom';
import {
  countsOf,
  durationOf,
  formatDuration,
  hasExecError,
  statusOf,
  suiteStatus,
} from '../src/model';

const suite = (tests) => ({
  testFilePath: '/project/tests/example.test.js',
  testResults: tests,
  perfStats: { start: 100, end: 350 },
});
const testCase = (status, duration = 0) => ({
  title: status,
  fullName: status,
  ancestorTitles: [],
  failureMessages: [],
  status,
  duration,
});

describe('report model', () => {
  test.each(['pending', 'skipped'])(
    '%s displays and counts as skipped',
    (status) => {
      expect(statusOf(testCase(status))).toBe('skipped');
      expect(countsOf(suite([testCase(status)]))).toEqual({
        passed: 0,
        failed: 0,
        skipped: 1,
        todo: 0,
      });
    }
  );
  test.each(['passed', 'failed', 'todo'])(
    '%s retains its meaning',
    (status) => {
      expect(statusOf(testCase(status))).toBe(status);
      expect(suiteStatus(suite([testCase(status)]))).toBe(status);
    }
  );
  test('mixed groups retain each status count and failure takes priority', () => {
    const result = suite(
      ['passed', 'failed', 'pending', 'skipped', 'todo'].map((status) =>
        testCase(status)
      )
    );
    expect(countsOf(result)).toEqual({
      passed: 1,
      failed: 1,
      skipped: 2,
      todo: 1,
    });
    expect(suiteStatus(result)).toBe('failed');
  });
  test('suite setup errors survive zero executed tests', () => {
    const result = { ...suite([]), testExecError: { message: 'setup failed' } };
    expect(hasExecError(result)).toBe(true);
    expect(suiteStatus(result)).toBe('failed');
    expect(
      hasExecError({ ...suite([]), failureMessage: 'import failed' })
    ).toBe(true);
  });
  test('execution duration differs from suite elapsed time without mutating results', () => {
    const result = suite([testCase('passed', 20), testCase('passed', 30)]);
    expect(durationOf(result, false)).toBe(250);
    expect(durationOf(result, true)).toBe(50);
    expect(result.perfStats.end).toBe(350);
    expect(durationOf(suite([]), true)).toBe(0);
  });
  test.each([
    [0, '00:00.000'],
    [61002, '01:01.002'],
    [3600001, '01:00:00.001'],
    [-1, '00:00.000'],
  ])('formats %i milliseconds', (value, expected) => {
    expect(formatDuration(value)).toBe(expected);
  });
});

describe('report content rendering', () => {
  test('test messages remain literal text', () => {
    const node = text('pre', '<img src=x onerror=alert(1)></script>&quot;');
    expect(node.children.length).toBe(0);
    expect(node.textContent).toContain('<img');
  });
  test.each([
    'javascript:alert(1)',
    ' JAVASCRIPT:alert(1)',
    'java\nscript:alert(1)',
    'vbscript:msgbox(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
  ])('rejects active URL %s', (value) => {
    expect(safeUrl(value, true)).toBeUndefined();
    expect(link('Source', value).tagName).toBe('SPAN');
  });
  test.each([
    './coverage/index.html',
    'https://example.com/source',
    'file:///tmp/report.html',
  ])('retains supported navigation %s', (value) => {
    expect(safeUrl(value)).toBe(value);
  });
  test('base64 media is allowed only for media/download links', () => {
    const value = 'data:image/png;base64,aW1hZ2U=';
    expect(safeUrl(value)).toBeUndefined();
    expect(safeUrl(value, true)).toBe(value);
  });
  test('customInfos retains legacy HTML tags, styles and attributes', () => {
    const node = richText(
      '<section class="build" style="color: red"><table><tbody><tr><td>Build 123</td></tr></tbody></table><img src="data:image/png;base64,aW1hZ2U=" alt="Build badge"><button onclick="window.customAction=true">Details</button></section>'
    );
    expect(node.querySelector('section').className).toBe('build');
    expect(node.querySelector('section').style.color).toBe('red');
    expect(node.querySelector('td').textContent).toBe('Build 123');
    expect(node.querySelector('img').alt).toBe('Build badge');
    expect(node.querySelector('button').getAttribute('onclick')).toBe(
      'window.customAction=true'
    );
  });
  test('ANSI colors preserve escaped test content', () => {
    const node = ansi('\u001b[31mFailure <b>literal</b> & text\u001b[0m');
    expect(node.querySelector('span')).not.toBeNull();
    expect(node.querySelector('b')).toBeNull();
    expect(node.textContent).toBe('Failure <b>literal</b> & text');
  });
});
