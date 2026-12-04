const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { version } = require('../package.json');
const verify = (tag) =>
  spawnSync(
    process.execPath,
    [
      path.resolve(__dirname, '../scripts/verifyReleaseVersion.js'),
      ...(tag ? [tag] : []),
    ],
    { encoding: 'utf8' }
  );

describe('release version gate', () => {
  test.each([version, `v${version}`])('accepts matching tag %s', (tag) => {
    expect(verify(tag).status).toBe(0);
  });
  test.each(['v3.1.7', 'v0.0.0', undefined])(
    'rejects mismatched or missing tag %s',
    (tag) => {
      const result = verify(tag);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('must match package version');
    }
  );
});
