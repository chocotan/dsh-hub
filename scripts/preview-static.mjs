#!/usr/bin/env node
/**
 * Zero-dependency local static HTTP server for previewing and QA-testing `dist/`.
 *
 * Usage:
 *   node scripts/preview-static.mjs [--dir dist] [--port 4322] [--base-path /]
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { getArgValue } from './lib/db-path.mjs';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const rootDir = resolve(getArgValue('--dir') || 'dist');
const port = Number.parseInt(getArgValue('--port') || '4322', 10) || 4322;
const rawBase = (getArgValue('--base-path') || '/').trim();
const basePath = rawBase === '/' ? '' : `/${rawBase.replace(/^\/+|\/+$/g, '')}`;

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  let pathname = decodeURIComponent(url.pathname);
  if (basePath) {
    if (pathname === basePath) pathname = '/';
    else if (pathname.startsWith(`${basePath}/`)) pathname = pathname.slice(basePath.length);
    else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found (outside base path)');
      return;
    }
  }

  const safePath = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  let target = join(rootDir, safePath);

  if (existsSync(target) && statSync(target).isDirectory()) {
    target = join(target, 'index.html');
  } else if (!existsSync(target) && !extname(target)) {
    const dirIndex = join(target, 'index.html');
    if (existsSync(dirIndex)) target = dirIndex;
  }

  if (!target.startsWith(rootDir) || !existsSync(target) || statSync(target).isDirectory()) {
    const notFound = join(rootDir, '404.html');
    if (existsSync(notFound)) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      createReadStream(notFound).pipe(res);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = extname(target).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*',
  });
  createReadStream(target).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`[preview-static] Serving ${rootDir} at http://127.0.0.1:${port}${basePath || '/'}`);
});
