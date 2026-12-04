module.exports = {
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testMatch: ['**/?(*.)+(spec|test).[jt]s'],
  testEnvironment: 'node',
  transform: { '^.+\\.[jt]s$': '<rootDir>/scripts/jestTransform.js' },
  collectCoverageFrom: [
    'src/**/*.ts',
    'index.ts',
    'helper.ts',
    'report-data.ts',
    '!src/**/*.d.ts',
  ],
  reporters: [
    'default',
    [
      '<rootDir>/index.js',
      {
        publicPath: './html-report',
        filename: 'report.html',
        inlineSource: true,
        enableMergeData: true,
        dataMergeLevel: 2,
        openReport: false,
        darkTheme: true,
        stripSkippedTest: true,
      },
    ],
  ],
};
