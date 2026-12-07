'use strict';
/**
 * 页面体检：抓取本地站点各页面，检查
 *   - HTTP 状态
 *   - 未渲染的模板变量残留（{{ }}）
 *   - undefined / null / [object Object] 泄漏
 *   - 内联样式里是否出现 url() 为空
 *   - 页面标题与主要结构
 */
const http = require('node:http');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);

function fetchPage(pathname) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: HOST, port: PORT, path: pathname, timeout: 15000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => {
      req.destroy(new Error('timeout'));
    });
    req.on('error', reject);
  });
}

const PAGES = [
  '/',
  '/about.html',
  '/product.html',
  '/detail/smart-market.html',
  '/detail/neighbor-center.html',
  '/detail/dining.html',
  '/detail/time-street.html',
  '/mode.html',
  '/duty.html',
  '/news.html',
  '/news/1.html',
  '/article/1.html',
  '/contact.html',
  '/robots.txt',
  '/sitemap.xml',
  '/admin/',
  '/assets/svg/logo.svg',
  '/css/base.css',
  '/js/main.js',
];

const LEAK_PATTERNS = [
  { name: '模板残留 {{', re: /\{\{[^}]*\}\}/ },
  { name: 'undefined 泄漏', re: />(?:undefined|null)</ },
  { name: '[object Object]', re: /\[object Object\]/ },
  { name: '空图片地址', re: /src=""|url\(''\)|url\(\)/ },
  { name: 'NaN', re: />NaN</ },
];

async function main() {
  let problems = 0;
  for (const p of PAGES) {
    try {
      const res = await fetchPage(p);
      const isHtml = (res.headers['content-type'] || '').includes('text/html');
      const title = isHtml ? (/<title>([\s\S]*?)<\/title>/.exec(res.body) || [])[1] || '(无标题)' : '';

      const issues = [];
      if (res.status >= 400 && p !== '/admin/' ) issues.push(`HTTP ${res.status}`);
      for (const { name, re } of LEAK_PATTERNS) {
        if (!isHtml) break;
        const m = re.exec(res.body);
        if (m) {
          const idx = m.index;
          issues.push(`${name} → …${res.body.slice(Math.max(0, idx - 50), idx + 60).replace(/\s+/g, ' ')}…`);
        }
      }

      const ok = issues.length === 0;
      if (!ok) problems++;
      console.log(`${ok ? '✔' : '✘'} ${res.status} ${String(p).padEnd(34)} ${(res.body.length / 1024).toFixed(1).padStart(6)}KB  ${title}`);
      issues.forEach((i) => console.log(`     ↳ ${i}`));
    } catch (e) {
      problems++;
      console.log(`✘ ERR ${p} → ${e.message}`);
    }
  }
  console.log(problems ? `\n发现 ${problems} 个问题` : '\n全部通过');
  process.exit(problems ? 1 : 0);
}

main();
