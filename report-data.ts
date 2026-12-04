const fs = require('fs');
const path = require('path');
import { getOptions, replaceRootDirVariable, resourceDirName } from './helper';

const booleanKeys = [
  'inlineSource',
  'expand',
  'hideIcon',
  'enableMergeData',
  'darkTheme',
  'includeConsoleLog',
  'stripSkippedTest',
];
const mime = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.apng': 'image/apng',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogg': 'video/ogg',
  '.ogv': 'video/ogg',
  '.mpeg': 'video/mpeg',
  '.mpg': 'video/mpeg',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
};
export const serialize = (value: any) =>
  JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
  );
function boolean(value: any, key: string) {
  if (typeof value === 'boolean') return value;
  const normalized =
    typeof value === 'string' ? value.trim().toLowerCase() : value;
  if (normalized === 'true' || normalized === '1' || normalized === 1)
    return true;
  if (normalized === 'false' || normalized === '0' || normalized === 0)
    return false;
  throw new Error(`${key} must be true or false`);
}
export function resolveOptions(input: any = {}, rootDir = process.cwd()): any {
  const options: any = getOptions(input);
  booleanKeys.forEach((key) => {
    options[key] = boolean(options[key], key);
  });
  if (typeof options.openReport !== 'object')
    options.openReport = boolean(options.openReport, 'openReport');
  options.failureMessageOnly = Number(options.failureMessageOnly);
  if (![0, 1, 2].includes(options.failureMessageOnly))
    throw new Error('failureMessageOnly must be 0, 1 or 2');
  options.dataMergeLevel = Number(options.dataMergeLevel);
  if (
    !Number.isInteger(options.dataMergeLevel) ||
    options.dataMergeLevel < 1 ||
    options.dataMergeLevel > 10
  )
    throw new Error('dataMergeLevel must be an integer from 1 to 10');
  if (
    typeof options.filename !== 'string' ||
    !options.filename ||
    /[\\/]/.test(options.filename) ||
    ['.', '..'].includes(options.filename)
  )
    throw new Error(
      'filename must be a filename; use publicPath for directories'
    );
  for (const key of [
    'publicPath',
    'pageTitle',
    'testCommand',
    'urlForTestFiles',
  ])
    if (typeof options[key] !== 'string')
      throw new Error(`${key} must be a string`);
  options.publicPath = replaceRootDirVariable(options.publicPath, rootDir);
  let info = options.customInfos;
  if (typeof info === 'string') {
    try {
      info = JSON.parse(info);
    } catch {
      throw new Error('customInfos must be valid JSON');
    }
  }
  options.customInfos = Array.isArray(info)
    ? info
    : info && typeof info === 'object'
      ? Object.entries(info).map(([title, value]) => ({ title, value }))
      : [];
  if (
    options.customInfos.some((item) => !item || typeof item.title !== 'string')
  )
    throw new Error('customInfos entries require a title');
  return options;
}
export function recount(data: any) {
  Object.assign(data, {
    numFailedTests: 0,
    numPassedTests: 0,
    numPendingTests: 0,
    numTodoTests: 0,
    numFailedTestSuites: 0,
    numPassedTestSuites: 0,
    numPendingTestSuites: 0,
    numRuntimeErrorTestSuites: 0,
  });
  for (const suite of data.testResults) {
    const counts = { passed: 0, failed: 0, skipped: 0, todo: 0 };
    suite.testResults.forEach((test) => {
      const status = ['pending', 'skipped'].includes(test.status)
        ? 'skipped'
        : test.status;
      if (status in counts) counts[status]++;
    });
    Object.assign(suite, {
      numPassingTests: counts.passed,
      numFailingTests: counts.failed,
      numPendingTests: counts.skipped,
      numTodoTests: counts.todo,
    });
    data.numPassedTests += counts.passed;
    data.numFailedTests += counts.failed;
    data.numPendingTests += counts.skipped;
    data.numTodoTests += counts.todo;
    if (
      suite.testExecError ||
      (!suite.testResults.length && suite.failureMessage)
    ) {
      data.numRuntimeErrorTestSuites++;
      data.numFailedTestSuites++;
    } else if (counts.failed) data.numFailedTestSuites++;
    else if (counts.skipped && !counts.passed && !counts.todo)
      data.numPendingTestSuites++;
    else data.numPassedTestSuites++;
  }
  data.numTotalTests = data.testResults.reduce(
    (sum, suite) => sum + suite.testResults.length,
    0
  );
  data.numTotalTestSuites = data.testResults.length;
}
function inlineFile(source: string, baseDir: string) {
  if (/^file:/i.test(source || ''))
    source = require('url').fileURLToPath(source);
  else if (!source || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(source))
    return source;
  const file = path.isAbsolute(source) ? source : path.resolve(baseDir, source);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile())
    throw new Error(`Cannot embed local asset: ${file}`);
  return `data:${mime[path.extname(file).toLowerCase()] || 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`;
}
export function prepareReport(
  input: any,
  overrides: any = {},
  baseDir = process.cwd(),
  logoBaseDir = baseDir
): any {
  const data = JSON.parse(JSON.stringify(input));
  if (!data.config?.rootDir || !Array.isArray(data.testResults))
    throw new Error(
      'Expected a Jest report with config.rootDir and testResults'
    );
  const options = resolveOptions(
    { ...data._reporterOptions, ...overrides },
    data.config.rootDir
  );
  const snapshot = data.snapshot;
  data.obsoleteSnapshotFailure = !!(
    snapshot?.failure &&
    !snapshot.didUpdate &&
    (snapshot.unchecked ||
      snapshot.filesRemoved ||
      snapshot.uncheckedKeysByFile?.some((entry) => entry.keys?.length))
  );
  for (const suite of data.testResults) {
    const keys = data.obsoleteSnapshotFailure
      ? (snapshot.uncheckedKeysByFile || [])
          .filter((entry) => entry.filePath === suite.testFilePath)
          .flatMap((entry) => entry.keys || [])
      : [];
    if (keys.length) suite.obsoleteSnapshots = Array.from(new Set(keys));
    else delete suite.obsoleteSnapshots;
  }
  if (options.failureMessageOnly) {
    data.testResults = data.testResults.filter(
      (suite) => !!suite.failureMessage || suite.obsoleteSnapshots?.length
    );
    if (
      options.failureMessageOnly === 2 &&
      !data.testResults.length &&
      !data.obsoleteSnapshotFailure
    )
      return null;
  }
  if (options.stripSkippedTest) {
    data.testResults.forEach((suite) => {
      suite.testResults = suite.testResults.filter(
        (test) => !['pending', 'skipped'].includes(test.status)
      );
    });
    data.testResults = data.testResults.filter(
      (suite) =>
        suite.testResults.length ||
        suite.testExecError ||
        suite.failureMessage ||
        suite.obsoleteSnapshots?.length
    );
    recount(data);
  }
  if (options.logoImgPath)
    options.logoImg = inlineFile(options.logoImgPath, logoBaseDir);
  else if (options.logoImg)
    options.logoImg = inlineFile(options.logoImg, logoBaseDir);
  for (const mapping of Object.values(data.attachInfos || {}) as any[]) {
    if (!mapping || typeof mapping !== 'object') continue;
    for (const items of Object.values(mapping))
      if (Array.isArray(items))
        for (const item of items)
          if (item.filePath && options.inlineSource) {
            try {
              item.filePath = inlineFile(item.filePath, baseDir);
            } catch (error) {
              console.warn(
                '[jest-html-reporters]: attachment could not be embedded:',
                item.filePath,
                error.message
              );
            }
          }
  }
  data._reporterOptions = options;
  if (!options.includeConsoleLog) data.logInfoMapping = {};
  data.endTime = data.endTime || Date.now();
  return data;
}
export function renderReport(template: string, data: any) {
  if (!template.includes('/* REPORT_DATA */'))
    throw new Error('Standalone template data placeholder missing');
  return template.replace('/* REPORT_DATA */', () => serialize(data));
}
export function writeReport(
  input: any,
  overrides: any = {},
  settings: {
    baseDir?: string;
    logoBaseDir?: string;
    templatePath?: string;
  } = {}
) {
  const data = prepareReport(
    input,
    overrides,
    settings.baseDir,
    settings.logoBaseDir || settings.baseDir
  );
  const options = data
    ? data._reporterOptions
    : resolveOptions(
        { ...input._reporterOptions, ...overrides },
        input.config.rootDir
      );
  const destination = path.resolve(options.publicPath, options.filename);
  if (!data) {
    if (fs.existsSync(destination)) fs.unlinkSync(destination);
    return { created: false, path: destination };
  }
  const dist = path.resolve(__dirname, 'dist');
  const template = fs.readFileSync(
    settings.templatePath ||
      path.join(dist, options.inlineSource ? 'singleFile.html' : 'index.html'),
    'utf8'
  );
  let html: string;
  if (options.inlineSource) html = renderReport(template, data);
  else {
    const relative = `${resourceDirName}/${path.basename(options.filename, '.html')}`;
    const directory = path.resolve(options.publicPath, relative);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(
      path.join(directory, 'result.js'),
      `window.jest_html_reporters_callback__(${serialize(data)})`
    );
    fs.writeFileSync(
      path.join(directory, 'index.js'),
      fs
        .readFileSync(path.join(dist, 'index.js'), 'utf8')
        .replace(/<<<JEST-HTML-REPLACE-PLACEHOLDER>>>/g, () => relative)
    );
    html = template.replace(
      /<<<JEST-HTML-REPLACE-PLACEHOLDER>>>/g,
      () => relative
    );
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
  return {
    created: true,
    path: destination,
    bytes: Buffer.byteLength(html),
    data,
  };
}
export async function openIfRequested(result: any) {
  if (!result.created || !result.data._reporterOptions.openReport) return;
  const open = require('open');
  const option = result.data._reporterOptions.openReport;
  await open(result.path, option === true ? {} : option);
}
