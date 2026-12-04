'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const build = require('./build');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'html-report/dev');
const port = Number(process.env.PORT || 3000);
let busy = false,
  pending = false;
async function rebuild(typecheck = false) {
  if (busy) {
    pending = true;
    return;
  }
  busy = true;
  try {
    await build({ typecheck });
    const input = require('../test/fixtures/report.cjs')().sample;
    const logoImg = input._reporterOptions.logoImg?.replace(
      'data:image/.png',
      'data:image/png'
    );
    require('../report-data.js').writeReport(
      input,
      {
        publicPath: output,
        filename: 'index.html',
        inlineSource: true,
        openReport: false,
        logoImgPath: undefined,
        logoImg,
      },
      { baseDir: root }
    );
    console.log(
      `Preview ready: http://127.0.0.1:${port}/ (refresh after edits)`
    );
  } catch (error) {
    console.error(error);
  } finally {
    busy = false;
    if (pending) {
      pending = false;
      void rebuild();
    }
  }
}
async function main() {
  await rebuild(true);
  let timer;
  for (const directory of ['src', 'templates'])
    fs.watch(path.join(root, directory), { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void rebuild();
      }, 100);
    });
  http
    .createServer((request, response) => {
      try {
        const pathname = decodeURIComponent(
          new URL(request.url, 'http://localhost').pathname
        );
        const file = path.resolve(
          output,
          '.' + (pathname === '/' ? '/index.html' : pathname)
        );
        if (!file.startsWith(output + path.sep)) {
          response.writeHead(403);
          response.end('Forbidden');
          return;
        }
        fs.readFile(file, (error, content) => {
          if (error) {
            response.writeHead(404);
            response.end('Not found');
            return;
          }
          response.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          });
          response.end(content);
        });
      } catch {
        response.writeHead(400);
        response.end('Invalid request');
      }
    })
    .listen(port, '127.0.0.1');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
