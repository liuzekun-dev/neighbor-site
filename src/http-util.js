'use strict';
/**
 * HTTP 通用工具：请求体解析、multipart 上传、cookie、响应封装
 */
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { escapeHtml } = require('./template');

/* ------------------------------------------------------------------ */
/* 响应                                                               */
/* ------------------------------------------------------------------ */
function send(res, status, body, headers = {}) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ''), 'utf8');
  res.writeHead(status, {
    'Content-Length': buf.length,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...headers,
  });
  res.end(buf);
}

function sendHtml(res, html, status = 200, headers = {}) {
  send(res, status, html, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    ...headers,
  });
}

function sendJson(res, data, status = 200, headers = {}) {
  send(res, status, JSON.stringify(data), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
}

function redirect(res, location, headers = {}) {
  send(res, 302, '', { Location: location, ...headers });
}

/* ------------------------------------------------------------------ */
/* Cookie                                                             */
/* ------------------------------------------------------------------ */
function parseCookies(req) {
  const raw = req.headers.cookie || '';
  const out = {};
  raw.split(';').forEach((pair) => {
    const i = pair.indexOf('=');
    if (i < 0) return;
    const k = pair.slice(0, i).trim();
    const v = pair.slice(i + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  });
  return out;
}

function serializeCookie(name, value, { maxAge, httpOnly = true, sameSite = 'Lax', path: p = '/', secure = false } = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${p}`, `SameSite=${sameSite}`];
  if (httpOnly) parts.push('HttpOnly');
  if (secure) parts.push('Secure');
  if (maxAge !== undefined) parts.push(`Max-Age=${Math.floor(maxAge)}`);
  return parts.join('; ');
}

/* ------------------------------------------------------------------ */
/* 请求体解析                                                          */
/* ------------------------------------------------------------------ */
function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        // 超限后丢弃后续数据，但继续读到 end，保证能正常回 413（否则客户端收到 RST）
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(c);
    });

    req.on('end', () => {
      if (tooLarge) {
        reject(Object.assign(new Error('请求体过大'), { code: 'BODY_TOO_LARGE' }));
      } else {
        resolve(Buffer.concat(chunks));
      }
    });

    req.on('error', (err) => {
      if (!req.destroyed || tooLarge) {
        reject(Object.assign(new Error('请求体过大'), { code: 'BODY_TOO_LARGE' }));
      } else {
        reject(err);
      }
    });
  });
}

function parseUrlEncoded(text) {
  const out = Object.create(null);
  new URLSearchParams(text).forEach((v, k) => {
    if (out[k] === undefined) out[k] = v;
    else out[k] = [].concat(out[k], v);
  });
  return out;
}

/**
 * 解析 multipart/form-data
 * 返回 { fields: {}, files: { fieldName: { filename, mime, data:Buffer } } }
 */
function parseMultipart(buffer, boundary) {
  const fields = Object.create(null);
  const files = Object.create(null);
  if (!boundary) return { fields, files };

  const delim = Buffer.from(`--${boundary}`);
  let pos = 0;

  while (pos < buffer.length) {
    const start = buffer.indexOf(delim, pos);
    if (start === -1) break;
    let partStart = start + delim.length;
    // 结束符 --
    if (buffer.slice(partStart, partStart + 2).toString() === '--') break;
    // 跳过 CRLF
    if (buffer[partStart] === 13 && buffer[partStart + 1] === 10) partStart += 2;

    const nextDelim = buffer.indexOf(delim, partStart);
    if (nextDelim === -1) break;
    const partBuf = buffer.slice(partStart, nextDelim - 2); // 去掉尾随 CRLF
    pos = nextDelim;

    const headerEnd = partBuf.indexOf('\r\n\r\n');
    if (headerEnd === -1) continue;
    const headerText = partBuf.slice(0, headerEnd).toString('utf8');
    const content = partBuf.slice(headerEnd + 4);

    const nameMatch = /name="([^"]*)"/i.exec(headerText);
    const filenameMatch = /filename="([^"]*)"/i.exec(headerText);
    const typeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headerText);
    if (!nameMatch) continue;
    const fieldName = nameMatch[1];

    if (filenameMatch && filenameMatch[1]) {
      files[fieldName] = {
        filename: filenameMatch[1],
        mime: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
        data: content,
      };
    } else {
      fields[fieldName] = content.toString('utf8');
    }
  }
  return { fields, files };
}

/**
 * 读取并解析请求体（自动识别 urlencoded / json / multipart）
 */
async function parseRequest(req, limit = 1024 * 1024) {
  const ct = (req.headers['content-type'] || '').toLowerCase();
  const raw = await readBody(req, limit);

  if (ct.includes('application/json')) {
    let body = {};
    try {
      body = JSON.parse(raw.toString('utf8') || '{}');
    } catch {
      body = {};
    }
    return { fields: body, files: {}, raw };
  }

  if (ct.includes('multipart/form-data')) {
    const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(req.headers['content-type'] || '');
    const boundary = m ? (m[1] || m[2]).trim() : '';
    return parseMultipart(raw, boundary);
  }

  return { fields: parseUrlEncoded(raw.toString('utf8')), files: {}, raw };
}

/* ------------------------------------------------------------------ */
/* 工具                                                               */
/* ------------------------------------------------------------------ */
function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || '';
}

function randomId(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex');
}

/** 富文本清洗：只保留白名单标签，剔除脚本与事件属性 */
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'span', 'div',
  'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'blockquote', 'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr',
  'section', 'article', 'font',
]);

const ALLOWED_ATTRS = new Set([
  'href', 'src', 'alt', 'title', 'class', 'style', 'target', 'rel',
  'width', 'height', 'align', 'colspan', 'rowspan',
  'color', 'size', 'face',
]);

/** 危险协议 */
const DANGEROUS_URL = /^(javascript|vbscript|data:text\/html)/i;

function sanitizeHtml(input) {
  if (!input) return '';
  let html = String(input);

  // 先移除整段脚本/样式块
  html = html.replace(/<(script|style|iframe|object|embed|form|input|textarea|button|link|meta)[\s\S]*?<\/\1\s*>/gi, '');
  html = html.replace(/<(script|style|iframe|object|embed|form|input|textarea|button|link|meta)\b[^>]*\/?>/gi, '');
  // 移除注释
  html = html.replace(/<!--[\s\S]*?-->/g, '');

  // 逐标签过滤
  html = html.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^>]*)?)\/?>/g, (full, tagName, attrs) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';

    const isClosing = full.startsWith('</');
    if (isClosing) return `</${tag}>`;

    let cleaned = '';
    const attrRe = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let a;
    while ((a = attrRe.exec(attrs || ''))) {
      const name = a[1].toLowerCase();
      const value = (a[2] ?? a[3] ?? a[4] ?? '').trim();
      if (!ALLOWED_ATTRS.has(name)) continue;
      if (name.startsWith('on')) continue;
      if ((name === 'href' || name === 'src') && DANGEROUS_URL.test(value)) continue;
      cleaned += ` ${name}="${escapeHtml(value)}"`;
    }

    // 外链自动加 rel
    if (tag === 'a' && /href="https?:\/\//.test(cleaned) && !/rel=/.test(cleaned)) {
      cleaned += ' rel="noopener noreferrer"';
    }

    return `<${tag}${cleaned}>`;
  });

  return html.trim();
}

/** 从 HTML 提取纯文本摘要 */
function htmlToText(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text, n = 120) {
  const s = String(text || '');
  return s.length > n ? s.slice(0, n) + '…' : s;
}

/** 保存上传文件 */
function saveUpload(file, uploadsDir, allowedExts) {
  if (!file || !file.data || file.data.length === 0) return null;
  const ext = path.extname(file.filename || '').toLowerCase();
  if (!allowedExts.includes(ext)) {
    throw Object.assign(new Error(`不支持的文件类型：${ext || '未知'}`), { code: 'BAD_EXT' });
  }
  const base = path
    .basename(file.filename, ext)
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '_')
    .slice(0, 40) || 'file';
  const name = `${Date.now()}_${randomId(4)}_${base}${ext}`;
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(uploadsDir, name), file.data);
  return `/uploads/${name}`;
}

module.exports = {
  send,
  sendHtml,
  sendJson,
  redirect,
  parseCookies,
  serializeCookie,
  parseRequest,
  getClientIp,
  randomId,
  sanitizeHtml,
  htmlToText,
  truncate,
  saveUpload,
  escapeHtml,
};
