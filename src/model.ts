export type Status = 'passed' | 'failed' | 'skipped' | 'todo';
export type Counts = Record<Status, number>;
export interface Test {
  title: string;
  fullName: string;
  ancestorTitles: string[];
  status: string;
  duration?: number;
  failureMessages: string[];
}
export interface Suite {
  testFilePath: string;
  testResults: Test[];
  failureMessage?: string;
  testExecError?: unknown;
  skipped?: boolean;
  obsoleteSnapshots?: string[];
  perfStats: { start: number; end: number };
}
export interface Attachment {
  description?: string;
  filePath?: string;
  extName?: string;
  createTime?: number;
}
export interface Options {
  pageTitle: string;
  logoImg?: string;
  hideIcon: boolean;
  customInfos: { title: string; value: unknown }[];
  testCommand: string;
  urlForTestFiles: string;
  darkTheme: boolean;
  expand: boolean;
  enableMergeData: boolean;
  dataMergeLevel: number;
  includeConsoleLog: boolean;
  failureMessageOnly: number;
  stripSkippedTest: boolean;
  inlineSource: boolean;
}
export interface Report {
  obsoleteSnapshotFailure?: boolean;
  snapshot?: {
    failure?: boolean;
    didUpdate?: boolean;
    unchecked?: number;
    filesRemoved?: number;
    filesRemovedList?: string[];
    uncheckedKeysByFile?: { filePath: string; keys: string[] }[];
  };
  startTime: number;
  endTime: number;
  config: { rootDir: string; maxWorkers?: number; coverageLinkPath?: string };
  _reporterOptions: Options;
  testResults: Suite[];
  attachInfos?: Record<string, Record<string, Attachment[]>>;
  logInfoMapping?: Record<
    string,
    { message: string; type?: string; origin?: string }[]
  >;
  numTotalTests?: number;
  numTotalTestSuites?: number;
  numPassedTests?: number;
  numFailedTests?: number;
  numPendingTests?: number;
  numTodoTests?: number;
  numFailedTestSuites?: number;
  numPendingTestSuites?: number;
  numRuntimeErrorTestSuites?: number;
}
export interface Row {
  id: string;
  name: string;
  kind: 'suite' | 'group' | 'test' | 'settings' | 'snapshot';
  status: Status;
  counts: Counts;
  duration: number;
  count: number;
  suite: Suite;
  test?: Test;
  _children?: Row[];
}
export const emptyCounts = (): Counts => ({
  passed: 0,
  failed: 0,
  skipped: 0,
  todo: 0,
});
export const statusOf = (test: Test): Status =>
  test.status === 'pending' || test.status === 'skipped'
    ? 'skipped'
    : (test.status as Status);
export const countsOf = (suite: Suite): Counts =>
  suite.testResults.reduce((counts, test) => {
    const status = statusOf(test);
    if (status in counts) counts[status]++;
    return counts;
  }, emptyCounts());
export const hasExecError = (suite: Suite) =>
  !!suite.testExecError ||
  (!suite.testResults.length && !!suite.failureMessage);
export const suiteStatus = (suite: Suite): Status => {
  const c = countsOf(suite);
  return hasExecError(suite) || c.failed
    ? 'failed'
    : c.skipped
      ? 'skipped'
      : c.todo
        ? 'todo'
        : 'passed';
};
export const durationOf = (suite: Suite, execution: boolean) =>
  execution
    ? suite.testResults.reduce((sum, test) => sum + (test.duration || 0), 0)
    : Math.max(0, suite.perfStats.end - suite.perfStats.start);
export const formatDuration = (ms: number) => {
  const n = Math.max(0, ms || 0);
  const hours = Math.floor(n / 3600000),
    minutes = Math.floor(n / 60000) % 60,
    seconds = Math.floor(n / 1000) % 60;
  return `${hours ? `${String(hours).padStart(2, '0')}:` : ''}${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(n % 1000).padStart(3, '0')}`;
};
