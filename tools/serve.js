#!/usr/bin/env node
/*
 * 改书 Blast 静态服务器（无第三方依赖）。
 * 用法：node tools/serve.js [port]
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const port = Number(process.argv[2] || process.env.PORT || 9876);
const host = process.env.HOST || '0.0.0.0';
const root = path.resolve(__dirname, '..');
const allowedPort = Number.isInteger(port) && port >= 9600 && port <= 9999;
const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg', '.md', '.txt']);
if (!allowedPort) {
  console.error('端口必须在 9600-9999 之间');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers) {
  const base = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Access-Control-Allow-Origin': '*',
  };
  res.writeHead(status, { ...base, ...(headers || {}) });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'Method Not Allowed', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  let pathname;
  try {
    const url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch (err) {
    send(res, 400, 'Bad Request', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  if (pathname.endsWith('/')) pathname += 'index.html';
  const filePath = path.resolve(root, '.' + pathname);
  const segments = path.relative(root, filePath).split(path.sep);
  if ((filePath !== root && !filePath.startsWith(root + path.sep)) ||
      segments.some(segment => segment.startsWith('.'))) {
    send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'ETag': etag,
      'Vary': 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
    };
    const ifNoneMatch = req.headers['if-none-match'];
    if (ifNoneMatch && ifNoneMatch.split(',').some((tag) => tag.trim() === etag)) {
      res.writeHead(304, headers);
      res.end();
      return;
    }

    const acceptsGzip = /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
    let body = null;
    if (acceptsGzip && COMPRESSIBLE.has(ext)) {
      try {
        body = zlib.gzipSync(fs.readFileSync(filePath), { level: 9 });
        headers['Content-Encoding'] = 'gzip';
        headers['Content-Length'] = body.length;
      } catch (err) {
        body = null;
      }
    }
    if (!body) headers['Content-Length'] = stat.size;

    res.writeHead(200, headers);
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    if (body) {
      res.end(body);
      return;
    }
    fs.createReadStream(filePath)
      .on('error', () => res.destroy())
      .pipe(res);
  });
});

server.on('error', (err) => {
  console.error('server error:', err.message);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`改书 Blast listening on http://${host}:${port}`);
  console.log(`root: ${root}`);
});
