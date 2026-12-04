'use strict';
const { version } = require('../package.json');
const tag = process.argv[2];
if (!tag || tag.replace(/^v/, '') !== version) {
  console.error(
    `Release tag ${tag || '(missing)'} must match package version ${version}.`
  );
  process.exitCode = 1;
} else {
  console.log(`Release tag matches package version ${version}.`);
}
