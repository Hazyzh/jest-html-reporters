---
type: architecture
title: Standalone report viewer
description: Production report generation, viewer boundaries and compatibility checks.
owner: NEEDS_OWNER
status: proposed
---

# Production integration

The package entry remains `index.js`; helper consumers continue to import
`jest-html-reporters/helper`. The reporter now writes the TypeScript/Tabulator/SVG
viewer instead of the React page. This replaces the prototype adapter: no separate
reporter path or prototype dependencies are required.

| Surface | Responsibility |
| --- | --- |
| `index.ts` | Jest lifecycle, worker attachment collection, console capture and coverage links. |
| `helper.ts` | Existing `addAttach`/`addMsg` API and filesystem handoff; default merge level is now 2. |
| `report-data.ts` | Option/env normalization, filtering, media embedding, HTML/JSON serialization and output files. |
| `src/report.ts`, `model.ts` | Typed report presentation, filtering, stable tree rows and expansion state. |
| `src/charts.ts` | SVG timing bars, timing ratios, tooltip breakdowns and range selection. |
| `src/dom.ts` | Text nodes, checked navigation links, legacy custom HTML and escaped ANSI colors. |
| `scripts/build.js` | Type checking, root entry compilation and esbuild packaging; rejects React/Ant/Recharts bundle inputs. |

The frontend has no backend dependency. The generator calls helper defaults and env
mapping; it does not introduce an alternate worker protocol. Tabulator owns table
rendering; transient filters/grouping/expansion remain in the viewer. Runtime npm
dependencies remain `fs-extra` and `open`; frontend libraries are prebundled build inputs.

# Configuration compatibility

All existing documented option names and environment mappings remain supported.
Environment variables continue to override explicit reporter options. Boolean strings
are parsed, including `false`/`true` and `0`/`1`, rather than relying on string truthiness.
`customInfos` accepts the existing array or JSON object forms. Its string values render
as author-provided HTML, preserving tags, styles and attributes as in 3.x; there is no
HTML allowlist. Report JSON and test/log text remain escaped independently. Numeric merge and
failure-only options are validated. Filename directory separators are rejected after
environment overrides; output directories belong in `publicPath`.

`inlineSource` retains its default `false` and both output modes:

- `true`: scripts/styles and available local attachments are embedded in one HTML;
  copied helper resources are removed after generation.
- `false`: the HTML points at `jest-html-reporters-attach/<report-name>/index.js`,
  which loads the existing JSONP `result.js`; buffer attachments remain beside them.

`logoImgPath` remains relative to the Jest process working directory. String attachment
paths remain relative to the report output directory, matching their previous browser
resolution; absolute paths and file URLs can also be embedded. Missing local
attachments emit a warning and retain their reference, so one missing image does not
prevent the entire report. Missing configured logos remain a configuration error.
Remote media remains an explicit link rather than an automatic network request.
Coverage/source/project links navigate externally; those documents are not recursively
embedded. The viewer itself requires no external script or stylesheet in inline mode.

`failureMessageOnly` retains modes 0/1/2. Mode 2 removes a stale report at the requested
target when no failed suite remains. `stripSkippedTest` removes pending/skipped cases,
recounts totals and preserves setup-error suites. Resource cleanup is scoped to this
report, preserving sibling reports under the same public path.

# Presentation differences

A single virtualized file/group/test tree replaces nested Ant Design tables. The
file grouping controls appear in the first expanded row for files with more than
eight tests, matching the legacy threshold. Test-level filtering is an additional scope; file-level filtering retains
the original suite-oriented behavior. Timing charts use SVG, with a shared range track and two handles
instead of Recharts' brush widget; click/keyboard navigation and duration breakdowns
are retained. Copy prefixes receive a separating space so copied commands are runnable.

Custom information retains the legacy HTML rendering behavior. Navigation URLs created
by the viewer (such as source links) are checked separately. ANSI error text is escaped
before conversion. `dataMergeLevel` defaults to 2; `enableMergeData` still defaults to false.
File scope retains suite-oriented status matching. Test scope matches individual statuses,
so Passed never includes Todo. Bulk expand/collapse initializes tree state in a single
data replacement instead of redrawing the table once per expanded node.
The viewer targets modern browsers supporting ES2020 and native dialogs; browser
verification currently uses Chromium. Further cross-browser/accessibility review can
be added without changing the reporter/helper API.

# Visual conventions

The 4.0 design uses a pale green header in light mode and a deep green header in dark
mode, teal primary actions, rounded cards, duration heat colors, a pass-rate bar and
`Dashboard → Information → Details` reading order. Timing charts precede run metadata;
additional outcome/slowest-file analysis is available in a disclosure. Copy/source actions
sit beside file names, and table rows/badges distinguish failed, skipped, todo and passed
states. Dark and light palettes share semantic CSS variables; labels and status badges
are checked for text contrast. Small screens use two metric columns and scroll the table
inside its own container rather than overflowing the document. The desktop content width
is capped at 1800px with 32px side padding; tablet/mobile padding remains 24px/16px.

Status filtering is available in the toolbar. File grouping controls remain in the
expanded file tree; Info dialogs contain errors, logs and attachments.

`test/browser/design.cjs` checks section order, aggregate values, responsive card layouts,
representative text contrast, both header themes, wide-screen content width, long/error
content, reduced motion and metric navigation.
Screenshots and `design-verification.json` are written to `html-report/polish/`.

# Development and verification

```sh
yarn install --frozen-lockfile
yarn build
yarn start
yarn testCi --runInBand
node scripts/reportFixtures.js
yarn test:integration
yarn playwright install chromium
yarn test:browser
yarn test:package
```

`start` serves an inline development report at `http://127.0.0.1:3000`, watching
`src/` and `templates/`; refresh after changes. `PORT` changes the local port.

`test:integration` exercises the actual package entry in Jest subprocesses for both
output modes, helpers, console logs, filters, environment overrides, coverage links
and cleanup. `test:browser` exercises generated reports through `file://`, including
10,000-case virtual rendering and bulk expansion under a 5-second interaction budget,
media, keyboard operation, legacy custom HTML, escaped test text and resource-mode loading. `CHROMIUM_PATH`/`PLAYWRIGHT_MODULE` optionally select installed browser tools.

`test:package` creates a real npm-compatible tarball, checks its file whitelist, copies
only runtime dependencies into an isolated directory, then runs the packed reporter
and helper in both modes. It uses npm normally; `YARN_CLI_PATH` optionally selects a
Yarn CLI when npm is unavailable. Generated JS, declarations, `dist/` and verification
artifacts remain ignored. Browser CI and release jobs use Ubuntu 24.04, supported by the pinned Playwright 1.58.2.
Both PR CI and release publication run the unit, integration,
browser and isolated package gates. Releases additionally check that their tag (for example
`v4.0.0`) matches `package.json` using `scripts/verifyReleaseVersion.js` before publishing.

npm publication uses Trusted Publishing (OIDC), with job-scoped `id-token: write`
and npm 11 on Node.js 22.19.0. The workflow does not use `NPM_ACCESS_TOKEN`.
Configure the npm package's trusted publisher as GitHub Actions, owner `Hazyzh`,
repository `jest-html-reporters`, workflow filename `npm-publish.yml`, no environment,
and allow `npm publish`.

A published GitHub Release triggers publication automatically. To retry an existing
release after a workflow-only fix, dispatch `npm-publish.yml` on `master` with its
existing `tag` (for example `v4.0.0`). The workflow checks the stable Release and
version, then requires the source tree to match that tag, except this workflow,
`test/release.spec.js` and this architecture document. This preserves the published
tag while keeping npm provenance tied to the actual checked-out workflow/source
commit. Runtime/build/package changes require a new release rather than a retry.
All build, integration, browser and package gates run before publishing. A final
registry check waits for public npm registry synchronization and confirms that both
the version and npm `latest` tag resolve correctly. If publication succeeded but a
later check failed, dispatch with `verify_only: true` to validate the existing package
without trying to publish an immutable version again.


`html-report/verification/comparison.json` records exact saved/gzip bytes and dataset
hashes. If the previous React template exists at
`html-report/migration/react-template.html`, fixture generation also records historical
size comparisons. This local artifact is optional and is not required by a clean build
or tests. Synthetic stress fixtures are repetitive; gzip is not a saved-file size or a
representative real-project compression benchmark.

For existing report JSON, compile/build first, then use
`node scripts/generateReport.js --input report.json --options options.json --out report.html`.
CLI-provided output options are still subject to environment overrides. Relative media
resolves beside the JSON input. Set `inlineSource: true` in options for single-file output.


# Public example and README screenshots

Run `node scripts/build.js`, then `node scripts/generateDemo.js` to execute the
tracked tests in `examples/demo/` and generate
`html-report/public-demo/report.html`. This self-contained example has 72 real Jest
cases across 11 files: 62 passing, two intentionally failing, four skipped and four
Todo cases, plus a suite setup error and an obsolete snapshot. The generator
checks those counts and replaces the local checkout path with
`/workspace/jest-html-reporters` before writing the public HTML. Attachments are
embedded; source links point to the tracked demonstration tests on GitHub.

Run `node scripts/captureReadme.cjs` to validate the generated report and refresh
seven images in `readmeStatic/`. Run `node scripts/recordDemo.cjs` to record real
browser interactions into the README `show.gif`; this also validates images, video
playback, downloads, logs, setup errors and snapshot details. GIF encoding requires
`ffmpeg` on PATH (or set `FFMPEG_PATH`). `CHROMIUM_PATH` can select an installed Chromium
browser. Commit the screenshots with both READMEs, then copy the generated HTML to
`report.html` on `Hazyzh/hazyzh.github.io`'s `master` branch. GitHub Pages serves it
at `https://hazyzh.github.io/report.html`.
