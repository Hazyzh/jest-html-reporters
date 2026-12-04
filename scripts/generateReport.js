'use strict';
const fs = require('fs');
const path = require('path');
const { writeReport, openIfRequested } = require('../report-data.js');
(async () => {
  const args = process.argv.slice(2);
  const value = (key) => {
    const index = args.indexOf(key);
    return index < 0 ? undefined : args[index + 1];
  };
  if (!value('--input'))
    throw new Error(
      'Usage: node scripts/generateReport.js --input report.json [--options options.json] [--out report.html]'
    );
  const inputPath = path.resolve(value('--input'));
  const input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const options = value('--options')
    ? JSON.parse(fs.readFileSync(value('--options'), 'utf8'))
    : {};
  if (value('--out')) {
    options.publicPath = path.dirname(path.resolve(value('--out')));
    options.filename = path.basename(value('--out'));
  }
  const result = writeReport(input, options, {
    baseDir: path.dirname(inputPath),
  });
  await openIfRequested(result);
  console.log(
    JSON.stringify({
      created: result.created,
      path: result.path,
      bytes: result.bytes,
    })
  );
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
