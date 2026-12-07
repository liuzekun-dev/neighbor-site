'use strict';
/**
 * 前台路由
 */
const { renderPage, renderPageBody } = require('../page');
const content = require('../services/content');
const { sendHtml, redirect, parseRequest, getClientIp, sendJson } = require('../http-util');
const { checkRateLimit } = require('../auth');
const { RATE_WINDOW_MS, RATE_MAX, NEWS_PAGE_SIZE } = require('../config');

/* ------------------------------------------------------------------ */
/* 静态内容数据（企业模式 / 社会责任 / 关于我们 / 招商）               */
/* ------------------------------------------------------------------ */
const ABOUT = require('../data/about');
const MODE = require('../data/mode');
const DUTY = require('../data/duty');

let idSeq = 0;

function page(opts) {
  const html = renderPage(opts);
  return html;
}

function sendPage(res, opts, status = 200) {
  sendHtml(res, renderPage(opts), status);
}

module.exports = function register(routes) {
  /* =============== 首页 =============== */
  routes.get('/', (req, res) => {
    const banners = content.homeBanners();
    const businesses = content.listBusinesses();
    const { items: news } = content.listArticles({ pageSize: 3 });
    const featured = content.listArticles({ pageSize: 6 });

    const body = renderPageBody('home', {
      banners,
      businesses,
      news,
      projects: ABOUT.projects,
      about: ABOUT,
      stats: ABOUT.stats,
      s: content.settings(),
    });

    sendPage(res, {
      pageKey: 'index',
      pageCss: 'home',
      headerClass: '',
      bodyClass: ' is-home',
      content: body,
      pageTitle: `${content.settings().site_name} · ${content.settings().site_desc}`,
      pageDesc: `${content.settings().site_short}——${content.settings().site_desc}，${content.settings().site_slogan}。`,
    });
  });

  /* =============== 关于我们 =============== */
  routes.get('/about.html', (req, res) => {
    const body = renderPageBody('about', { about: ABOUT, s: content.settings() });
    sendPage(res, {
      pageKey: 'about',
      pageCss: 'about',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `关于我们 · ${content.settings().site_name}`,
      pageDesc: ABOUT.intro.desc,
    });
  });

  /* =============== 集团业务列表 =============== */
  routes.get('/product.html', (req, res) => {
    const businesses = content.listBusinesses();
    const body = renderPageBody('product', { businesses });
    sendPage(res, {
      pageKey: 'product',
      pageCss: 'product',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `集团业务 · ${content.settings().site_name}`,
      pageDesc: '智慧农贸、邻里中心、团膳餐饮、特色街区 —— 一站式社区邻里生活服务中心的四大业务板块。',
    });
  });

  /* =============== 业务详情 =============== */
  routes.get('/detail/:slug.html', (req, res, params) => {
    // 兼容旧站地址 /detail/12.html（纯数字编号）→ 301 到对应当前业务页
    if (/^\d+$/.test(params.slug)) {
      const list = content.listBusinesses();
      const idx = Number(params.slug);
      const target = idx > 0 ? list[(idx - 1) % list.length] : list[0];
      if (target) return redirect(res, `/detail/${target.slug}.html`, 301);
    }

    const biz = content.getBusinessBySlug(params.slug);
    if (!biz) {
      sendPage(
        res,
        {
          pageKey: 'detail',
          pageCss: 'product',
          headerClass: 'site-header--solid',
          content: `<section class="section"><div class="container" style="text-align:center;padding:60px 0">
            <h1 style="font-size:2rem;margin-bottom:14px">该业务页面已下线或不存在</h1>
            <p style="color:var(--ink-3);margin-bottom:26px">请返回集团业务总览查看更多内容。</p>
            <a class="btn btn--primary" href="/product.html">返回集团业务</a></div></section>`,
          pageTitle: '页面不存在',
        },
        404
      );
      return;
    }
    const others = content.listBusinesses().filter((b) => b.slug !== biz.slug);
    const body = renderPageBody('detail', { biz, others });
    sendPage(res, {
      pageKey: 'detail',
      navKey: 'product',
      pageCss: 'product',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `${biz.name} · ${content.settings().site_name}`,
      pageDesc: biz.summary,
    });
  });

  /* =============== 企业模式 =============== */
  routes.get('/mode.html', (req, res) => {
    const body = renderPageBody('mode', { mode: MODE });
    sendPage(res, {
      pageKey: 'mode',
      pageCss: 'mode',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `企业模式 · ${content.settings().site_name}`,
      pageDesc: MODE.meta.desc,
    });
  });

  /* =============== 社会责任 =============== */
  routes.get('/duty.html', (req, res) => {
    const body = renderPageBody('duty', { duty: DUTY });
    sendPage(res, {
      pageKey: 'duty',
      pageCss: 'duty',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `社会责任 · ${content.settings().site_name}`,
      pageDesc: DUTY.meta.desc,
    });
  });

  /* =============== 新闻列表 =============== */
  routes.get('/news.html', (req, res) => {
    const cats = content.listCategories();
    const listed = content.withPager(
      content.listArticles({ page: req.query.page, pageSize: NEWS_PAGE_SIZE }),
      '/news.html'
    );
    const body = renderPageBody('news', {
      cats,
      list: listed,
      currentCat: null,
    });
    sendPage(res, {
      pageKey: 'news',
      pageCss: 'news',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `新闻资讯 · ${content.settings().site_name}`,
      pageDesc: '公司动态与媒体报道，了解好邻里最新进展。',
    });
  });

  routes.get('/news/:id.html', (req, res, params) => {
    const catId = Number(params.id);
    const cats = content.listCategories();
    const cat = cats.find((c) => c.id === catId);
    if (!cat) return redirect(res, '/news.html');

    cats.forEach((c) => {
      c.isActiveClass = c.id === catId ? 'is-active' : '';
    });

    const listed = content.withPager(
      content.listArticles({ categoryId: catId, page: req.query.page, pageSize: NEWS_PAGE_SIZE }),
      `/news/${catId}.html`
    );
    const body = renderPageBody('news', { cats, list: listed, currentCat: cat });
    sendPage(res, {
      pageKey: 'news',
      pageCss: 'news',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `${cat.name} · 新闻资讯 · ${content.settings().site_name}`,
      pageDesc: `${cat.name} —— 好邻里集团新闻资讯。`,
    });
  });

  /* =============== 新闻详情 =============== */
  routes.get('/article/:id.html', (req, res, params) => {
    const id = Number(params.id);
    const article = content.getArticle(id);
    if (!article) {
      sendPage(
        res,
        {
          pageKey: 'article',
          pageCss: 'news',
          headerClass: 'site-header--solid',
          content: `<section class="section"><div class="container" style="text-align:center;padding:60px 0">
            <h1 style="font-size:2rem;margin-bottom:14px">文章不存在或已删除</h1>
            <p style="color:var(--ink-3);margin-bottom:26px">该内容可能已被移除，请浏览其他资讯。</p>
            <a class="btn btn--primary" href="/news.html">返回新闻资讯</a></div></section>`,
          pageTitle: '文章不存在',
        },
        404
      );
      return;
    }

    content.bumpViews(id);
    const nav = content.adjacentArticles(id, article.category_id);
    const related = content.relatedArticles(id, article.category_id, 3);
    const cats = content.listCategories();

    const body = renderPageBody('article', {
      a: article,
      prev: nav.prev,
      next: nav.next,
      related,
      cats,
    });

    sendPage(res, {
      pageKey: 'article',
      navKey: 'news',
      pageCss: 'news',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `${article.title} · ${content.settings().site_name}`,
      pageDesc: article.summary,
      pageKeywords: `${article.category_name},${content.settings().site_short},${article.title}`,
    });
  });

  /* =============== 招商合作 =============== */
  routes.get('/contact.html', (req, res) => {
    const body = renderPageBody('contact', { s: content.settings(), ok: req.query.ok === '1' });
    sendPage(res, {
      pageKey: 'contact',
      pageCss: 'contact',
      headerClass: 'site-header--solid',
      content: body,
      pageTitle: `招商合作 · ${content.settings().site_name}`,
      pageDesc: '项目招商、商铺招商与合作留言 —— 欢迎与好邻里集团携手共赢。',
    });
  });

  /* =============== 留言提交 =============== */
  routes.post('/api/message', async (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`msg:${ip}`, RATE_WINDOW_MS, RATE_MAX);
    if (!rl.allowed) {
      return sendJson(res, { ok: false, message: '提交过于频繁，请稍后再试。' }, 429);
    }

    let fields;
    try {
      fields = (await parseRequest(req, 64 * 1024)).fields;
    } catch (e) {
      return sendJson(res, { ok: false, message: '提交内容格式有误。' }, 400);
    }

    const name = String(fields.name || '').trim();
    const phone = String(fields.phone || '').trim();
    const email = String(fields.email || '').trim();
    const company = String(fields.company || '').trim();
    const subject = String(fields.subject || '').trim();
    const message = String(fields.content || fields.message || '').trim();

    const errors = [];
    if (name.length < 2 || name.length > 30) errors.push('请填写 2-30 个字的称呼');
    if (!/^1[3-9]\d{9}$/.test(phone) && !/^0\d{2,3}-?\d{7,8}$/.test(phone)) {
      errors.push('请填写正确的手机号或座机号');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('邮箱格式不正确');
    if (message.length < 5) errors.push('请至少填写 5 个字的留言内容');
    if (message.length > 1000) errors.push('留言内容不能超过 1000 字');

    if (errors.length) {
      return sendJson(res, { ok: false, message: errors[0], errors }, 400);
    }

    const { run, get } = require('../db');
    run(
      `INSERT INTO messages(name, phone, email, company, subject, content, ip, ua)
       VALUES(?,?,?,?,?,?,?,?)`,
      name,
      phone,
      email,
      company,
      subject,
      message,
      ip,
      String(req.headers['user-agent'] || '').slice(0, 300)
    );
    const id = get('SELECT last_insert_rowid() AS id').id;

    // 记录访问来源
    console.log(`  ✉  新留言 #${id} 来自 ${name} ${phone}`);

    // 支持 AJAX 提交
    if ((req.headers['accept'] || '').includes('application/json') || req.headers['x-requested-with'] === 'fetch') {
      return sendJson(res, { ok: true, id, message: '留言已提交，我们会尽快与您联系。' });
    }
    return redirect(res, '/contact.html?ok=1#messages');
  });

  /* =============== SEO =============== */
  routes.get('/robots.txt', (req, res) => {
    const s = content.settings();
    const host = req.headers.host || 'localhost';
    const txt = `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: http://${host}/sitemap.xml\n`;
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(txt);
  });

  routes.get('/sitemap.xml', (req, res) => {
    const host = req.headers.host || 'localhost';
    const urls = ['/', '/about.html', '/product.html', '/mode.html', '/duty.html', '/news.html', '/contact.html'];
    content.listBusinesses().forEach((b) => urls.push(`/detail/${b.slug}.html`));
    content.listCategories().forEach((c) => urls.push(`/news/${c.id}.html`));
    content.listArticles({ pageSize: 500 }).items.forEach((a) => urls.push(`/article/${a.id}.html`));

    const body =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls.map((u) => `  <url><loc>http://${host}${u}</loc></url>`).join('\n') +
      `\n</urlset>`;

    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(body);
  });
};
