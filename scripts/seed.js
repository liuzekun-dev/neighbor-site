'use strict';
/**
 * 种子数据：初始化栏目、首图、业务、新闻、设置
 * 用法：node scripts/seed.js         （仅当数据库为空时写入）
 *       node scripts/seed.js --force （清空后重新写入）
 */
const { run, get, all, setSetting } = require('../src/db');
const { DEFAULT_SETTINGS } = require('../src/config');

const FORCE = process.argv.includes('--force');

function isEmpty() {
  return get('SELECT COUNT(*) AS n FROM articles').n === 0 && get('SELECT COUNT(*) AS n FROM businesses').n === 0;
}

function clear() {
  ['messages', 'articles', 'categories', 'businesses', 'banners', 'rate_limit'].forEach((t) => {
    try {
      run(`DELETE FROM ${t}`);
    } catch (e) {
      console.warn('清理失败', t, e.message);
    }
  });
  run('DELETE FROM sqlite_sequence');
}

/* ------------------------------------------------------------------ */
/* 站点设置                                                            */
/* ------------------------------------------------------------------ */
function seedSettings() {
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    if (!get('SELECT value FROM settings WHERE key = ?', k)) setSetting(k, v);
  }
  console.log('  ✓ 站点设置');
}

/* ------------------------------------------------------------------ */
/* 首图                                                                */
/* ------------------------------------------------------------------ */
function seedBanners() {
  const banners = [
    {
      title: '一站式社区邻里生活服务中心',
      subtitle: 'COMMUNITY LIVING SERVICE CENTER',
      image: '/assets/svg/banner-01.svg',
      link: '/product.html',
      link_text: '了解集团业务',
      sort: 1,
    },
    {
      title: '中国智慧社区商业领跑者',
      subtitle: 'SMART COMMUNITY BUSINESS',
      image: '/assets/svg/banner-02.svg',
      link: '/mode.html',
      link_text: '查看企业模式',
      sort: 2,
    },
    {
      title: '认真做好民生事　勤奋扎根一座城',
      subtitle: 'SERVE THE PEOPLE, ROOTED IN THE CITY',
      image: '/assets/svg/banner-03.svg',
      link: '/duty.html',
      link_text: '了解社会责任',
      sort: 3,
    },
  ];

  banners.forEach((b) =>
    run(
      'INSERT INTO banners(title, subtitle, image, link, link_text, sort, enabled) VALUES(?,?,?,?,?,?,1)',
      b.title,
      b.subtitle,
      b.image,
      b.link,
      b.link_text,
      b.sort
    )
  );
  console.log(`  ✓ 首图 ${banners.length} 张`);
}

/* ------------------------------------------------------------------ */
/* 栏目                                                                */
/* ------------------------------------------------------------------ */
function seedCategories() {
  const cats = [
    { name: '公司动态', slug: 'company', sort: 1 },
    { name: '媒体报道', slug: 'media', sort: 2 },
  ];
  cats.forEach((c) =>
    run('INSERT INTO categories(name, slug, sort) VALUES(?,?,?)', c.name, c.slug, c.sort)
  );
  console.log(`  ✓ 新闻栏目 ${cats.length} 个`);
}

/* ------------------------------------------------------------------ */
/* 业务                                                                */
/* ------------------------------------------------------------------ */
function seedBusinesses() {
  const list = [
    {
      slug: 'smart-market',
      name: '智慧农贸',
      summary:
        '以"六化标准"打造星级示范智慧农贸市场，内设业态丰富、分区合理，运用数字化运营管理系统实时呈现交易数据，让菜篮子、米袋子、果盘子买得更舒心。',
      tags: '六化建设,便民服务,智慧监管',
      cover: '/assets/svg/biz-smart-market.svg',
      sort: 1,
      content: `<h2>建设理念</h2>
<p>以"管理精心、服务热心、商户诚心、顾客放心、政府安心"为经营理念，将传统农贸市场升级为集交易、检测、溯源、便民于一体的社区级民生服务中心。</p>
<h2>核心能力</h2>
<ul>
  <li><strong>智能交易</strong>：统一电子秤与聚合支付，交易数据实时上传。</li>
  <li><strong>食品安全溯源</strong>：扫码可查产地、检测报告与流通记录。</li>
  <li><strong>数据看板</strong>：客流量、品类价格、商户经营状况一屏掌握。</li>
  <li><strong>便民配套</strong>：检测室、母婴室、爱心服务台、宠物寄存。</li>
</ul>
<h2>供应保障</h2>
<p>依托自有种植养殖基地与生鲜物流中心，形成从田间到摊位的稳定供应通道，保障区域民生供应与价格平稳。</p>
<blockquote>智慧农贸不是"把菜场装修一遍"，而是重运营、重标准、重长期服务的系统工程。</blockquote>`,
    },
    {
      slug: 'neighbor-center',
      name: '邻里中心',
      summary:
        '以社区居民为服务对象，以步行 15 分钟为半径，集商业、文化、体育、教育、医疗于一体的"居住区商业中心"，提供"油盐酱醋茶"到"衣食住行闲"的一站式服务。',
      tags: '一站式服务,15分钟生活圈,社区客厅',
      cover: '/assets/svg/biz-neighbor-center.svg',
      sort: 2,
      content: `<h2>什么是邻里中心</h2>
<p>邻里中心不是一个商业项目，而是一个民生集合。它以社区居民为服务对象，通过多业态集聚形成社区商圈，让居民在一个步行可达的范围内，完成日常生活中绝大部分消费与服务需求。</p>
<h2>业态结构</h2>
<ul>
  <li><strong>基础民生</strong>：菜场、超市、便利店、药店、早餐。</li>
  <li><strong>生活服务</strong>：洗衣、维修、理发、家政、快递。</li>
  <li><strong>品质消费</strong>：餐饮、亲子、健身、教育培训。</li>
  <li><strong>公共服务</strong>：政务代办、健康驿站、社区活动空间。</li>
</ul>
<h2>运营要点</h2>
<p>以"一店一策"的本地化运营，结合统一的品牌形象、服务标准与数字化系统，让每一个邻里中心都真正成为社区的"生活七点半"。</p>`,
    },
    {
      slug: 'dining',
      name: '小菜一碟',
      summary:
        '集餐饮食品研发、原材料集中采购加工、生产配送及销售于一体的专业团膳服务品牌，专注为产业园区、厂区、校区、医院等企事业单位提供安全、健康、营养、美味的膳食服务。',
      tags: '中央厨房,团膳配送,企事业单位食堂',
      cover: '/assets/svg/biz-dining.svg',
      sort: 3,
      content: `<h2>品牌定位</h2>
<p>专注为科技产业园区、厂区、校区、医院等企事业单位提供团餐膳食服务，构建从食材溯源到终端供餐的食品安全可控体系。</p>
<h2>服务体系</h2>
<ul>
  <li><strong>中央厨房</strong>：标准化净菜与半成品加工，出品稳定可复制。</li>
  <li><strong>营养配餐</strong>：由营养师参与菜单设计，兼顾口味与健康。</li>
  <li><strong>现场运营</strong>：驻场管理团队负责窗口、卫生与满意度管理。</li>
  <li><strong>智慧结算</strong>：人脸识别、刷卡与扫码多种结算方式。</li>
</ul>
<h2>质量管控</h2>
<p>建立供应商准入、批次留样、每日快检与第三方抽检相结合的多层管控机制，让每一餐都可追溯。</p>`,
    },
    {
      slug: 'time-street',
      name: '文旅·时光里特色街区',
      summary:
        '聚焦"老城新生"，通过对历史街区与存量资产的深度盘活，打造融合文化体验与潮流消费的特色步行街与夜间经济目的地。',
      tags: '城市更新,创新文旅,老城新生',
      cover: '/assets/svg/biz-street.svg',
      sort: 4,
      content: `<h2>项目定位</h2>
<p>以创新思维激活城市空间，为游客、周边居民及商户打造融合文化体验与潮流消费的目的地。深挖在地文化基因，营造独特场景与氛围。</p>
<h2>三大场景</h2>
<ul>
  <li><strong>特色步行街</strong>：在地文化 + 潮流消费的复合型街区。</li>
  <li><strong>夜间经济</strong>：灯光艺术、主题市集、深夜食堂、沉浸式演艺。</li>
  <li><strong>社区共享</strong>：居民休闲空间与商户多元营收渠道。</li>
</ul>
<h2>价值主张</h2>
<p>让沉睡的老城区焕发时代光彩，成为游客心之所向、居民倍感自豪、商户乐于扎根的城市新名片。</p>`,
    },
  ];

  list.forEach((b) =>
    run(
      'INSERT INTO businesses(slug, name, summary, tags, cover, content, sort, enabled) VALUES(?,?,?,?,?,?,?,1)',
      b.slug,
      b.name,
      b.summary,
      b.tags,
      b.cover,
      b.content,
      b.sort
    )
  );
  console.log(`  ✓ 集团业务 ${list.length} 项`);
}

/* ------------------------------------------------------------------ */
/* 新闻（只放一篇完整示例，其余为占位）                                */
/* ------------------------------------------------------------------ */
function seedArticles() {
  const cats = all('SELECT id, slug FROM categories');
  const catId = (slug) => (cats.find((c) => c.slug === slug) || cats[0]).id;

  const articles = [
    {
      category_id: catId('company'),
      title: '智慧农贸市场完成「六化」升级，便民服务再进一程',
      summary:
        '本次升级围绕智慧化、便利化、特色化、规范化、人性化、绿色化六个维度展开，新增智能生鲜冷藏柜、爱心服务台与食品安全快检公示屏，让居民买菜体验再提升。',
      cover: '/assets/svg/news-default-1.svg',
      published_at: '2025-05-20 09:30:00',
      is_top: 1,
      source: '好邻里',
      content: `<p>近日，公司旗下多家智慧农贸市场完成"六化"标准升级改造，并通过了内部验收。</p>
<h2>从"改造一次"到"长期标准"</h2>
<p>与传统市场"装修一遍就结束"的做法不同，本次升级同步落地了运营手册、巡检机制与数据看板，将服务标准固化到日常管理中。市场内新设的电子公示屏，会实时展示当日菜价、检测结果与商户信用评分。</p>
<figure>
  <img src="/assets/svg/biz-smart-market.svg" alt="智慧农贸市场场景示意">
  <figcaption>升级后的市场分区更清晰，动线更顺畅</figcaption>
</figure>
<h2>三个看得见的变化</h2>
<ul>
  <li><strong>买菜更安心</strong>：每日抽检结果扫码可查，检测不合格商品当日下架。</li>
  <li><strong>服务更顺手</strong>：新增磨刀、配钥匙、小修小补等便民摊位。</li>
  <li><strong>环境更舒适</strong>：中央空调、干湿分区、统一导视，夏季不再闷热。</li>
</ul>
<blockquote>"我们不是要做一个漂亮的菜场，而是要做一个十年后依然好用的菜场。"——项目负责人</blockquote>
<h2>下一步计划</h2>
<p>公司将在年内把该标准推广至更多门店，并同步上线线上选菜、到店自提等数字化服务，进一步缩短居民从"想买"到"买到"的时间。</p>`,
    },
  ];

  articles.forEach((a) =>
    run(
      `INSERT INTO articles(category_id, title, summary, cover, content, source, views, is_top, status, published_at)
       VALUES(?,?,?,?,?,?,?,?,'published',?)`,
      a.category_id,
      a.title,
      a.summary,
      a.cover,
      a.content,
      a.source,
      Math.floor(120 + Math.random() * 800),
      a.is_top || 0,
      a.published_at
    )
  );
  console.log(`  ✓ 新闻 ${articles.length} 篇（示例）`);
}

/* ------------------------------------------------------------------ */
/* 留言示例                                                            */
/* ------------------------------------------------------------------ */
function seedMessages() {
  const rows = [
    {
      name: '王先生',
      phone: '13800138000',
      email: 'wang@example.com',
      company: '某连锁餐饮管理有限公司',
      subject: '商铺招商咨询',
      content: '我们想做社区餐饮配套，想了解贵司邻里中心的商铺面积区间和租金结构，方便的话希望约个时间当面沟通。',
      is_read: 0,
    },
    {
      name: '李女士',
      phone: '13900139000',
      email: '',
      company: '',
      subject: '合作留言',
      content: '请问贵司是否有面向应届生的门店管培生岗位？我目前在读市场营销专业。',
      is_read: 1,
    },
  ];

  rows.forEach((m) =>
    run(
      `INSERT INTO messages(name, phone, email, company, subject, content, ip, ua, is_read)
       VALUES(?,?,?,?,?,?,?,?,?)`,
      m.name,
      m.phone,
      m.email,
      m.company,
      m.subject,
      m.content,
      '127.0.0.1',
      'Mozilla/5.0 (seed data)',
      m.is_read
    )
  );
  console.log(`  ✓ 示例留言 ${rows.length} 条`);
}

/* ------------------------------------------------------------------ */
/* 执行                                                                */
/* ------------------------------------------------------------------ */
function main() {
  if (FORCE) {
    clear();
    console.log('已清空旧数据，开始重新写入…');
  } else if (!isEmpty()) {
    console.log('数据库已有内容，跳过。如需重建请执行：node scripts/seed.js --force');
    return;
  }

  console.log('正在写入种子数据…');
  seedSettings();
  seedBanners();
  seedCategories();
  seedBusinesses();
  seedArticles();
  seedMessages();
  console.log('\n✔ 初始化完成');
}

main();
