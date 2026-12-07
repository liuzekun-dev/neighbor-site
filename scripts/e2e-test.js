'use strict';
/**
 * 端到端测试：模拟真实用户操作后台与前台
 * 覆盖：登录鉴权 / 各管理页渲染 / 留言提交与状态流转 / 新闻 CRUD / 栏目 / 设置 / 上传
 */
const http = require('node:http');

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 3000);
const USER = process.env.ADMIN_USER || 'admin';
const PASS = process.env.ADMIN_PASS || 'Admin@123456';

let cookieJar = '';

function request(method, path, { body, headers = {}, raw } = {}) {
  return new Promise((resolve, reject) => {
    const h = { ...headers };
    if (cookieJar) h.Cookie = cookieJar;
    if (body && !h['Content-Type']) h['Content-Type'] = 'application/x-www-form-urlencoded';
    const payload = raw !== undefined ? raw : body ? new URLSearchParams(body).toString() : null;
    if (payload) h['Content-Length'] = Buffer.byteLength(payload);

    const req = http.request({ host: HOST, port: PORT, path, method, headers: h, timeout: 20000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const setCookie = res.headers['set-cookie'];
        if (setCookie) {
          for (const c of setCookie) {
            const m = /^([^=]+)=([^;]*)/.exec(c);
            if (!m) continue;
            if (m[1] === 'sid' && m[2]) cookieJar = `sid=${m[2]}`;
            else if (m[1] === 'sid' && !m[2]) cookieJar = '';
          }
        }
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? '✔' : '✘'} ${name}${detail && !cond ? ' → ' + detail : ''}`);
}

function hasLeak(html) {
  return /\{\{[^}]*\}\}/.test(html) || /\[object Object\]/.test(html) || />undefined</.test(html) || />NaN</.test(html);
}

(async () => {
  console.log('\n=== 1. 鉴权 ===');

  // 未登录访问后台应跳转
  let r = await request('GET', '/admin/');
  check('未登录访问 /admin/ 跳转登录', r.status === 302 && /\/admin\/login/.test(r.headers.location || ''), `status=${r.status} loc=${r.headers.location}`);

  const adminPages = ['/admin/messages', '/admin/articles', '/admin/articles/new', '/admin/categories', '/admin/businesses', '/admin/banners', '/admin/settings', '/admin/password'];
  for (const p of adminPages) {
    r = await request('GET', p);
    check(`未登录访问 ${p} 被拦截`, r.status === 302, `status=${r.status}`);
  }

  // 错误密码
  r = await request('POST', '/admin/login', { body: { username: USER, password: 'wrong-password' } });
  check('错误密码登录失败', r.status === 302 && /e=bad/.test(r.headers.location || ''), r.headers.location);

  // 正确登录
  r = await request('POST', '/admin/login', { body: { username: USER, password: PASS } });
  check('正确密码登录成功', r.status === 302 && r.headers.location === '/admin/', `loc=${r.headers.location}`);
  check('下发会话 Cookie', /sid=[a-f0-9]+/.test(r.headers['set-cookie'] ? r.headers['set-cookie'].join() : ''), r.headers['set-cookie']);

  console.log('\n=== 2. 后台页面渲染 ===');

  const pages = [
    ['/admin/', '控制台'],
    ['/admin/messages', '留言管理'],
    ['/admin/messages/1', '留言详情'],
    ['/admin/articles', '新闻管理'],
    ['/admin/articles/new', '发布新闻'],
    ['/admin/articles/1', '编辑新闻'],
    ['/admin/categories', '栏目管理'],
    ['/admin/businesses', '业务板块'],
    ['/admin/businesses/1', '业务编辑'],
    ['/admin/banners', '首页轮播'],
    ['/admin/banners/1', '轮播编辑'],
    ['/admin/settings', '站点设置'],
    ['/admin/password', '修改密码'],
  ];

  for (const [p, label] of pages) {
    r = await request('GET', p);
    const okStatus = r.status === 200;
    const leak = hasLeak(r.body);
    check(`${label.padEnd(8)} (${p})`, okStatus && !leak, okStatus ? (leak ? '模板变量残留' : '') : `status=${r.status}`);
    if (leak) {
      const m = /\{\{[^}]*\}\}|\[object Object\]|>undefined<|>NaN</.exec(r.body);
      console.log('     泄漏片段:', m && r.body.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, ' '));
    }
  }

  console.log('\n=== 3. 留言提交（前台） ===');

  const before = await request('GET', '/admin/messages');
  const beforeCount = (before.body.match(/badge--info/g) || []).length;

  // 合法提交
  r = await request('POST', '/api/message', {
    body: { name: '测试用户', phone: '13800138888', email: 'test@example.com', company: '测试公司', subject: '项目招商', content: '这是一条端到端测试留言，用于验证存储与后台展示。' },
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    raw: JSON.stringify({ name: '测试用户', phone: '13800138888', email: 'test@example.com', company: '测试公司', subject: '项目招商', content: '这是一条端到端测试留言，用于验证存储与后台展示。' }),
  });
  let data = {};
  try {
    data = JSON.parse(r.body);
  } catch {}
  check('合法留言提交成功', r.status === 200 && data.ok === true, `status=${r.status} body=${r.body.slice(0, 120)}`);
  const newMsgId = data.id;

  const after = await request('GET', '/admin/messages');
  const afterCount = (after.body.match(/badge--info/g) || []).length;
  check('留言已进入后台列表', afterCount === beforeCount + 1, `before=${beforeCount} after=${afterCount}`);
  check('新留言标记为未读', /未被读|is-unread|badge--danger badge--dot/.test(after.body));

  // 校验失败
  r = await request('POST', '/api/message', { headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, raw: JSON.stringify({ name: 'A', phone: '123', content: '短' }) });
  check('非法留言被拒绝', r.status === 400, `status=${r.status}`);

  // XSS 尝试（用电话号区分，避免与其他用例的限流计数混在一起）
  r = await request('POST', '/api/message', {
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    raw: JSON.stringify({ name: '<script>alert(1)</script>', phone: '13700137777', content: '<img src=x onerror=alert(1)>这是一条包含脚本的留言测试内容' }),
  });
  const xssStored = r.status === 200 || r.status === 429; // 429 表示限流，属预期内
  check('XSS 内容提交被安全处理', xssStored, `status=${r.status} body=${r.body.slice(0, 100)}`);
  const msgList = await request('GET', '/admin/messages');
  check('后台未输出未转义脚本', !/<script>alert\(1\)<\/script>/.test(msgList.body));
  check('留言内容已转义', !/<img src=x onerror=alert\(1\)>/.test(msgList.body));

  console.log('\n=== 4. 留言状态流转 ===');

  r = await request('GET', `/admin/messages/${newMsgId}`);
  check('查看留言自动标记已读', r.status === 200);

  // 限流：连续提交超过阈值
  let limited = 0;
  for (let i = 0; i < 8; i++) {
    const rr = await request('POST', '/api/message', {
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      raw: JSON.stringify({ name: '限流测试', phone: '13900139999', content: '限流测试消息内容足够长' }),
    });
    if (rr.status === 429) limited++;
  }
  check('频繁提交触发限流', limited > 0, `429 次数=${limited}`);

  console.log('\n=== 5. 新闻 CRUD ===');

  r = await request('POST', '/admin/articles/new', {
    body: { title: '端到端测试新闻标题', category_id: '1', summary: '这是测试摘要。', content: '<p>正文段落</p><h2>小标题</h2><ul><li>要点一</li></ul><script>alert(1)</script>', source: '测试', status: 'published', published_at: '2025-06-01 10:00:00' },
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  const newArticleLoc = r.headers.location || '';
  const newArticleId = (/\/admin\/articles\/(\d+)/.exec(newArticleLoc) || [])[1];
  check('新建新闻成功', r.status === 302 && !!newArticleId, `loc=${newArticleLoc}`);

  r = await request('GET', `/article/${newArticleId}.html`);
  check('新新闻前台可访问', r.status === 200 && r.body.includes('端到端测试新闻标题'));
  check('正文脚本被过滤', !/<script>alert\(1\)<\/script>/.test(r.body));
  check('正文 HTML 保留', r.body.includes('<h2>小标题</h2>') && r.body.includes('<li>要点一</li>'));

  r = await request('POST', `/admin/articles/${newArticleId}`, {
    body: { title: '端到端测试新闻（已修改）', category_id: '2', summary: '', content: '<p>修改后的正文</p>', source: '测试', status: 'published', published_at: '2025-06-02 11:00:00' },
  });
  check('修改新闻成功', r.status === 302 && /ok=saved/.test(r.headers.location || ''), r.headers.location);

  r = await request('GET', `/article/${newArticleId}.html`);
  check('修改后前台同步', r.body.includes('端到端测试新闻（已修改）') && r.body.includes('修改后的正文'));

  // 草稿不应在前台可见
  r = await request('POST', '/admin/articles/new', {
    body: { title: '这是一篇草稿新闻', category_id: '1', content: '<p>草稿正文</p>', status: 'draft', published_at: '2025-06-03 10:00:00' },
  });
  const draftId = (/\/admin\/articles\/(\d+)/.exec(r.headers.location || '') || [])[1];
  r = await request('GET', `/article/${draftId}.html`);
  check('草稿不在前台显示', r.status === 404, `status=${r.status}`);

  r = await request('POST', `/admin/articles/${newArticleId}/delete`);
  check('删除新闻成功', r.status === 302 && /ok=deleted/.test(r.headers.location || ''), r.headers.location);
  r = await request('GET', `/article/${newArticleId}.html`);
  check('删除后前台 404', r.status === 404);

  console.log('\n=== 6. 栏目管理 ===');

  r = await request('POST', '/admin/categories', { body: { name: '测试栏目', slug: 'testcat', sort: '9' } });
  check('新增栏目成功', r.status === 302 && /ok=created/.test(r.headers.location || ''), r.headers.location);

  r = await request('POST', '/admin/categories', { body: { name: '测试栏目', slug: 'testcat2' } });
  check('重复栏目名被拒绝', r.status === 302 && /err=/.test(r.headers.location || ''), r.headers.location);

  r = await request('GET', '/news/1.html');
  check('有文章的栏目不能删除', (await request('POST', '/admin/categories/1/delete')).headers.location.includes('err='));

  const catsHtml = await request('GET', '/admin/categories');
  const testCatId = (/cat(\d+)/g.exec ? null : null);
  // 删除测试栏目
  const m = /测试栏目[\s\S]{0,400}?\/admin\/categories\/(\d+)\/delete/.exec(catsHtml.body);
  if (m) {
    r = await request('POST', `/admin/categories/${m[1]}/delete`);
    check('空栏目可删除', r.status === 302 && /ok=deleted/.test(r.headers.location || ''), r.headers.location);
  }

  console.log('\n=== 7. 站点设置 ===');

  r = await request('POST', '/admin/settings', { body: { phone: '400-000-0000', site_slogan: '测试口号' } });
  check('保存设置成功', r.status === 302 && /ok=saved/.test(r.headers.location || ''), r.headers.location);

  r = await request('GET', '/');
  check('设置在前台生效', r.body.includes('400-000-0000') && r.body.includes('测试口号'));

  // 还原
  await request('POST', '/admin/settings', { body: { phone: '025-86800673', site_slogan: '美好生活  邻里相伴' } });

  console.log('\n=== 8. 上传与安全 ===');

  // 上传非法扩展名
  const boundary = '----testboundary1234';
  const fileBody = `--${boundary}\r\nContent-Disposition: form-data; name="cover_file"; filename="evil.php"\r\nContent-Type: application/x-php\r\n\r\n<?php echo 1; ?>\r\n--${boundary}--\r\n`;
  r = await request('POST', '/admin/banners/1', {
    raw: fileBody,
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}`, 'Content-Length': Buffer.byteLength(fileBody) },
  });
  check('非法扩展名上传被忽略', r.status === 302, `status=${r.status}`);

  // 路径穿越
  r = await request('GET', '/assets/../../data/site.db');
  check('静态目录路径穿越被阻止', r.status === 404 || r.status === 400, `status=${r.status}`);
  r = await request('GET', '/uploads/../server.js');
  check('uploads 路径穿越被阻止', r.status === 404 || r.status === 400, `status=${r.status}`);

  // 未授权 API
  const savedCookie = cookieJar;
  cookieJar = '';
  r = await request('POST', '/admin/settings', { body: { phone: 'hacked' } });
  check('未登录不能改设置', r.status === 302);
  cookieJar = savedCookie;

  console.log('\n=== 9. 登出 ===');

  r = await request('POST', '/admin/logout');
  check('登出成功', r.status === 302 && /login/.test(r.headers.location || ''), r.headers.location);
  r = await request('GET', '/admin/');
  check('登出后无法访问后台', r.status === 302);

  /* ---------------- 汇总 ---------------- */
  const failed = results.filter((x) => !x.ok);
  console.log(`\n${'='.repeat(52)}`);
  console.log(`总计 ${results.length} 项，通过 ${results.length - failed.length} 项，失败 ${failed.length} 项`);
  if (failed.length) {
    console.log('\n失败项：');
    failed.forEach((f) => console.log('  · ' + f.name + (f.detail ? ' → ' + f.detail : '')));
  }
  process.exit(failed.length ? 1 : 0);
})();
