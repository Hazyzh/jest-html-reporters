const path = require('node:path');
const { version } = require('../../package.json');
module.exports = {
  rootDir: path.resolve(__dirname, '../..'),
  testMatch: ['<rootDir>/examples/demo/*.spec.cjs'],
  transform: {},
  testEnvironment: 'node',
  verbose: false,
  reporters: [
    'default',
    [
      path.resolve(__dirname, '../../index.js'),
      {
        publicPath: '<rootDir>/html-report/public-demo',
        filename: 'raw.html',
        inlineSource: true,
        pageTitle: `Jest HTML Reporters · ${version}`,
        openReport: false,
        includeConsoleLog: true,
        stripSkippedTest: false,
        enableMergeData: true,
        dataMergeLevel: 2,
        urlForTestFiles:
          'https://github.com/Hazyzh/jest-html-reporters/blob/master',
        customInfos: [
          { title: 'Version', value: version },
          { title: 'Environment', value: 'Public example' },
          {
            title: 'Run',
            value:
              'Real Jest demonstration · intentional failures and snapshot maintenance',
          },
        ],
      },
    ],
  ],
};
