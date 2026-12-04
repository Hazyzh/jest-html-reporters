# Changelog

## 4.0.0 — 2026-12-04

### Report viewer

- Replace React, Ant Design, Recharts and webpack with TypeScript, Tabulator, inline SVG and esbuild.
- Keep the Dashboard → Information → Details order, with green light/dark themes, rounded cards, a pass-rate bar, duration heat colors and a wider 1800px content area.
- Add search, file/test status filtering, a shared range slider with two handles, and a virtualized file/group/test tree.
- Show per-file merge controls in the first expanded row only for files with more than eight tests. Default merge level changes from 1 to 2; merging remains disabled by default.
- Show Info only when errors, logs or attachments exist, and support copying error messages.
- Apply bulk expansion in one table update. The 10,000-test browser fixture checks a 5-second expansion budget.
- Fix #246: retain Jest snapshot failures, show obsolete snapshot records in the affected file and a run-failure notice, including orphaned snapshot files. Keep actual test counts unchanged and retain these errors in failure-only reports.

### Compatibility and migration

- Keep the reporter entry and `jest-html-reporters/helper` APIs (`addAttach`, `addMsg`) and existing environment variable names.
- Keep `inlineSource: false` as the default resource mode. With `inlineSource: true`, scripts, styles and readable local attachments are embedded in one HTML. Remote attachments remain explicit links.
- Preserve the 3.x `customInfos` HTML behavior: author-provided tags, styles and attributes render without an allowlist. Embedded JSON and test/log text are still escaped separately.
- Validate boolean, numeric, filename and JSON configuration values. Invalid values that were previously tolerated can now fail report generation.
- Set `dataMergeLevel: 1` explicitly to retain the former default depth. Grouping now uses a nested describe tree up to the selected depth.
- Target modern browsers with ES2020, native dialogs and CSS `color-mix()` support. Automated browser checks use Chromium.

### Release validation

- Run build/type checks, unit tests, integration tests, browser interaction/design checks and isolated package execution before npm publication.
- Require the release tag (`v4.0.0` or `4.0.0`) to match the package version.

The hosted example and README screenshots now show the 4.0.0 viewer, generated from real Jest demonstration tests.

## Earlier releases

### 1.0.8

- Add auto expand of mian table when scroll

  when scrollto a row, the row will expand automatically,so can more easy find the row's position.

- Add clipboard feature in main table

  you can click copy icon to copy path to clipboard in main table.

### 1.0.9

- add feature of customize file name and file path

  you can config to generate reporter anywhere you want

- add icon for information board

- click dashboard card can scroll to corresponding test

  when there has error click the dashboard card can easy find the row's position.

### 1.1.1

- add footer of the page.

### 1.1.2

- add start time info in information board.

### 1.1.4

- fix bug [ignore empty public path when create `#5`].

### 1.1.5

- fix bug [fixing typo `Passd` -> `All Passed` `#8`].
- Nested describes [Separate tests by their respective `describe` blocks `#9`].

### 1.1.6

- add expand all feature.

### 1.1.8

- add support display`todo` test.

### 1.1.9

- add custom header/title for report.

### 1.2.0

- add custom logo for report.

### 1.2.1

- add the ability to show custom Infos in report.

### 2.0.0

- add collapsible Test Groups feature.
- add attach screenshot to report feature.

### 2.0.4

- add custom command feature.
- add env config for all option.

### 2.1.0

- add multiple result unite report support

### 2.1.1

- change chart tooltip and labels (community contribute)
- empty header when there is no config (community contribute)
- custom *context* to addAttach and addMsg(community contribute)

### 2.1.2

- custom temp dir path (community contribute)

### 2.1.3

- open browser and show link to coverage (community contribute)
- fix custom info parse issue
- add case info to error popup

### 2.1.4

- show failure test suites messages only in HTML report (community idea)

### 2.1.5

- use system's temp dir for attach temp folder (community idea)
- merge feature and merge level config option (community idea)
- support attach log for before all hook (community idea)

### 2.1.6

- fix table can not expend issue.

### 3.0.1

- remove multiple related logic.
- fix multiple user test temp dir error issue.
- Add hour data while displaying time duration.
- using ts for index file to generate d.ts file.
- Added fourth option to `addAttach` to allow specifying attachment filetype. 
- refactor helper `addAttach` and `addMsg` function, using object as a parameters.
- refactor build script, remove inline `script` code.
- add html support for custom info section.

### 3.0.2

- fix bug fix: 🐛 fix resource dir overwrite issue when multiple project(#180).

### 3.0.4

- support global root dir variable.

### 3.0.6

- support inline resource option (community required).
- fix message layout issue.
- fix coverage report path error issue.

### 3.0.7

- deep clone result.
- fix add message display style.
- fix addMsg type.

### 3.0.8

- add case exec time count toggle button.

### 3.0.9

- fix inlineSource create dir issue.
- improve failureMessageOnly option to support not create report request.

### 3.0.10

- add a test file link to each row (community contribute).

### 3.0.11

- fix: apply break-word to each table cell by @nissy-dev in https://github.com/Hazyzh/jest-html-reporters/pull/227
-  fix: report fails on circular object clone by @OleksandrMartyniuk in https://github.com/Hazyzh/jest-html-reporters/pull/230

### 3.0.12

* Fix long path names causing table overflow by @danielduong8 in https://github.com/Hazyzh/jest-html-reporters/pull/251
* Add check context[key] is defined before accessing it. by @devinea in https://github.com/Hazyzh/jest-html-reporters/pull/252

### 3.1.0

* Support Dark Theme. by @Hazyzh in https://github.com/Hazyzh/jest-html-reporters/pull/254
* bump package version, using create react app to build resource by @Hazyzh in https://github.com/Hazyzh/jest-html-reporters/pull/255

### 3.1.1

* Fix style issue of table and attach file.

### 3.1.2

* Add console log configuration

### 3.1.3

* fix double slashes url issue by @Hazyzh in https://github.com/Hazyzh/jest-html-reporters/pull/264

### 3.1.4

* fix deep clone issue by @Hazyzh in https://github.com/Hazyzh/jest-html-reporters/pull/265

### 3.1.5

* add sort function and button for sort test by file name by @warakonsantang in https://github.com/Hazyzh/jest-html-reporters/pull/282
* Fix when sort column, hover effect will not working by @warakonsantang in https://github.com/Hazyzh/jest-html-reporters/pull/288
* fix(helper): fix add message method type by @Hazyzh in https://github.com/Hazyzh/jest-html-reporters/pull/294
* feat/add default content format by @Hazyzh in https://github.com/Hazyzh/jest-html-reporters/pull/295

### 3.1.6

* skip the pending tests and suites in the final report https://github.com/Hazyzh/jest-html-reporters/issues/298

### 3.1.7

* fix count issue for skip pending tests option https://github.com/Hazyzh/jest-html-reporters/issues/298
