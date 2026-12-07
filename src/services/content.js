'use strict';
/**
 * 前台数据服务：把数据库里的内容组装成页面视图模型
 */
const { all, get, getSettings } = require('../db');
const { DEFAULT_SETTINGS } = require('../config');
const { htmlToText, truncate } = require('../http-util');

/* ------------------------------------------------------------------ */
/* 设置                                                               */
/* ------------------------------------------------------------------ */
function settings() {
  const db = getSettings();
  const merged = { ...DEFAULT_SETTINGS };
  for (const [k, v] of Object.entries(db)) {
    if (v !== '' && v !== null && v !== undefined) merged[k] = v;
  }
  return merged;
}

/* ------------------------------------------------------------------ */
/* 导航（固定结构，子项由后台「栏目」决定说明是否展示）                */
/* ------------------------------------------------------------------ */
function navigation() {
  const cats = all('SELECT id, name, slug FROM categories ORDER BY sort, id');
  const newsCats = cats.map((c) => ({ label: c.name, href: `/news/${c.id}.html` }));

  return [
    { key: 'index', label: '首页', href: '/' },
    {
      key: 'about',
      label: '关于我们',
      href: '/about.html',
      children: [
        { label: '公司简介', href: '/about.html#brief' },
        { label: '企业文化', href: '/about.html#culture' },
        { label: '发展历程', href: '/about.html#history' },
        { label: '荣誉资质', href: '/about.html#honor' },
        { label: '战略蓝图', href: '/about.html#aboutMap' },
        { label: '团队建设', href: '/about.html#team' },
      ],
    },
    { key: 'product', label: '集团业务', href: '/product.html', dynamic: 'business' },
    {
      key: 'mode',
      label: '企业模式',
      href: '/mode.html',
      children: [
        { label: '发展模式', href: '/mode.html#fzms' },
        { label: '企业产业链', href: '/mode.html#qycyl' },
        { label: '15分钟便民生活服务圈', href: '/mode.html#shfwq' },
        { label: '六化建设', href: '/mode.html#lhjs' },
      ],
    },
    {
      key: 'duty',
      label: '社会责任',
      href: '/duty.html',
      children: [
        { label: '社会责任', href: '/duty.html#shzr' },
        { label: '关爱帮扶', href: '/duty.html#gabf' },
        { label: '创文创卫', href: '/duty.html#cwcw' },
        { label: '振兴乡村', href: '/duty.html#zxxc' },
      ],
    },
    {
      key: 'news',
      label: '新闻资讯',
      href: '/news.html',
      children: newsCats.length ? newsCats : [{ label: '公司动态', href: '/news.html' }],
    },
    {
      key: 'contact',
      label: '招商合作',
      href: '/contact.html',
      children: [
        { label: '项目招商', href: '/contact.html#xmzs' },
        { label: '商铺招商', href: '/contact.html#xmzs' },
        { label: '合作留言', href: '/contact.html#messages' },
      ],
    },
  ];
}

/** 把「集团业务」子项动态填充为业务列表 */
function buildNav() {
  const nav = navigation();
  const biz = all('SELECT slug, name FROM businesses WHERE enabled = 1 ORDER BY sort, id');
  for (const item of nav) {
    if (item.dynamic === 'business') {
      delete item.dynamic;
      item.children = biz.map((b) => ({ label: b.name, href: `/detail/${b.slug}.html` }));
    }
  }
  return nav;
}

/* ------------------------------------------------------------------ */
/* 新闻                                                               */
/* ------------------------------------------------------------------ */
function listCategories() {
  return all('SELECT id, name, slug FROM categories ORDER BY sort, id');
}

function mapArticle(row, { withContent = false } = {}) {
  if (!row) return null;
  const plain = htmlToText(row.content);
  return {
    ...row,
    plain,
    summary: row.summary || truncate(plain, 110),
    dateShort: (row.published_at || '').slice(5, 10),
    dateFull: (row.published_at || '').slice(0, 10),
    cover: row.cover || `/assets/svg/news-default-${(row.id % 5) + 1}.svg`,
    contentHtml: withContent ? row.content : '',
  };
}

function listArticles({ categoryId = null, page = 1, pageSize = 8, featured = false } = {}) {
  const where = ["status = 'published'"];
  const params = [];
  if (categoryId) {
    where.push('category_id = ?');
    params.push(Number(categoryId));
  }
  const w = where.join(' AND ');
  const total = get(`SELECT COUNT(*) AS n FROM articles WHERE ${w}`, ...params).n;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(Math.max(1, Number(page) || 1), pages);
  const offset = (cur - 1) * pageSize;

  const order = featured ? 'is_top DESC, published_at DESC, id DESC' : 'published_at DESC, id DESC';
  const rows = all(
    `SELECT a.*, c.name AS category_name FROM articles a LEFT JOIN categories c ON c.id = a.category_id
     WHERE ${w} ORDER BY ${order} LIMIT ? OFFSET ?`,
    ...params,
    pageSize,
    offset
  );

  return {
    items: rows.map((r) => mapArticle(r)),
    total,
    pages,
    page: cur,
    pageSize,
  };
}

/**
 * 为列表结果附加分页链接元数据
 * @param {object} result listArticles 的返回值
 * @param {string} basePath 分页基础路径，如 '/news.html' 或 '/news/1.html'
 */
function withPager(result, basePath) {
  const { page, pages, total } = result;
  const url = (n) => (n === 1 ? basePath : `${basePath}?page=${n}`);

  // 生成页码：首页、末页、当前前后各 1，其余省略
  const nums = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) nums.push(n);
  }
  const pageLinks = [];
  let prev = 0;
  for (const n of nums) {
    if (prev && n - prev > 1) pageLinks.push({ isGap: true });
    pageLinks.push({ n, url: url(n), isCurrent: n === page });
    prev = n;
  }

  return {
    ...result,
    multiPage: pages > 1,
    hasPrev: page > 1,
    hasNext: page < pages,
    prevUrl: url(Math.max(1, page - 1)),
    nextUrl: url(Math.min(pages, page + 1)),
    pageLinks,
  };
}

function getArticle(id) {
  const row = get(
    `SELECT a.*, c.name AS category_name FROM articles a LEFT JOIN categories c ON c.id = a.category_id
     WHERE a.id = ? AND a.status = 'published'`,
    Number(id)
  );
  if (!row) return null;
  return mapArticle(row, { withContent: true });
}

function bumpViews(id) {
  const { run } = require('../db');
  run('UPDATE articles SET views = views + 1 WHERE id = ?', Number(id));
}

function adjacentArticles(id, categoryId) {
  const cur = get('SELECT published_at FROM articles WHERE id = ?', Number(id));
  if (!cur) return { prev: null, next: null };
  const prev = get(
    `SELECT id, title, published_at FROM articles WHERE status='published' AND (published_at > ? OR (published_at = ? AND id > ?))
     ORDER BY published_at ASC, id ASC LIMIT 1`,
    cur.published_at,
    cur.published_at,
    Number(id)
  );
  const next = get(
    `SELECT id, title, published_at FROM articles WHERE status='published' AND (published_at < ? OR (published_at = ? AND id < ?))
     ORDER BY published_at DESC, id DESC LIMIT 1`,
    cur.published_at,
    cur.published_at,
    Number(id)
  );
  return { prev, next };
}

function relatedArticles(id, categoryId, limit = 3) {
  const rows = all(
    `SELECT a.*, c.name AS category_name FROM articles a LEFT JOIN categories c ON c.id = a.category_id
     WHERE a.status='published' AND a.id <> ? ${categoryId ? 'AND a.category_id = ?' : ''}
     ORDER BY a.published_at DESC LIMIT ?`,
    ...[Number(id), ...(categoryId ? [Number(categoryId)] : []), limit]
  );
  // 不足时补足其他栏目
  if (rows.length < limit) {
    const extra = all(
      `SELECT a.*, c.name AS category_name FROM articles a LEFT JOIN categories c ON c.id = a.category_id
       WHERE a.status='published' AND a.id <> ? ORDER BY a.published_at DESC LIMIT ?`,
      Number(id),
      limit
    );
    for (const e of extra) {
      if (rows.length >= limit) break;
      if (!rows.find((r) => r.id === e.id)) rows.push(e);
    }
  }
  return rows.slice(0, limit).map((r) => mapArticle(r));
}

/* ------------------------------------------------------------------ */
/* 业务                                                               */
/* ------------------------------------------------------------------ */
function listBusinesses() {
  return all('SELECT * FROM businesses WHERE enabled = 1 ORDER BY sort, id').map((b) => ({
    ...b,
    tagList: String(b.tags || '')
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean),
  }));
}

function getBusinessBySlug(slug) {
  const b = get('SELECT * FROM businesses WHERE slug = ? AND enabled = 1', String(slug));
  if (!b) return null;
  return {
    ...b,
    tagList: String(b.tags || '')
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean),
  };
}

/* ------------------------------------------------------------------ */
/* 首页                                                                 */
/* ------------------------------------------------------------------ */
function homeBanners() {
  return all('SELECT * FROM banners WHERE enabled = 1 ORDER BY sort, id');
}

module.exports = {
  settings,
  buildNav,
  listCategories,
  listArticles,
  withPager,
  getArticle,
  bumpViews,
  adjacentArticles,
  relatedArticles,
  listBusinesses,
  getBusinessBySlug,
  homeBanners,
};
