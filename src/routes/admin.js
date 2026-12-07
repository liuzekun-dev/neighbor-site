'use strict';
/**
 * 后台管理路由
 *   /admin/login   登录
 *   /admin/        控制台
 *   /admin/messages 留言管理
 *   /admin/articles 新闻管理
 *   /admin/categories 栏目
 *   /admin/businesses 业务板块
 *   /admin/banners 轮播
 *   /admin/settings 站点设置
 *   /admin/password 修改密码
 */
const fs = require('node:fs');
const path = require('node:path');
const { renderString } = require('../template');
const { all, get, run, setSetting } = require('../db');
const { ROOT, ADMIN_PAGE_SIZE, UPLOAD_MAX_BYTES, UPLOAD_EXTS } = require('../config');
const auth = require('../auth');
const {
  send,
  sendHtml,
  sendJson,
  redirect,
  parseRequest,
  getClientIp,
  serializeCookie,
  sanitizeHtml,
  htmlToText,
  truncate,
  saveUpload,
  escapeHtml,
} = require('../http-util');
const content = require('../services/content');

const VIEWS = path.join(__dirname, '..', 'views', 'admin');
const UPLOADS_DIR = path.join(ROOT, 'public', 'uploads');
const SESSION_COOKIE = auth.SESSION_COOKIE;

function view(name) {
  return fs.readFileSync(path.join(VIEWS, `${name}.html`), 'utf8');
}

const LAYOUT = view('layout');

const NAV_KEYS = {
  dashboard: '/admin/',
  articles: '/admin/articles',
  categories: '/admin/categories',
  businesses: '/admin/businesses',
  banners: '/admin/banners',
  messages: '/admin/messages',
  settings: '/admin/settings',
  password: '/admin/password',
};

/** 渲染后台页面 */
function renderAdmin(opts, session) {
  const settings = content.settings();
  const unreadCount = get('SELECT COUNT(*) AS n FROM messages WHERE is_read = 0').n;

  const nav = {};
  for (const k of Object.keys(NAV_KEYS)) nav[k] = NAV_KEYS[k] === (opts.active || '') ? 'is-active' : '';

  const layout = LAYOUT.replace('{{CONTENT}}', () => opts.content || '');
  const scope = Object.create(null);
  Object.assign(scope, {
    settings,
    nav,
    unreadCount,
    adminName: session ? session.username : '',
    adminInitial: session ? String(session.username).slice(0, 1).toUpperCase() : 'A',
    pageTitle: opts.pageTitle || '控制台',
    pageHeading: opts.pageHeading || opts.pageTitle || '控制台',
    topActions: opts.topActions || '',
    flash: opts.flash || '',
    flashType: opts.flashType || 'ok',
  });
  return renderString(layout, scope);
}

function sendAdmin(res, opts, session, status = 200) {
  sendHtml(res, renderAdmin(opts, session), status);
}

/** 取当前会话 */
function currentSession(req) {
  return auth.getSession(req.cookies ? req.cookies[SESSION_COOKIE] : null);
}

/** 要求登录，未登录跳转登录页（含 next 参数） */
function requireAuth(req, res) {
  const session = currentSession(req);
  if (!session) {
    const next = encodeURIComponent(req.url || '/admin/');
    redirect(res, `/admin/login?next=${next}`);
    return null;
  }
  return session;
}

/** 从 query 读取 flash 提示 */
function readFlash(req) {
  const map = {
    saved: ['已保存', 'ok'],
    created: ['已创建', 'ok'],
    deleted: ['已删除', 'ok'],
    updated: ['已更新', 'ok'],
    notfound: ['内容不存在或已删除', 'error'],
    invalid: ['提交内容有误，请检查后重试', 'error'],
    denied: ['操作不被允许', 'error'],
  };
  const f = map[req.query && req.query.ok];
  if (f) return { flash: f[0], flashType: f[1] };
  const e = req.query && req.query.err;
  if (e) return { flash: decodeURIComponent(e), flashType: 'error' };
  return {};
}

/** 分页链接工具 */
function pagerData(total, page, pageSize, baseUrl, extra = '') {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(Math.max(1, page), pages);
  const url = (n) => `${baseUrl}?${extra ? extra + '&' : ''}page=${n}`;
  const nums = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - cur) <= 1) nums.push(n);
  }
  const links = [];
  let prevN = 0;
  for (const n of nums) {
    if (prevN && n - prevN > 1) links.push({ gap: true });
    links.push({ n, url: url(n), current: n === cur });
    prevN = n;
  }
  return {
    pages,
    page: cur,
    total,
    links,
    hasPrev: cur > 1,
    hasNext: cur < pages,
    prevUrl: url(Math.max(1, cur - 1)),
    nextUrl: url(Math.min(pages, cur + 1)),
  };
}

const ICON = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H6M11.5 5.5L5 12l6.5 6.5"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4l5 5-9.5 9.5L4 20l1.5-6.5z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 12S5.6 5.8 12 5.8 21.8 12 21.8 12 18.4 18.2 12 18.2 2.2 12 2.2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>',
};

module.exports = function register(routes) {
  /* ================================================================ */
  /* 登录 / 登出                                                       */
  /* ================================================================ */
  routes.get('/admin/login', (req, res) => {
    if (currentSession(req)) return redirect(res, '/admin/');

    const errorMap = {
      bad: '账号或密码不正确',
      rate: '尝试次数过多，请稍后再试',
      required: '请填写账号与密码',
    };
    const html = renderString(view('login'), {
      settings: content.settings(),
      error: errorMap[req.query.e] || '',
      username: '',
    });
    sendHtml(res, html, req.query.e ? 401 : 200);
  });

  routes.post('/admin/login', async (req, res) => {
    const ip = getClientIp(req);
    const rl = auth.checkRateLimit(`login:${ip}`, 10 * 60 * 1000, 10);
    if (!rl.allowed) return redirect(res, '/admin/login?e=rate');

    const { fields } = await parseRequest(req, 16 * 1024);
    const username = String(fields.username || '').trim();
    const password = String(fields.password || '');

    if (!username || !password) return redirect(res, '/admin/login?e=required');

    const admin = auth.verifyLogin(username, password);
    if (!admin) return redirect(res, '/admin/login?e=bad');

    const { token, expiresAt } = auth.createSession(admin.id);
    const secure = (req.headers['x-forwarded-proto'] || '').includes('https');
    const cookie = serializeCookie(SESSION_COOKIE, token, {
      maxAge: Math.floor((expiresAt - Date.now()) / 1000),
      secure,
    });

    let next = '/admin/';
    if (req.query && req.query.next && /^\/admin(\/|$)/.test(req.query.next)) next = req.query.next;

    send(res, 302, '', { Location: next, 'Set-Cookie': cookie });
  });

  routes.post('/admin/logout', (req, res) => {
    auth.destroySession(req.cookies ? req.cookies[SESSION_COOKIE] : null);
    send(res, 302, '', {
      Location: '/admin/login',
      'Set-Cookie': serializeCookie(SESSION_COOKIE, '', { maxAge: 0 }),
    });
  });

  /* ================================================================ */
  /* 控制台（注意：'/admin/' 必须注册在 '/admin' 之前，否则会被兜底重定向吞掉） */
  /* ================================================================ */
  routes.get('/admin/', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const counts = {
      articles: get("SELECT COUNT(*) AS n FROM articles WHERE status='published'").n,
      drafts: get("SELECT COUNT(*) AS n FROM articles WHERE status='draft'").n,
      messages: get('SELECT COUNT(*) AS n FROM messages').n,
      unread: get('SELECT COUNT(*) AS n FROM messages WHERE is_read=0').n,
      businesses: get('SELECT COUNT(*) AS n FROM businesses').n,
      views: get('SELECT COALESCE(SUM(views),0) AS n FROM articles').n,
    };

    const recentMessages = all('SELECT * FROM messages ORDER BY created_at DESC, id DESC LIMIT 5');
    const recentArticles = all(
      `SELECT a.*, c.name AS category_name FROM articles a LEFT JOIN categories c ON c.id = a.category_id
       ORDER BY a.updated_at DESC, a.id DESC LIMIT 5`
    );

    const body = renderString(view('dashboard'), {
      counts,
      recentMessages,
      recentArticles,
      today: new Date().toISOString().slice(0, 10),
    });

    sendAdmin(
      res,
      {
        active: '/admin/',
        pageTitle: '控制台',
        pageHeading: '控制台',
        content: body,
        topActions: '<a class="btn-adm btn-adm--primary" href="/admin/articles/new">' + ICON.plus + ' 发布新闻</a>',
      },
      session
    );
  });

  // /admin 无尾斜杠时补全（放在 '/admin/' 之后，避免抢占）
  routes.get('/admin', (req, res) => redirect(res, '/admin/'));

  /* ================================================================ */
  /* 留言管理                                                          */
  /* ================================================================ */
  routes.get('/admin/messages', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const filter = req.query.f || 'all'; // all | unread | read
    const keyword = (req.query.q || '').trim();
    const page = Number(req.query.page || 1);

    const where = [];
    const params = [];
    if (filter === 'unread') where.push('is_read = 0');
    if (filter === 'read') where.push('is_read = 1');
    if (keyword) {
      where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ? OR company LIKE ? OR content LIKE ?)');
      const kw = `%${keyword}%`;
      params.push(kw, kw, kw, kw, kw);
    }
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const total = get(`SELECT COUNT(*) AS n FROM messages ${w}`, ...params).n;
    const pager = pagerData(total, page, ADMIN_PAGE_SIZE, '/admin/messages', `f=${filter}&q=${encodeURIComponent(keyword)}`);
    const rows = all(
      `SELECT * FROM messages ${w} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      ...params,
      ADMIN_PAGE_SIZE,
      (pager.page - 1) * ADMIN_PAGE_SIZE
    );

    const counts = {
      all: get('SELECT COUNT(*) AS n FROM messages').n,
      unread: get('SELECT COUNT(*) AS n FROM messages WHERE is_read=0').n,
      read: get('SELECT COUNT(*) AS n FROM messages WHERE is_read=1').n,
    };

    const body = renderString(view('messages'), {
      rows: rows.map((r) => ({ ...r, preview: truncate(r.content, 70) })),
      pager,
      filter,
      keyword,
      counts,
      filterAll: filter === 'all' ? 'is-active' : '',
      filterUnread: filter === 'unread' ? 'is-active' : '',
      filterRead: filter === 'read' ? 'is-active' : '',
    });

    sendAdmin(
      res,
      {
        active: '/admin/messages',
        pageTitle: '留言管理',
        pageHeading: '留言管理',
        content: body,
        topActions: '<a class="btn-adm" href="/admin/messages/export">' + ICON.download + ' 导出 CSV</a>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.get('/admin/messages/export', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const rows = all('SELECT id, name, phone, email, company, subject, content, ip, is_read, created_at FROM messages ORDER BY id DESC');
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const header = ['编号', '称呼', '电话', '邮箱', '公司', '意向', '内容', 'IP', '状态', '提交时间'].join(',');
    const lines = rows.map((r) =>
      [r.id, r.name, r.phone, r.email, r.company, r.subject, r.content, r.ip, r.is_read ? '已读' : '未读', r.created_at].map(esc).join(',')
    );

    // 加 BOM 让 Excel 正确识别 UTF-8
    const csv = '\uFEFF' + [header, ...lines].join('\r\n');
    const filename = `messages_${new Date().toISOString().slice(0, 10)}.csv`;
    send(res, 200, csv, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    });
  });

  routes.get('/admin/messages/:id', (req, res, params) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const msg = get('SELECT * FROM messages WHERE id = ?', Number(params.id));
    if (!msg) return redirect(res, '/admin/messages?err=' + encodeURIComponent('留言不存在'));

    if (!msg.is_read) run('UPDATE messages SET is_read = 1 WHERE id = ?', msg.id);

    const body = renderString(view('message-detail'), { msg: { ...msg, is_read: 1 } });

    sendAdmin(
      res,
      {
        active: '/admin/messages',
        pageTitle: `留言 #${msg.id}`,
        pageHeading: `留言详情 #${msg.id}`,
        content: body,
        topActions:
          '<a class="btn-adm" href="/admin/messages">' + ICON.back + ' 返回列表</a>' +
          '<form method="post" action="/admin/messages/' + msg.id + '/delete" data-confirm="确定要删除这条留言吗？此操作不可恢复。" style="display:inline">' +
          '<button class="btn-adm btn-adm--danger" type="submit">' + ICON.trash + ' 删除</button></form>',
      },
      session
    );
  });

  routes.post('/admin/messages/:id/read', (req, res, params) => {
    if (!currentSession(req)) return sendJson(res, { ok: false }, 401);
    run('UPDATE messages SET is_read = 1 WHERE id = ?', Number(params.id));
    redirect(res, '/admin/messages?ok=updated');
  });

  routes.post('/admin/messages/:id/delete', (req, res, params) => {
    if (!requireAuth(req, res)) return;
    run('DELETE FROM messages WHERE id = ?', Number(params.id));
    redirect(res, '/admin/messages?ok=deleted');
  });

  routes.post('/admin/messages/read-all', (req, res) => {
    if (!requireAuth(req, res)) return;
    run('UPDATE messages SET is_read = 1 WHERE is_read = 0');
    redirect(res, '/admin/messages?ok=updated');
  });

  /* ================================================================ */
  /* 新闻管理                                                          */
  /* ================================================================ */
  routes.get('/admin/articles', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const catId = req.query.cat ? Number(req.query.cat) : 0;
    const status = req.query.status || '';
    const keyword = (req.query.q || '').trim();
    const page = Number(req.query.page || 1);

    const where = [];
    const params = [];
    if (catId) {
      where.push('a.category_id = ?');
      params.push(catId);
    }
    if (status === 'published' || status === 'draft') {
      where.push('a.status = ?');
      params.push(status);
    }
    if (keyword) {
      where.push('(a.title LIKE ? OR a.summary LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    const w = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const total = get(`SELECT COUNT(*) AS n FROM articles a ${w}`, ...params).n;
    const extra = new URLSearchParams({ ...(catId ? { cat: catId } : {}), ...(status ? { status } : {}), ...(keyword ? { q: keyword } : {}) }).toString();
    const pager = pagerData(total, page, ADMIN_PAGE_SIZE, '/admin/articles', extra);

    const rows = all(
      `SELECT a.*, c.name AS category_name FROM articles a LEFT JOIN categories c ON c.id = a.category_id
       ${w} ORDER BY a.is_top DESC, a.published_at DESC, a.id DESC LIMIT ? OFFSET ?`,
      ...params,
      ADMIN_PAGE_SIZE,
      (pager.page - 1) * ADMIN_PAGE_SIZE
    );

    const body = renderString(view('articles'), {
      rows: rows.map((r) => ({
        ...r,
        is_draft: r.status === 'draft',
        coverOrDefault: r.cover || `/assets/svg/news-default-${(r.id % 5) + 1}.svg`,
      })),
      pager,
      cats: all('SELECT * FROM categories ORDER BY sort, id').map((c) => ({
        ...c,
        chipClass: c.id === catId ? 'is-active' : '',
      })),
      catId,
      status,
      keyword,
      allChip: !catId ? 'is-active' : '',
      statusEmpty: status === '' ? 'selected' : '',
      statusPub: status === 'published' ? 'selected' : '',
      statusDraft: status === 'draft' ? 'selected' : '',
    });

    sendAdmin(
      res,
      {
        active: '/admin/articles',
        pageTitle: '新闻管理',
        pageHeading: '新闻管理',
        content: body,
        topActions: '<a class="btn-adm btn-adm--primary" href="/admin/articles/new">' + ICON.plus + ' 发布新闻</a>',
        ...readFlash(req),
      },
      session
    );
  });

  const articleForm = (article, error) => {
    const isNew = !article.id;
    const cats = all('SELECT * FROM categories ORDER BY sort, id').map((c) => ({
      ...c,
      selectedAttr: Number(article.category_id) === c.id ? 'selected' : '',
    }));
    return renderString(view('article-edit'), {
      a: {
        ...article,
        isPublished: (article.status || 'published') !== 'draft',
        isDraft: article.status === 'draft',
      },
      cats,
      error: error || '',
      isNew,
      formAction: isNew ? '/admin/articles/new' : `/admin/articles/${article.id}`,
    });
  };

  routes.get('/admin/articles/new', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const blank = {
      id: 0,
      title: '',
      category_id: (all('SELECT id FROM categories ORDER BY sort LIMIT 1')[0] || {}).id || null,
      summary: '',
      cover: '',
      content: '',
      source: content.settings().site_short,
      status: 'published',
      is_top: 0,
      views: 0,
      published_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };

    sendAdmin(
      res,
      {
        active: '/admin/articles',
        pageTitle: '发布新闻',
        pageHeading: '发布新闻',
        content: articleForm(blank),
        topActions: '<a class="btn-adm" href="/admin/articles">' + ICON.back + ' 返回列表</a>',
      },
      session
    );
  });

  routes.post('/admin/articles/new', async (req, res) => {
    if (!requireAuth(req, res)) return;

    let payload;
    try {
      payload = await parseRequest(req, UPLOAD_MAX_BYTES + 512 * 1024);
    } catch (e) {
      return redirect(res, '/admin/articles/new?err=' + encodeURIComponent('提交内容过大'));
    }

    const f = payload.fields;
    const title = String(f.title || '').trim();
    const catId = Number(f.category_id) || null;
    const contentHtml = sanitizeHtml(f.content || '');
    const summary = String(f.summary || '').trim();
    const status = f.status === 'draft' ? 'draft' : 'published';
    const publishedAt = String(f.published_at || '').trim() || new Date().toISOString().slice(0, 16).replace('T', ' ');

    if (!title) {
      return sendHtml(
        res,
        renderAdmin(
          {
            active: '/admin/articles',
            pageTitle: '发布新闻',
            pageHeading: '发布新闻',
            content: articleForm({ ...f, id: 0, is_top: f.is_top ? 1 : 0 }, '标题不能为空'),
            topActions: '<a class="btn-adm" href="/admin/articles">' + ICON.back + ' 返回列表</a>',
          },
          currentSession(req)
        ),
        400
      );
    }

    let cover = String(f.cover || '').trim();
    if (payload.files && payload.files.cover_file) {
      try {
        const saved = saveUpload(payload.files.cover_file, UPLOADS_DIR, UPLOAD_EXTS);
        if (saved) cover = saved;
      } catch (e) {
        console.warn('封面上传失败', e.message);
      }
    }

    run(
      `INSERT INTO articles(category_id, title, summary, cover, content, source, is_top, status, published_at, updated_at)
       VALUES(?,?,?,?,?,?,?,?,?,datetime('now','localtime'))`,
      catId,
      title,
      summary || truncate(htmlToText(contentHtml), 110),
      cover,
      contentHtml,
      String(f.source || '').trim(),
      f.is_top ? 1 : 0,
      status,
      publishedAt
    );

    const id = get('SELECT last_insert_rowid() AS id').id;
    redirect(res, `/admin/articles/${id}?ok=created`);
  });

  routes.get('/admin/articles/:id', (req, res, params) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const article = get('SELECT * FROM articles WHERE id = ?', Number(params.id));
    if (!article) return redirect(res, '/admin/articles?ok=notfound');

    sendAdmin(
      res,
      {
        active: '/admin/articles',
        pageTitle: '编辑新闻',
        pageHeading: `编辑新闻 #${article.id}`,
        content: articleForm(article),
        topActions:
          '<a class="btn-adm" href="/article/' + article.id + '.html" target="_blank" rel="noopener">' + ICON.eye + ' 预览</a>' +
          '<a class="btn-adm" href="/admin/articles">' + ICON.back + ' 返回列表</a>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.post('/admin/articles/:id', async (req, res, params) => {
    if (!requireAuth(req, res)) return;

    const id = Number(params.id);
    const old = get('SELECT * FROM articles WHERE id = ?', id);
    if (!old) return redirect(res, '/admin/articles?ok=notfound');

    let payload;
    try {
      payload = await parseRequest(req, UPLOAD_MAX_BYTES + 512 * 1024);
    } catch {
      return redirect(res, `/admin/articles/${id}?err=` + encodeURIComponent('提交内容过大'));
    }

    const f = payload.fields;
    const title = String(f.title || '').trim();
    if (!title) return redirect(res, `/admin/articles/${id}?err=` + encodeURIComponent('标题不能为空'));

    let cover = String(f.cover || '').trim();
    if (payload.files && payload.files.cover_file) {
      try {
        const saved = saveUpload(payload.files.cover_file, UPLOADS_DIR, UPLOAD_EXTS);
        if (saved) cover = saved;
      } catch (e) {
        console.warn('封面上传失败', e.message);
      }
    }

    const contentHtml = sanitizeHtml(f.content || '');
    const summary = String(f.summary || '').trim() || truncate(htmlToText(contentHtml), 110);

    run(
      `UPDATE articles SET category_id=?, title=?, summary=?, cover=?, content=?, source=?, is_top=?, status=?, published_at=?, updated_at=datetime('now','localtime')
       WHERE id=?`,
      Number(f.category_id) || null,
      title,
      summary,
      cover,
      contentHtml,
      String(f.source || '').trim(),
      f.is_top ? 1 : 0,
      f.status === 'draft' ? 'draft' : 'published',
      String(f.published_at || '').trim() || old.published_at,
      id
    );

    redirect(res, `/admin/articles/${id}?ok=saved`);
  });

  routes.post('/admin/articles/:id/delete', (req, res, params) => {
    if (!requireAuth(req, res)) return;
    run('DELETE FROM articles WHERE id = ?', Number(params.id));
    redirect(res, '/admin/articles?ok=deleted');
  });

  /* ================================================================ */
  /* 栏目管理                                                          */
  /* ================================================================ */
  routes.get('/admin/categories', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const cats = all(
      `SELECT c.*, (SELECT COUNT(*) FROM articles a WHERE a.category_id = c.id) AS article_count
       FROM categories c ORDER BY c.sort, c.id`
    );

    sendAdmin(
      res,
      {
        active: '/admin/categories',
        pageTitle: '栏目管理',
        pageHeading: '栏目管理',
        content: renderString(view('categories'), { cats }),
        ...readFlash(req),
      },
      session
    );
  });

  routes.post('/admin/categories', async (req, res) => {
    if (!requireAuth(req, res)) return;
    const { fields } = await parseRequest(req, 64 * 1024);
    const name = String(fields.name || '').trim();
    if (!name) return redirect(res, '/admin/categories?err=' + encodeURIComponent('栏目名称不能为空'));

    const slug = String(fields.slug || '').trim().replace(/[^a-z0-9-]/gi, '') || `cat${Date.now()}`;
    const dup = get('SELECT id FROM categories WHERE name = ? OR slug = ?', name, slug);
    if (dup) return redirect(res, '/admin/categories?err=' + encodeURIComponent('栏目名称或标识已存在'));

    const sort = Number(fields.sort) || get('SELECT COALESCE(MAX(sort),0)+1 AS n FROM categories').n;
    run('INSERT INTO categories(name, slug, sort) VALUES(?,?,?)', name, slug, sort);
    redirect(res, '/admin/categories?ok=created');
  });

  routes.post('/admin/categories/:id', async (req, res, params) => {
    if (!requireAuth(req, res)) return;
    const { fields } = await parseRequest(req, 64 * 1024);
    const name = String(fields.name || '').trim();
    if (!name) return redirect(res, '/admin/categories?err=' + encodeURIComponent('栏目名称不能为空'));
    run('UPDATE categories SET name = ?, sort = ? WHERE id = ?', name, Number(fields.sort) || 0, Number(params.id));
    redirect(res, '/admin/categories?ok=saved');
  });

  routes.post('/admin/categories/:id/delete', (req, res, params) => {
    if (!requireAuth(req, res)) return;
    const id = Number(params.id);
    const n = get('SELECT COUNT(*) AS n FROM articles WHERE category_id = ?', id).n;
    if (n > 0) {
      return redirect(res, '/admin/categories?err=' + encodeURIComponent(`该栏目下还有 ${n} 篇文章，请先移动或删除`));
    }
    run('DELETE FROM categories WHERE id = ?', id);
    redirect(res, '/admin/categories?ok=deleted');
  });

  /* ================================================================ */
  /* 业务板块                                                          */
  /* ================================================================ */
  const bizForm = (biz, error) =>
    renderString(view('business-edit'), {
      b: biz,
      error: error || '',
      isNew: !biz.id,
      formAction: biz.id ? `/admin/businesses/${biz.id}` : '/admin/businesses/new',
    });

  routes.get('/admin/businesses', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const rows = all('SELECT * FROM businesses ORDER BY sort, id').map((b) => ({
      ...b,
      coverOrDefault: b.cover || '/assets/svg/biz-smart-market.svg',
    }));

    sendAdmin(
      res,
      {
        active: '/admin/businesses',
        pageTitle: '业务板块',
        pageHeading: '业务板块',
        content: renderString(view('businesses'), { rows }),
        topActions: '<a class="btn-adm btn-adm--primary" href="/admin/businesses/new">' + ICON.plus + ' 新增业务</a>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.get('/admin/businesses/new', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const blank = { id: 0, slug: '', name: '', summary: '', tags: '', cover: '', content: '', sort: 99, enabled: 1 };
    sendAdmin(
      res,
      {
        active: '/admin/businesses',
        pageTitle: '新增业务',
        pageHeading: '新增业务板块',
        content: bizForm(blank),
        topActions: '<a class="btn-adm" href="/admin/businesses">' + ICON.back + ' 返回列表</a>',
      },
      session
    );
  });

  async function handleBizSave(req, res, id) {
    let payload;
    try {
      payload = await parseRequest(req, UPLOAD_MAX_BYTES + 512 * 1024);
    } catch {
      return redirect(res, '/admin/businesses?err=' + encodeURIComponent('提交内容过大'));
    }
    const f = payload.fields;
    const name = String(f.name || '').trim();
    const slug = String(f.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!name || !slug) {
      return redirect(res, `/admin/businesses/${id || 'new'}?err=` + encodeURIComponent('名称与英文标识(slug)为必填'));
    }

    const dup = get('SELECT id FROM businesses WHERE slug = ? AND id <> ?', slug, id || 0);
    if (dup) return redirect(res, `/admin/businesses/${id || 'new'}?err=` + encodeURIComponent('slug 已被占用'));

    let cover = String(f.cover || '').trim();
    if (payload.files && payload.files.cover_file) {
      try {
        const saved = saveUpload(payload.files.cover_file, UPLOADS_DIR, UPLOAD_EXTS);
        if (saved) cover = saved;
      } catch (e) {
        console.warn('封面上传失败', e.message);
      }
    }

    const contentHtml = sanitizeHtml(f.content || '');
    const enabled = f.enabled ? 1 : 0;
    const sort = Number(f.sort) || 0;

    if (id) {
      run(
        'UPDATE businesses SET slug=?, name=?, summary=?, tags=?, cover=?, content=?, sort=?, enabled=? WHERE id=?',
        slug, name, String(f.summary || '').trim(), String(f.tags || '').trim(), cover, contentHtml, sort, enabled, id
      );
      redirect(res, `/admin/businesses/${id}?ok=saved`);
    } else {
      run(
        'INSERT INTO businesses(slug, name, summary, tags, cover, content, sort, enabled) VALUES(?,?,?,?,?,?,?,?)',
        slug, name, String(f.summary || '').trim(), String(f.tags || '').trim(), cover, contentHtml, sort, enabled
      );
      const nid = get('SELECT last_insert_rowid() AS id').id;
      redirect(res, `/admin/businesses/${nid}?ok=created`);
    }
  }

  routes.post('/admin/businesses/new', (req, res) => handleBizSave(req, res, 0));

  routes.get('/admin/businesses/:id', (req, res, params) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const biz = get('SELECT * FROM businesses WHERE id = ?', Number(params.id));
    if (!biz) return redirect(res, '/admin/businesses?ok=notfound');

    sendAdmin(
      res,
      {
        active: '/admin/businesses',
        pageTitle: '编辑业务',
        pageHeading: `编辑业务 · ${biz.name}`,
        content: bizForm(biz),
        topActions:
          '<a class="btn-adm" href="/detail/' + biz.slug + '.html" target="_blank" rel="noopener">' + ICON.eye + ' 预览</a>' +
          '<a class="btn-adm" href="/admin/businesses">' + ICON.back + ' 返回列表</a>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.post('/admin/businesses/:id', (req, res, params) => handleBizSave(req, res, Number(params.id)));

  routes.post('/admin/businesses/:id/delete', (req, res, params) => {
    if (!requireAuth(req, res)) return;
    run('DELETE FROM businesses WHERE id = ?', Number(params.id));
    redirect(res, '/admin/businesses?ok=deleted');
  });

  /* ================================================================ */
  /* 首页轮播                                                          */
  /* ================================================================ */
  const bannerForm = (b) =>
    renderString(view('banner-edit'), {
      b,
      isNew: !b.id,
      formAction: b.id ? `/admin/banners/${b.id}` : '/admin/banners/new',
    });

  routes.get('/admin/banners', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const rows = all('SELECT * FROM banners ORDER BY sort, id').map((b) => ({
      ...b,
      imageOrDefault: b.image || '/assets/svg/banner-01.svg',
    }));
    sendAdmin(
      res,
      {
        active: '/admin/banners',
        pageTitle: '首页轮播',
        pageHeading: '首页轮播',
        content: renderString(view('banners'), { rows }),
        topActions: '<a class="btn-adm btn-adm--primary" href="/admin/banners/new">' + ICON.plus + ' 新增轮播</a>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.get('/admin/banners/new', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const blank = { id: 0, title: '', subtitle: '', image: '', link: '/contact.html', link_text: '立即咨询', sort: 99, enabled: 1 };
    sendAdmin(
      res,
      {
        active: '/admin/banners',
        pageTitle: '新增轮播',
        pageHeading: '新增轮播',
        content: bannerForm(blank),
        topActions: '<a class="btn-adm" href="/admin/banners">' + ICON.back + ' 返回列表</a>',
      },
      session
    );
  });

  async function handleBannerSave(req, res, id) {
    let payload;
    try {
      payload = await parseRequest(req, UPLOAD_MAX_BYTES + 512 * 1024);
    } catch {
      return redirect(res, '/admin/banners?err=' + encodeURIComponent('提交内容过大'));
    }
    const f = payload.fields;
    const title = String(f.title || '').trim();
    if (!title) return redirect(res, `/admin/banners/${id || 'new'}?err=` + encodeURIComponent('标题不能为空'));

    let image = String(f.image || '').trim();
    if (payload.files && payload.files.image_file) {
      try {
        const saved = saveUpload(payload.files.image_file, UPLOADS_DIR, UPLOAD_EXTS);
        if (saved) image = saved;
      } catch (e) {
        console.warn('轮播图上传失败', e.message);
      }
    }
    if (!image) image = '/assets/svg/banner-01.svg';

    const enabled = f.enabled ? 1 : 0;
    const sort = Number(f.sort) || 0;
    const link = String(f.link || '/').trim();
    const linkText = String(f.link_text || '了解更多').trim();

    if (id) {
      run(
        'UPDATE banners SET title=?, subtitle=?, image=?, link=?, link_text=?, sort=?, enabled=? WHERE id=?',
        title, String(f.subtitle || '').trim(), image, link, linkText, sort, enabled, id
      );
      redirect(res, '/admin/banners?ok=saved');
    } else {
      run(
        'INSERT INTO banners(title, subtitle, image, link, link_text, sort, enabled) VALUES(?,?,?,?,?,?,?)',
        title, String(f.subtitle || '').trim(), image, link, linkText, sort, enabled
      );
      redirect(res, '/admin/banners?ok=created');
    }
  }

  routes.post('/admin/banners/new', (req, res) => handleBannerSave(req, res, 0));

  routes.get('/admin/banners/:id', (req, res, params) => {
    const session = requireAuth(req, res);
    if (!session) return;
    const b = get('SELECT * FROM banners WHERE id = ?', Number(params.id));
    if (!b) return redirect(res, '/admin/banners?ok=notfound');
    sendAdmin(
      res,
      {
        active: '/admin/banners',
        pageTitle: '编辑轮播',
        pageHeading: `编辑轮播 #${b.id}`,
        content: bannerForm(b),
        topActions: '<a class="btn-adm" href="/admin/banners">' + ICON.back + ' 返回列表</a>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.post('/admin/banners/:id', (req, res, params) => handleBannerSave(req, res, Number(params.id)));

  routes.post('/admin/banners/:id/delete', (req, res, params) => {
    if (!requireAuth(req, res)) return;
    run('DELETE FROM banners WHERE id = ?', Number(params.id));
    redirect(res, '/admin/banners?ok=deleted');
  });

  /* ================================================================ */
  /* 站点设置                                                          */
  /* ================================================================ */
  const SETTING_GROUPS = [
    {
      title: '基础信息',
      fields: [
        { key: 'site_name', label: '网站名称', hint: '用于 <title> 与页脚' },
        { key: 'site_short', label: '品牌简称', hint: '导航与页脚显示的名称' },
        { key: 'site_en', label: '英文名', hint: 'Logo 下方小字' },
        { key: 'site_desc', label: '一句话介绍', hint: '首页标题副文案' },
        { key: 'site_slogan', label: '品牌口号', hint: '如：美好生活 邻里相伴' },
        { key: 'site_kicker', label: '顶部标语', hint: '顶部信息条左侧文字' },
        { key: 'site_sub_kicker', label: '首图副标语', hint: '首页大标题下的文字' },
      ],
    },
    {
      title: '联系方式',
      fields: [
        { key: 'phone', label: '服务热线', type: 'tel' },
        { key: 'email', label: '联系邮箱', type: 'email' },
        { key: 'address', label: '公司地址' },
        { key: 'invest_project_phone', label: '项目招商电话', type: 'tel' },
        { key: 'invest_shop_phone', label: '商铺招商电话', type: 'tel' },
      ],
    },
    {
      title: '首页数据',
      fields: [
        { key: 'stat_provinces', label: '覆盖省份（数字）', type: 'number' },
        { key: 'stat_cities', label: '布局城市（数字）', type: 'number' },
        { key: 'stat_stores', label: '在营门店（数字）', type: 'number' },
      ],
    },
    {
      title: '页脚与备案',
      fields: [
        { key: 'copyright', label: '版权所有信息' },
        { key: 'icp', label: 'ICP 备案号', hint: '如：苏ICP备XXXXXXXX号-1' },
        { key: 'police_no', label: '公安备案号', hint: '选填' },
      ],
    },
  ];

  routes.get('/admin/settings', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    sendAdmin(
      res,
      {
        active: '/admin/settings',
        pageTitle: '站点设置',
        pageHeading: '站点设置',
        content: renderString(view('settings'), {
          groups: SETTING_GROUPS.map((g) => ({
            ...g,
            fields: g.fields.map((f) => ({
              ...f,
              inputType: f.type || 'text',
              value: content.settings()[f.key] ?? '',
              placeholder: f.hint || '',
            })),
          })),
        }),
        topActions: '<button class="btn-adm btn-adm--primary" type="submit" form="settingsForm">' + ICON.save + ' 保存设置</button>',
        ...readFlash(req),
      },
      session
    );
  });

  routes.post('/admin/settings', async (req, res) => {
    if (!requireAuth(req, res)) return;
    const { fields } = await parseRequest(req, 256 * 1024);
    for (const [k, v] of Object.entries(fields)) {
      if (/^[a-z_]{2,40}$/.test(k) && typeof v === 'string') {
        setSetting(k, v.trim().slice(0, 500));
      }
    }
    redirect(res, '/admin/settings?ok=saved');
  });

  /* ================================================================ */
  /* 修改密码                                                          */
  /* ================================================================ */
  routes.get('/admin/password', (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;
    sendAdmin(
      res,
      {
        active: '/admin/password',
        pageTitle: '修改密码',
        pageHeading: '修改密码',
        content: renderString(view('password'), {}),
        ...readFlash(req),
      },
      session
    );
  });

  routes.post('/admin/password', async (req, res) => {
    const session = requireAuth(req, res);
    if (!session) return;

    const { fields } = await parseRequest(req, 32 * 1024);
    const oldPwd = String(fields.old_password || '');
    const newPwd = String(fields.new_password || '');
    const confirm = String(fields.confirm_password || '');

    if (!auth.verifyLogin(session.username, oldPwd)) {
      return redirect(res, '/admin/password?err=' + encodeURIComponent('当前密码不正确'));
    }
    if (newPwd.length < 8) {
      return redirect(res, '/admin/password?err=' + encodeURIComponent('新密码至少 8 位'));
    }
    if (newPwd !== confirm) {
      return redirect(res, '/admin/password?err=' + encodeURIComponent('两次输入的新密码不一致'));
    }
    if (newPwd === oldPwd) {
      return redirect(res, '/admin/password?err=' + encodeURIComponent('新密码不能与当前密码相同'));
    }

    auth.changePassword(session.admin_id, newPwd);
    redirect(res, '/admin/password?ok=saved');
  });
};

module.exports.ICON = ICON;
module.exports.escapeHtml = escapeHtml;
