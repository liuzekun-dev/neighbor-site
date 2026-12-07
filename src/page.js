'use strict';
/**
 * 页面渲染器：拼装公共布局 + 页面内容
 */
const path = require('node:path');
const { renderString } = require('./template');
const { settings, buildNav, listCategories, listBusinesses } = require('./services/content');

const LAYOUT_FILE = path.join(__dirname, 'views', 'partials', 'index.html');
const PAGES_DIR = path.join(__dirname, 'views', 'pages');

// 布局与片段都很小，启动时读进内存即可
const fs = require('node:fs');
const LAYOUT_TPL = fs.readFileSync(LAYOUT_FILE, 'utf8');
const pageCache = new Map();

function loadPage(name) {
  if (pageCache.has(name)) return pageCache.get(name);
  const file = path.join(PAGES_DIR, name.endsWith('.html') ? name : `${name}.html`);
  const src = fs.readFileSync(file, 'utf8');
  pageCache.set(name, src);
  return src;
}

const NAV_KEYS = ['index', 'about', 'product', 'mode', 'duty', 'news', 'contact'];

/**
 * 渲染一个完整页面
 * @param {object} opts
 * @param {string} opts.pageKey    页面标识（决定导航高亮）
 * @param {string} opts.content    页面主体 HTML（已渲染）
 * @param {string} opts.pageCss    对应的样式/脚本名，如 'home'
 * @param {string} opts.pageTitle
 */
function renderPage(opts) {
  const s = settings();
  const nav = buildNav();

  const key = opts.navKey || opts.pageKey;

  nav.forEach((item) => {
    const isActive = item.key === key && NAV_KEYS.includes(key);
    item.isActiveClass = isActive ? 'is-active' : '';
    item.ariaCurrent = isActive ? 'aria-current="page"' : '';
  });

  const layout = LAYOUT_TPL.replace('{{CONTENT}}', () => opts.content);

  const scope = Object.create(null);
  Object.assign(scope, {
    settings: s,
    nav,
    footerBusinesses: listBusinesses().map((b) => ({ slug: b.slug, name: b.name })),
    footerCategories: listCategories(),
    pageKey: opts.pageKey,
    pageCss: opts.pageCss || opts.pageKey,
    pageTitle: opts.pageTitle || `${s.site_name} · ${s.site_desc}`,
    pageDesc: opts.pageDesc || `${s.site_name}——${s.site_desc}。${s.site_slogan}`,
    pageKeywords: opts.pageKeywords || `${s.site_short},社区商业,邻里中心,智慧农贸,便民生活圈`,
    canonical: opts.canonical || '',
    headerClass: opts.headerClass ?? '',
    bodyClass: opts.bodyClass || '',
    headExtra: opts.headExtra || '',
  });

  return renderString(layout, scope);
}

/**
 * 渲染 views/pages 下的页面主体片段
 * 自动为数组补齐常用派生字段：
 *   index（从 1 开始）、no（两位序号 01/02）、isFirst、isLast
 */
function decorate(list) {
  if (!Array.isArray(list)) return list;
  list.forEach((item, i) => {
    if (item && typeof item === 'object') {
      if (item.index === undefined) item.index = i + 1;
      if (item.no === undefined) item.no = String(i + 1).padStart(2, '0');
      if (item.isFirst === undefined) item.isFirst = i === 0;
      if (item.isLast === undefined) item.isLast = i === list.length - 1;
    }
  });
  return list;
}

function renderPageBody(name, data = {}) {
  const src = loadPage(name);
  const scope = Object.create(null);
  Object.assign(scope, data);

  // 为常见列表补齐派生字段
  for (const key of ['banners', 'businesses', 'news', 'projects', 'list', 'cats', 'others', 'related', 'honors', 'media', 'history', 'culture']) {
    decorate(scope[key]);
  }
  if (scope.list && scope.list.items) decorate(scope.list.items);

  return renderString(src, scope);
}

module.exports = { renderPage, renderPageBody, loadPage };
