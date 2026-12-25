// Minimal static server for the checks. SITE_ROOT selects another checkout.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { port, siteRoot } from './site.mjs';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const relativePath = normalize(decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
  try {
    const body = await readFile(join(siteRoot, relativePath));
    response.writeHead(200, { 'Content-Type': contentTypes[extname(relativePath)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1');
