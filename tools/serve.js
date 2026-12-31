// A tiny web server for trying the site on your own computer: node tools/serve.js, then open the address it prints.
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const root = join(import.meta.dirname, '..');

// "slow" makes every answer wait, like a bad connection. The tests use it.
export function serve(port = 0, slow = 0) {
  const server = http.createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/[\\/]$/, '/index.html');
    try {
      await new Promise((resolve) => setTimeout(resolve, slow));
      const body = await readFile(join(root, path)); // normalize() has already removed every ".." that would lead out
      response.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] === import.meta.filename) {
  const server = await serve(8000);
  console.log(`http://localhost:${server.address().port}`);
}
