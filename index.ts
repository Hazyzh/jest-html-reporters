import path from 'path';
import fse from 'fs-extra';
import type { TestResult } from '@jest/test-result';
import type { Config } from '@jest/types';
import {
  attachDirPath,
  dataDirPath,
  deepClone,
  readAttachInfos,
  resourceDirName,
  tempDirPath,
} from './helper';
import { openIfRequested, resolveOptions, writeReport } from './report-data';

type IGlobalConfig = Config.GlobalConfig & { coverageLinkPath?: string };

class MyCustomReporter {
  _globalConfig: IGlobalConfig;
  _options: any;
  _publishResourceDir: string;
  _resourceRelativePath: string;
  _logInfoMapping: Record<string, TestResult['console']> = {};

  constructor(globalConfig: Config.GlobalConfig, options = {}) {
    this._globalConfig = { ...globalConfig };
    this._options = resolveOptions(options, globalConfig.rootDir);
    this._resourceRelativePath = `${resourceDirName}/${path.basename(this._options.filename, '.html')}`;
    this._publishResourceDir = path.resolve(
      this._options.publicPath,
      this._resourceRelativePath
    );
    this.init();
  }

  async onTestResult(data: unknown, result: TestResult) {
    if (this._options.includeConsoleLog && result.console) {
      this._logInfoMapping[result.testFilePath] = result.console;
    }
  }

  async onRunComplete(contexts, originalResults) {
    let created = false;
    try {
      const results = deepClone(originalResults) as any;
      results.snapshot = originalResults.snapshot;
      // Retain execution-error state without changing the existing helper clone API.
      results.testResults.forEach((suite, index) => {
        suite.testExecError = originalResults.testResults[index].testExecError;
        suite.skipped = originalResults.testResults[index].skipped;
      });
      results.config = this._globalConfig;
      results.endTime = Date.now();
      results._reporterOptions = this._options;
      results.logInfoMapping = this._logInfoMapping;
      results.attachInfos = await readAttachInfos(
        this._publishResourceDir,
        this._resourceRelativePath
      );
      const result = writeReport(results, this._options, {
        baseDir: path.resolve(this._options.publicPath),
        logoBaseDir: process.cwd(),
      });
      created = result.created;
      console.log(
        created
          ? '📦 report is created on:'
          : '🛑 report was not created due to no failed case. [failureMessageOnly]',
        result.path
      );
      await openIfRequested(result);
      return result;
    } finally {
      this.removeTempDir();
      if (this._options.inlineSource || !created) this.removeAttachDir();
    }
  }

  init() {
    this.initAttachDir();
    this.initCoverageDirectory();
  }

  initCoverageDirectory() {
    const { collectCoverage, coverageDirectory, coverageReporters } =
      this._globalConfig;
    if (!collectCoverage || !coverageDirectory) return;
    const relative = path.relative(this._options.publicPath, coverageDirectory);
    const formats = coverageReporters.map((type) =>
      Array.isArray(type) ? type[0] : type
    );
    if (formats.includes('lcov'))
      this._globalConfig.coverageLinkPath = path.join(
        relative,
        'lcov-report/index.html'
      );
    else if (formats.includes('html'))
      this._globalConfig.coverageLinkPath = path.join(relative, 'index.html');
  }

  initAttachDir() {
    this.removeTempDir();
    this.removeAttachDir();
    fse.mkdirpSync(dataDirPath);
    fse.mkdirpSync(attachDirPath);
    fse.mkdirpSync(this._publishResourceDir);
  }

  removeTempDir() {
    fse.removeSync(tempDirPath);
  }
  removeResourceDir() {
    this.removeAttachDir();
  }
  removeAttachDir() {
    fse.removeSync(this._publishResourceDir);
  }
}

module.exports = MyCustomReporter;
