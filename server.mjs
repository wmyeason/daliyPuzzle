/**
 * 轻量静态文件服务器（无 nginx 依赖）
 *
 * 用于 Docker 运行阶段托管 vite build 产物，支持：
 *  - 带 hash 的 assets 长缓存，index.html 不缓存
 *  - gzip 压缩、SPA 回退、/healthz 健康检查
 *
 * 环境变量：
 *  - PORT        监听端口，默认 8086
 *  - HOST        监听地址，默认 0.0.0.0
 *  - STATIC_DIR  静态目录，默认 ./dist（相对 server.mjs 所在目录）
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const gzipAsync = promisify(gzip);
const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, process.env.STATIC_DIR || 'dist');
const PORT = Number(process.env.PORT) || 8086;
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8'
};

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.svg', '.txt']);

function reply(res, status, headers, body) {
  res.writeHead(status, headers);
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      reply(res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method Not Allowed');
      return;
    }

    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (urlPath === '/healthz') {
      reply(res, 200, { 'Content-Type': 'text/plain; charset=utf-8' }, 'ok');
      return;
    }

    // 防目录穿越
    let filePath = resolve(ROOT, '.' + urlPath);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
      reply(res, 403, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Forbidden');
      return;
    }

    let info = await stat(filePath).catch(() => null);
    if (!info || info.isDirectory()) {
      // 带扩展名的静态资源缺失直接 404，其余路径回退到入口页（SPA）
      if (extname(urlPath)) {
        reply(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not Found');
        return;
      }
      filePath = join(ROOT, 'index.html');
      info = await stat(filePath).catch(() => null);
      if (!info) {
        reply(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not Found');
        return;
      }
    }

    const ext = extname(filePath).toLowerCase();
    const isHashedAsset = /\/assets\//.test(filePath.replace(/\\/g, '/'));
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
      Vary: 'Accept-Encoding'
    };

    let body = await readFile(filePath);
    const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (acceptsGzip && COMPRESSIBLE.has(ext) && body.length > 1024) {
      body = await gzipAsync(body);
      headers['Content-Encoding'] = 'gzip';
    }
    headers['Content-Length'] = body.length;

    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    reply(res, 500, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Internal Server Error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`daily-calendar-puzzle static server`);
  console.log(`root: ${ROOT}`);
  console.log(`listening on http://${HOST}:${PORT}`);
});
