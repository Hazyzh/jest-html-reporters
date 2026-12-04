'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');

async function build({ typecheck = true } = {}) {
  if (typecheck) {
    const tsc = require.resolve('typescript/bin/tsc');
    execFileSync(process.execPath, [tsc, '-p', 'build'], {
      cwd: root,
      stdio: 'inherit',
    });
    execFileSync(process.execPath, [tsc, '-p', 'tsconfig.json'], {
      cwd: root,
      stdio: 'inherit',
    });
  }
  const output = path.join(root, 'dist');
  const bundle = await esbuild.build({
    entryPoints: [path.join(root, 'src/report.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
    metafile: true,
    legalComments: 'inline',
    define: {
      REPORT_VERSION: JSON.stringify(require('../package.json').version),
    },
  });
  const notices = new Map();
  for (const file of Object.keys(bundle.metafile.inputs)) {
    if (/node_modules\/(react|react-dom|antd|recharts)\//.test(file)) {
      throw new Error(`Unexpected legacy viewer dependency in bundle: ${file}`);
    }
    if (!file.includes('node_modules/')) continue;
    let directory = path.dirname(path.resolve(root, file));
    while (directory !== path.dirname(directory)) {
      const manifest = path.join(directory, 'package.json');
      if (fs.existsSync(manifest)) {
        const metadata = JSON.parse(fs.readFileSync(manifest, 'utf8'));
        if (metadata.name) {
          const license = fs
            .readdirSync(directory)
            .find((name) => /^license(?:[-.]|$)/i.test(name));
          if (!license)
            throw new Error(
              `Missing bundled dependency license: ${metadata.name}`
            );
          notices.set(
            `${metadata.name}@${metadata.version}`,
            fs.readFileSync(path.join(directory, license), 'utf8')
          );
          break;
        }
      }
      directory = path.dirname(directory);
    }
  }
  // Keep complete third-party notices in both the standalone HTML and resource JS.
  const banner = [...notices]
    .map(([name, license]) =>
      `${name}\n${license}`
        .split(/\r?\n/)
        .map((line) => `// ${line}`)
        .join('\n')
    )
    .join('\n');
  const js = `${banner}\n${bundle.outputFiles[0].text}`.replace(
    /<\/script/gi,
    '<\\/script'
  );
  const css = await esbuild.transform(
    fs.readFileSync(
      require.resolve('tabulator-tables/dist/css/tabulator.min.css'),
      'utf8'
    ) +
      '\n' +
      fs.readFileSync(path.join(root, 'src/report.css'), 'utf8'),
    { loader: 'css', minify: true }
  );
  const source = fs
    .readFileSync(path.join(root, 'templates/report.html'), 'utf8')
    .replace(
      /(<script\b[^>]*id="report-data"[^>]*>)\s*\/\* REPORT_DATA \*\/\s*(<\/script>)/g,
      '$1/* REPORT_DATA */$2'
    );
  const template = source.replace('/* REPORT_STYLES */', () => css.code);
  const single = template.replace('/* REPORT_SCRIPT */', () => js);
  const external = template
    .replace('/* REPORT_DATA */', '')
    .replace(
      /<script>\s*\/\* REPORT_SCRIPT \*\/\s*<\/script>/,
      '<script src="./<<<JEST-HTML-REPLACE-PLACEHOLDER>>>/index.js"></script>'
    );
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'singleFile.html'), single);
  fs.writeFileSync(path.join(output, 'index.html'), external);
  fs.writeFileSync(path.join(output, 'index.js'), js);
  // Keep diagnostics out of the published package file whitelist.
  fs.writeFileSync(
    path.join(output, 'bundle-meta.json'),
    JSON.stringify(bundle.metafile, null, 2)
  );
  console.log(
    `Built standalone viewer: ${Buffer.byteLength(single).toLocaleString()} bytes (single HTML template)`
  );
  return single;
}
module.exports = build;
if (require.main === module)
  build().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
