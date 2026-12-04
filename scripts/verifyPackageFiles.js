const fs = require('fs');
const path = require('path');
const os = require('os');
const { createRequire, builtinModules } = require('module');
const { execFileSync } = require('child_process');
const assert = require('assert');
const root = path.resolve(__dirname, '..');
const pkg = require('../package.json');
const normalize = (value) => value && value.replace(/^\.\//, '');
const files = new Set(pkg.files.map(normalize));
const required = [
  pkg.main,
  pkg.types,
  'helper.js',
  'helper.d.ts',
  'report-data.js',
  'report-data.d.ts',
  'dist/index.html',
  'dist/index.js',
  'dist/singleFile.html',
  'changeLog.md',
].map(normalize);
assert.equal(normalize(pkg.types), 'index.d.ts');
for (const file of required) {
  assert(files.has(file), `package.json files must include ${file}`);
  assert(fs.existsSync(path.join(root, file)), `Build output missing: ${file}`);
}
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'jhr-package-'));
try {
  const archive = path.join(temporary, 'package.tgz');
  const yarn =
    process.env.YARN_CLI_PATH ||
    (process.env.npm_execpath && /yarn/.test(process.env.npm_execpath)
      ? process.env.npm_execpath
      : null);
  if (yarn)
    execFileSync(process.execPath, [yarn, 'pack', '--filename', archive], {
      cwd: root,
      stdio: 'pipe',
    });
  else {
    const result = JSON.parse(
      execFileSync('npm', ['pack', '--json', '--pack-destination', temporary], {
        cwd: root,
        encoding: 'utf8',
      })
    );
    fs.renameSync(path.join(temporary, result[0].filename), archive);
  }
  const entries = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
    .trim()
    .split('\n');
  for (const file of required)
    assert(entries.includes('package/' + file), `Packed file missing: ${file}`);
  assert(
    !entries.some((file) =>
      /(?:^|\/)(?:src|prototypes|node_modules|test)\//.test(file)
    ),
    'Source or dependencies leaked into package'
  );
  execFileSync('tar', ['-xzf', archive, '-C', temporary]);
  const packed = path.join(temporary, 'package');
  function copyRuntimeDependencies(
    manifestPath,
    destination,
    ancestors = new Set()
  ) {
    const resolver = createRequire(manifestPath);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    for (const name of Object.keys(manifest.dependencies || {})) {
      if (builtinModules.includes(name)) continue;
      const sourceManifest = resolver.resolve(name + '/package.json');
      assert(
        !ancestors.has(sourceManifest),
        'Unexpected runtime dependency cycle'
      );
      const target = path.join(destination, 'node_modules', name);
      fs.cpSync(path.dirname(sourceManifest), target, {
        recursive: true,
        dereference: true,
        filter: (source) => path.basename(source) !== 'node_modules',
      });
      copyRuntimeDependencies(
        sourceManifest,
        target,
        new Set([...ancestors, sourceManifest])
      );
    }
  }
  copyRuntimeDependencies(path.join(root, 'package.json'), packed);
  execFileSync(
    process.execPath,
    [
      path.join(__dirname, 'packageSmoke.js'),
      packed,
      path.join(temporary, 'reports'),
    ],
    { cwd: temporary, stdio: 'inherit' }
  );
  console.log(
    `Verified ${required.length} required package files and isolated package execution.`
  );
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
