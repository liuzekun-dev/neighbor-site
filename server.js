'use strict';
/**
 * 入口：HTTP 服务 + 路由分发
 * 零第三方依赖，只用 Node.js 内置模块。
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { ROOT, PORT, HOST, UPLOAD_MAX_BYTES } = require('./src/config');
const { ensureAdmin, purgeExpiredSessions } = require('./src/auth');
const { send, sendHtml, sendJson, parseCookies } = require('./src/http-util');

const siteRoutes = require('./src/routes/site');
const adminRoutes = require('./src/routes/admin');

const PUBLIC_DIR = path.join(ROOT, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.pdf': 'application/pdf',
};

/** 静态文件安全解析：禁止路径穿越 */
function resolveStatic(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (p.includes('\0')) return null;
  const full = path.join(PUBLIC_DIR, path.normalize(p));
  const rel = path.relative(PUBLIC_DIR, full);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return full;
}

function serveStatic(req, res, urlPath) {
  const full = resolveStatic(urlPath);
  if (!full || !fs.existsSync(full) || !fs.statSync(full).isFile()) return false;

  const ext = path.extname(full).toLowerCase();
  const stat = fs.statSync(full);
  const isHashed = /assets\/(svg|img|css|js)\//.test(urlPath.replace(/\\/g, '/'));
  const cacheControl = isHashed ? 'public, max-age=86400' : 'public, max-age=300';

  const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag, 'Cache-Control': cacheControl });
    res.end();
    return true;
  }

  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    ETag: etag,
    'X-Content-Type-Options': 'nosniff',
  };
  // SVG 作为图片时禁止执行脚本
  if (ext === '.svg') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";

  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end(), true;
  fs.createReadStream(full).pipe(res);
  return true;
}

/** 路由匹配表：按注册顺序匹配，先注册的优先 */
function buildRoutes() {
  const routes = [];
  const add = (method, pattern, handler) => {
    const keys = [];

    // 保留根路径与显式结尾斜杠的语义区别：
    //   '/'        → 只匹配 '/'
    //   '/admin/'  → 只匹配 '/admin/'
    //   '/admin'   → 匹配 '/admin' 与 '/admin/'（尾斜杠可选）
    const explicitSlash = pattern.length > 1 && pattern.endsWith('/');
    const p = pattern.replace(/\/+$/, '') || '/';

    const escaped = p
      .replace(/[.+?^${}()|[\]\\]/g, (s) => '\\' + s)
      .replace(/\*/g, '.*')
      .replace(/:(\w+)/g, (_, k) => {
        keys.push(k);
        return '([^/]+)';
      });

    const tail = p === '/' ? '' : explicitSlash ? '/' : '/?';
    routes.push({ method, regex: new RegExp(`^${escaped}${tail}$`), keys, handler });
  };
  return {
    add,
    get: (p, h) => add('GET', p, h),
    post: (p, h) => add('POST', p, h),
    match(method, pathname) {
      for (const r of routes) {
        if (r.method !== method && !(method === 'HEAD' && r.method === 'GET')) continue;
        const m = r.regex.exec(pathname);
        if (m) {
          const params = {};
          r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
          return { handler: r.handler, params };
        }
      }
      return null;
    },
  };
}

const routes = buildRoutes();
siteRoutes(routes);
adminRoutes(routes);

/* ------------------------------------------------------------------ */
/* 服务                                                               */
/* ------------------------------------------------------------------ */
const server = http.createServer(async (req, res) => {
  const started = Date.now();
  let pathname = '/';
  let searchQuery = '';

  try {
    const u = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    pathname = u.pathname;
    searchQuery = u.search;

    req.query = Object.fromEntries(u.searchParams.entries());
    req.cookies = parseCookies(req);
    req.urlPath = pathname;

    // 1) 业务路由（含 robots.txt / sitemap.xml 等动态输出）
    const hit = routes.match(req.method, pathname);
    if (hit) {
      await hit.handler(req, res, hit.params);
      return;
    }

    // 2) 静态资源
    const STATIC_PREFIXES = ['/assets/', '/uploads/', '/css/', '/js/', '/img/', '/fonts/'];
    if (STATIC_PREFIXES.some((p) => pathname.startsWith(p)) || pathname === '/favicon.ico') {
      if (pathname === '/favicon.ico') {
        if (serveStatic(req, res, '/assets/svg/favicon.svg')) return;
      }
      if (serveStatic(req, res, pathname)) return;
      send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
      return;
    }

    // 3) 兜底
    if (pathname.startsWith('/admin')) {
      sendHtml(res, '<h1>404 页面不存在</h1><p><a href="/admin/">返回后台</a></p>', 404);
      return;
    }
    sendHtml(res, '<h1>404 页面不存在</h1><p><a href="/">返回首页</a></p>', 404);
  } catch (err) {
    const isBodyLimit = err && err.code === 'BODY_TOO_LARGE';
    console.error(`[${new Date().toISOString()}] ${req.method} ${pathname} →`, err);
    if (!res.headersSent) {
      if (isBodyLimit) sendJson(res, { ok: false, message: '提交内容过大' }, 413);
      else if (pathname.startsWith('/admin') || pathname.startsWith('/api')) sendJson(res, { ok: false, message: '服务器内部错误' }, 500);
      else sendHtml(res, '<h1>服务器内部错误</h1><p>请稍后再试。</p>', 500);
    } else {
      res.end();
    }
  } finally {
    if (process.env.ACCESS_LOG !== '0') {
      const ms = Date.now() - started;
      console.log(`${new Date().toISOString().slice(11, 19)} ${String(req.method).padEnd(4)} ${res.statusCode} ${ms}ms ${pathname}${searchQuery}`);
    }
  }
});

// 启动前准备
const adminInfo = ensureAdmin();
purgeExpiredSessions();
setInterval(purgeExpiredSessions, 3600 * 1000).unref();

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  ┌───────────────────────────────────────────────┐');
  console.log('  │  社区商业集团官网 · 本地服务已启动            │');
  console.log('  └───────────────────────────────────────────────┘');
  console.log(`  前台首页   http://${HOST}:${PORT}/`);
  console.log(`  后台管理   http://${HOST}:${PORT}/admin/`);
  if (adminInfo.created) {
    console.log(`  初始账号   ${adminInfo.username} / ${adminInfo.password}   ← 请登录后立即修改`);
  }
  console.log('');
});

process.on('SIGINT', () => {
  console.log('\n正在关闭服务…');
  server.close(() => process.exit(0));
});

module.exports = server;
