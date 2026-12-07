'use strict';
/**
 * 用 headless Chrome 对页面截图，便于人工核对视觉效果
 * 用法：node scripts/shoot.js [页面路径...]
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const CHROME =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = path.join(__dirname, '..', '_shots');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';

const DEFAULT_PAGES = [
  ['home', '/'],
  ['about', '/about.html'],
  ['product', '/product.html'],
  ['detail', '/detail/smart-market.html'],
  ['mode', '/mode.html'],
  ['duty', '/duty.html'],
  ['news', '/news.html'],
  ['article', '/article/1.html'],
  ['contact', '/contact.html'],
];

function shoot(name, urlPath, width = 1440, height = 1000) {
  const out = path.join(OUT_DIR, `${name}.png`);
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--virtual-time-budget=4000',
    '--window-size=' + width + ',' + height,
    '--screenshot=' + out,
    BASE + urlPath,
  ];
  try {
    execFileSync(CHROME, args, { stdio: 'ignore', timeout: 60000 });
    const size = fs.statSync(out).size;
    return { ok: true, size };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function timeline(name, urlPath, width = 1440, height = 9000) {
  // 整页截图用 --window-size 拉高 + 固定视口
  return shoot(name, urlPath, width, height);
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const pages = process.argv.slice(2).length
    ? process.argv.slice(2).map((p, i) => [`p${i + 1}`, p])
    : DEFAULT_PAGES;

  for (const [name, urlPath] of pages) {
    const r = shoot(name, urlPath);
    console.log(r.ok ? `✔ ${name.padEnd(10)} ${(r.size / 1024).toFixed(0)}KB` : `✘ ${name} ${r.error}`);
  }
}

main();
