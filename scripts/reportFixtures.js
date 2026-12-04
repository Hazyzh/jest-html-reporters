const fs = require('fs');
const path = require('path');
const { gzipSync } = require('zlib');
const { createHash } = require('crypto');
const {
  prepareReport,
  writeReport,
  renderReport,
  serialize,
  recount,
} = require('../report-data.js');
const fixtures = require('../test/fixtures/report.cjs');
const output = path.resolve(__dirname, '../html-report/verification');
function generateFixtures() {
  fs.mkdirSync(output, { recursive: true });
  const template = fs.readFileSync(
    path.resolve(__dirname, '../dist/singleFile.html'),
    'utf8'
  );
  const sizes = (html) => ({
    bytes: Buffer.byteLength(html),
    gzipBytes: gzipSync(html).length,
  });
  const comparison = {
    templates: { current: sizes(renderReport(template, {})) },
    reports: {},
  };
  const legacyPath = path.resolve(
    __dirname,
    '../html-report/migration/react-template.html'
  );
  const legacy = fs.existsSync(legacyPath)
    ? fs.readFileSync(legacyPath, 'utf8')
    : null;
  if (legacy)
    comparison.templates.legacy = sizes(
      legacy.replace('&JEST-HTML-REPLACE-Single-PLACEHOLDER&', '{}')
    );
  for (const [name, input] of Object.entries(fixtures())) {
    const data = prepareReport(input, {}, output);
    const json = serialize(data),
      html = renderReport(template, data);
    fs.writeFileSync(path.join(output, name + '.html'), html);
    fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify(data));
    const result = (comparison.reports[name] = {
      tests: data.numTotalTests,
      files: data.numTotalTestSuites,
      current: sizes(html),
      dataSha256: createHash('sha256').update(json).digest('hex'),
    });
    if (legacy) {
      const baseline = legacy.replace(
        '&JEST-HTML-REPLACE-Single-PLACEHOLDER&',
        () => json
      );
      result.legacy = sizes(baseline);
      result.reductionPercent = Number(
        ((1 - result.current.bytes / result.legacy.bytes) * 100).toFixed(2)
      );
    }
  }
  writeReport(
    fixtures().sample,
    { publicPath: output, filename: 'external.html', inlineSource: false },
    { baseDir: output }
  );
  const input = fixtures().sample;
  const empty = {
    ...input,
    testResults: [],
    attachInfos: {},
    logInfoMapping: {},
  };
  recount(empty);
  writeReport(empty, {
    publicPath: output,
    filename: 'empty.html',
    enableMergeData: false,
    expand: false,
  });
  writeReport(input, {
    publicPath: output,
    filename: 'safety.html',
    customInfos: [
      {
        title: 'Custom HTML',
        value: `<section class="legacy-custom-info" style="color: var(--accent-strong)"><b>Legacy HTML</b><table><tbody><tr><td>Build 123</td></tr></tbody></table><img alt="Custom build image" src="data:image/svg+xml;base64,${fs.readFileSync(path.join(__dirname, '../test/fixtures/attachment.svg')).toString('base64')}"><button type="button" onclick="window.__CUSTOM_INFOS_CLICKED__=true">Custom action</button><script>window.__CUSTOM_INFOS_SCRIPT__=true</script></section>`,
      },
    ],
    urlForTestFiles: 'javascript:window.__INJECTED__=true',
  });
  fs.writeFileSync(
    path.join(output, 'comparison.json'),
    JSON.stringify(comparison, null, 2)
  );
  return comparison;
}
module.exports = generateFixtures;
if (require.main === module)
  console.log(JSON.stringify(generateFixtures(), null, 2));
