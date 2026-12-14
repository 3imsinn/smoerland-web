import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';

import { buildSite } from './build.js';

const preview = process.argv.includes('--bluenote');
let queue = Promise.resolve();
const root = path.resolve('dist');
const port = Number(preview ? 4175 : process.env.PORT || 8080);
const types = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml; charset=utf-8']
]);

async function serve(request, response) {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (preview) {
      response.setHeader('Cache-Control', 'no-store');
      if (!path.extname(pathname) || pathname.endsWith('.html')) {
        try {
          await buildSite();
        } catch (error) {
          console.error(error);
          response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Vorschau fehlgeschlagen. Details im Terminal.');
          return;
        }
      }
    }
    const relativePath = pathname.endsWith('/') ? `${pathname}index.html` : preview && !path.extname(pathname) ? `${pathname}/index.html` : pathname;
    const filePath = path.resolve(root, `.${relativePath}`);
    if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
      response.writeHead(400).end('Bad request');
      return;
    }
    const body = await fs.readFile(filePath);
    response.writeHead(200, { 'Content-Type': types.get(path.extname(filePath)) || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
}

// A clean build replaces dist. Serialize preview reads with builds.
const server = http.createServer((request, response) => {
  if (preview) queue = queue.then(() => serve(request, response));
  else void serve(request, response);
});
server.listen(port, preview ? '127.0.0.1' : undefined, () =>
  console.log(`Serving dist at http://${preview ? '127.0.0.1' : 'localhost'}:${port}`));
