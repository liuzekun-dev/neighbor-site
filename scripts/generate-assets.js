'use strict';
/**
 * 原创视觉素材生成器
 * ---------------------------------------------------------------
 * 全部素材由程序化 SVG 生成，不引用任何第三方图片，可安全商用。
 * 生成结果写入 public/assets/svg/*.svg
 *
 * 用法：node scripts/generate-assets.js
 */
const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(__dirname, '..', 'public', 'assets', 'svg');
fs.mkdirSync(OUT, { recursive: true });

/* ================================================================ */
/* 基础工具                                                          */
/* ================================================================ */

/** 确定性伪随机（保证每次生成结果一致） */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n) => Math.round(n * 100) / 100;

/** 渐变定义注册表
 *  用法一：reg.add(svgString)        —— 自动从 svg 里解析 id
 *  用法二：reg.add(id, svgString)    —— 显式 id
 *  返回该定义的 id（供 fill="url(#id)" 使用）
 */
function defsRegistry() {
  const items = [];
  return {
    add(a, b) {
      let id;
      let svg;
      if (b === undefined) {
        svg = a;
        const m = /id="([^"]+)"/.exec(svg);
        if (!m) throw new TypeError('defsRegistry.add() 无法从 SVG 中解析出 id');
        id = m[1];
      } else {
        id = a;
        svg = b;
      }
      if (!items.find((i) => i.id === id)) items.push({ id, svg });
      return id;
    },
    render() {
      return items.length ? `<defs>${items.map((i) => i.svg).join('')}</defs>` : '';
    },
  };
}

/**
 * 生成 <stop> 序列。
 * 接受两种写法：
 *   ['#color', 0.4, 1]              → offset 用 0~1 表示，自动转百分比
 *   明确对象 { color, offset, alpha }
 */
function stopsSvg(stops) {
  return stops
    .map((item) => {
      let color, offset, alpha;
      if (Array.isArray(item)) {
        [color, offset = 0, alpha = 1] = item;
      } else {
        ({ color, offset = 0, alpha = 1 } = item);
      }
      if (typeof offset !== 'number' || Number.isNaN(offset)) {
        throw new TypeError(`渐变 offset 必须是数字，收到：${JSON.stringify(item)}`);
      }
      if (typeof color !== 'string' || !/^#[0-9a-f]{3,8}$/i.test(color)) {
        throw new TypeError(`渐变颜色必须是 #RRGGBB 形式，收到：${JSON.stringify(item)}`);
      }
      const pct = Math.round(Math.max(0, Math.min(1, offset)) * 10000) / 100 + '%';
      return `<stop offset="${pct}" stop-color="${color}" stop-opacity="${alpha}"/>`;
    })
    .join('');
}

function linear(id, stops, { x1 = 0, y1 = 0, x2 = 1, y2 = 1 } = {}) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stopsSvg(stops)}</linearGradient>`;
}

function radial(id, stops, { cx = 0.5, cy = 0.5, r = 0.5 } = {}) {
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stopsSvg(stops)}</radialGradient>`;
}

function svgDoc(w, h, body, extra = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none"${extra}>${body}</svg>`;
}

function write(name, content) {
  fs.writeFileSync(path.join(OUT, name), content, 'utf8');
}

/* ================================================================ */
/* 配色                                                              */
/* ================================================================ */
const BRAND = {
  red: '#C8161D',
  redDark: '#9E0F16',
  redLight: '#E63946',
  ink: '#1B1B1F',
  warm: '#FFF7F2',
  gold: '#C9A227',
};

/** 每个主题对应的渐变组合 */
const THEMES = {
  brand: {
    bg: [
      ['#8E0B12', 0],
      ['#C8161D', 0.45],
      ['#E85A32', 1],
    ],
    accent: '#FFD7A8',
    glow: '#FF8A5B',
  },
  fresh: {
    bg: [
      ['#0F4C43', 0],
      ['#17795F', 0.5],
      ['#4CAF6E', 1],
    ],
    accent: '#DFF7B8',
    glow: '#8FE388',
  },
  sky: {
    bg: [
      ['#123B5E', 0],
      ['#1F6E9E', 0.5],
      ['#38A3C4', 1],
    ],
    accent: '#CFEFFF',
    glow: '#7FD8F7',
  },
  dusk: {
    bg: [
      ['#241542', 0],
      ['#4B2B6E', 0.5],
      ['#B4548A', 1],
    ],
    accent: '#FFD9E6',
    glow: '#F08FC0',
  },
  wheat: {
    bg: [
      ['#5A3B12', 0],
      ['#9C6B1F', 0.5],
      ['#D9A441', 1],
    ],
    accent: '#FFF0C9',
    glow: '#FFC96B',
  },
  slate: {
    bg: [
      ['#1C2430', 0],
      ['#33465C', 0.5],
      ['#5B7995', 1],
    ],
    accent: '#D8ECFF',
    glow: '#8FB4D6',
  },
  coral: {
    bg: [
      ['#6E1810', 0],
      ['#B8391F', 0.5],
      ['#E9784A', 1],
    ],
    accent: '#FFE3CC',
    glow: '#FFA877',
  },
};

// 给每个主题注入稳定的 key，供渐变 id 使用（避免把对象直接插进字符串）
for (const [key, theme] of Object.entries(THEMES)) {
  Object.defineProperty(theme, 'key', { value: key, enumerable: false });
}

/* ================================================================ */
/* 场景绘制：抽象的城市天际线 + 社区街区                              */
/* ================================================================ */
function skyline(reg, theme, w, h, rand, { baseY = h * 0.86, density = 1 } = {}) {
  const t = theme.key;
  const gid = reg.add(`sky-${t}-${w}-${h}`, linear(`sky-${t}-${w}-${h}`, theme.bg, { x2: 0, y2: 1 }));
  const parts = [`<rect width="${w}" height="${h}" fill="url(#${gid})"/>`];

  // 光晕
  const glowId = reg.add(
    `glow-${t}-${w}`,
    radial(`glow-${t}-${w}`, [
      [theme.glow, 0, 0.55],
      [theme.glow, 1, 0],
    ])
  );
  parts.push(
    `<ellipse cx="${r2(w * 0.72)}" cy="${r2(h * 0.28)}" rx="${r2(w * 0.42)}" ry="${r2(h * 0.42)}" fill="url(#${glowId})"/>`
  );

  // 远景楼群（越远越淡）
  for (let layer = 0; layer < 3; layer++) {
    const opacity = [0.12, 0.2, 0.3][layer];
    const yBase = baseY + layer * 4 - 30;
    let x = -40;
    while (x < w + 40) {
      const bw = 34 + rand() * 78 * density;
      const bh = 60 + rand() * (200 - layer * 40);
      parts.push(
        `<rect x="${r2(x)}" y="${r2(yBase - bh)}" width="${r2(bw)}" height="${r2(bh + 40)}" rx="3" fill="#000" opacity="${opacity}"/>`
      );
      // 窗户
      if (layer >= 1) {
        const cols = Math.max(1, Math.floor(bw / 16));
        const rows = Math.max(1, Math.floor(bh / 20));
        for (let c = 0; c < cols; c++) {
          for (let rw = 0; rw < rows; rw++) {
            if (rand() > 0.68) {
              parts.push(
                `<rect x="${r2(x + 6 + c * 15)}" y="${r2(yBase - bh + 10 + rw * 19)}" width="6" height="8" rx="1.5" fill="#fff" opacity="${r2(
                  0.18 + rand() * 0.4
                )}"/>`
              );
            }
          }
        }
      }
      x += bw + 10 + rand() * 18;
    }
  }

  // 地面
  const gid2 = reg.add(`floor-${t}-${w}`, linear(`floor-${t}-${w}`, [['#000', 0, 0.28], ['#000', 1, 0.05]], { x2: 0, y2: 1 }));
  parts.push(`<rect x="0" y="${r2(baseY)}" width="${w}" height="${r2(h - baseY)}" fill="url(#${gid2})"/>`);

  return parts.join('');
}

/** 叠加一层斜向光束，用于 Banner 质感 */
function beams(w, h, color = '#fff') {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const x = -w * 0.2 + i * (w / 4);
    out += `<path d="M${r2(x)} ${h} L${r2(x + w * 0.18)} 0 L${r2(x + w * 0.30)} 0 L${r2(x + w * 0.12)} ${h} Z" fill="${color}" opacity="0.05"/>`;
  }
  return out;
}

/* ================================================================ */
/* 1. Logo / Favicon                                                 */
/* ================================================================ */
function generateLogo() {
  // 主 Logo：方形圆角 + 邻里房屋 + 社区轮廓
  const body = `
    <defs>
      ${linear('lgMain', [
        ['#C8161D', 0],
        ['#E8552F', 1],
      ])}
      ${linear('lgHouse', [
        ['#FFFFFF', 0],
        ['#FFE9DC', 1],
      ])}
    </defs>
    <rect x="16" y="16" width="128" height="128" rx="34" fill="url(#lgMain)"/>
    <!-- 屋顶 -->
    <path d="M50 74 L80 50 L110 74" stroke="url(#lgHouse)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- 屋身 -->
    <path d="M58 76 V110 H102 V76" stroke="url(#lgHouse)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- 门 -->
    <path d="M72 110 V92 H88 V110" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- 两侧楼栋 -->
    <path d="M40 84 V110 M120 84 V110" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.75"/>
    <!-- 屋顶圆点 -->
    <circle cx="80" cy="42" r="5" fill="#fff" opacity="0.9"/>
  `;
  write('logo.svg', svgDoc(160, 160, body));
  write('logo-white.svg', svgDoc(160, 160, body));

  // 横向 Logo（图标 + 文字）
  const lockup = `
    <defs>
      ${linear('lgMain2', [
        ['#C8161D', 0],
        ['#E8552F', 1],
      ])}
    </defs>
    <rect x="4" y="4" width="72" height="72" rx="19" fill="url(#lgMain2)"/>
    <path d="M23 38 L40 25 L57 38" stroke="#fff" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M27 39 V60 H53 V39" stroke="#fff" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M35 60 V50 H45 V60" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="90" y="42" font-family="'PingFang SC','Microsoft YaHei','Noto Sans SC',sans-serif" font-size="28" font-weight="700" fill="#1B1B1F" letter-spacing="2">好邻里</text>
    <text x="91" y="64" font-family="'Helvetica Neue',Arial,sans-serif" font-size="11" letter-spacing="3.4" fill="#9A9AA3">HAO LIN LI GROUP</text>
  `;
  write('logo-lockup.svg', svgDoc(300, 80, lockup));

  const lockupWhite = lockup.replace(/fill="#1B1B1F"/g, 'fill="#ffffff"').replace(/fill="#9A9AA3"/g, 'fill="#ffffff" opacity="0.62"');
  write('logo-lockup-white.svg', svgDoc(300, 80, lockupWhite));

  // favicon
  write(
    'favicon.svg',
    svgDoc(
      32,
      32,
      `<rect width="32" height="32" rx="9" fill="#C8161D"/>
       <path d="M9 17 L16 11 L23 17" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="M11 18 V25 H21 V18" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    )
  );
}

/* ================================================================ */
/* 2. 首页 Banner                                                     */
/* ================================================================ */
function generateBanners() {
  const W = 1920;
  const H = 1000;

  const specs = [
    { file: 'banner-01.svg', theme: THEMES.brand, seed: 11, accentShapes: 'market' },
    { file: 'banner-02.svg', theme: THEMES.fresh, seed: 27, accentShapes: 'neighbor' },
    { file: 'banner-03.svg', theme: THEMES.dusk, seed: 43, accentShapes: 'night' },
  ];

  for (const spec of specs) {
    const reg = defsRegistry();
    const rand = mulberry32(spec.seed);
    let body = skyline(reg, spec.theme, W, H, rand);
    body += beams(W, H);

    if (spec.accentShapes === 'market') {
      // 前景：拱廊结构（菜市场长廊透视）
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const x = 120 + t * 1200;
        const s = 1 - t * 0.55;
        const top = H * 0.42 + (1 - s) * 160;
        body += `<path d="M${r2(x)} ${r2(H * 0.92)} L${r2(x)} ${r2(top)} Q${r2(x + 60 * s)} ${r2(top - 70 * s)} ${r2(
          x + 120 * s
        )} ${r2(top)} L${r2(x + 120 * s)} ${r2(H * 0.92)}" stroke="#fff" stroke-width="${r2(4 * s + 1)}" opacity="${r2(
          0.34 - t * 0.12
        )}" fill="none"/>`;
      }
    } else if (spec.accentShapes === 'neighbor') {
      // 前景：社区人形剪影群
      for (let i = 0; i < 9; i++) {
        const x = 200 + rand() * 1450;
        const s = 0.7 + rand() * 0.8;
        const baseY = H * 0.95;
        body += `<g opacity="${r2(0.1 + rand() * 0.1)}" fill="#000">
          <circle cx="${r2(x)}" cy="${r2(baseY - 210 * s)}" r="${r2(26 * s)}"/>
          <path d="M${r2(x - 46 * s)} ${r2(baseY)} q0 -${r2(150 * s)} ${r2(46 * s)} -${r2(150 * s)} q${r2(
          46 * s
        )} 0 ${r2(46 * s)} ${r2(150 * s)} Z"/>
        </g>`;
      }
    } else {
      // 前景：夜间灯带与市集车棚
      for (let i = 0; i < 26; i++) {
        const x = 80 + rand() * 1760;
        const y = H * 0.55 + rand() * 330;
        body += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(1.6 + rand() * 3.4)}" fill="#FFE6B0" opacity="${r2(
          0.25 + rand() * 0.55
        )}"/>`;
      }
      body += `<circle cx="${r2(W * 0.82)}" cy="${r2(H * 0.22)}" r="96" fill="#FFF3D6" opacity="0.9"/>`;
      body += `<circle cx="${r2(W * 0.82)}" cy="${r2(H * 0.22)}" r="150" fill="#FFF3D6" opacity="0.12"/>`;
    }

    // 底部渐变压暗，方便文字压在上面
    reg.add(`fade-${spec.seed}`, linear(`fade-${spec.seed}`, [['#000', 0, 0], ['#000', 0.55, 0.18], ['#000', 1, 0.55]], { x2: 0, y2: 1 }));
    body += `<rect width="${W}" height="${H}" fill="url(#fade-${spec.seed})"/>`;

    write(spec.file, svgDoc(W, H, reg.render() + body, ' preserveAspectRatio="xMidYMid slice"'));
  }
}

/* ================================================================ */
/* 3. 内页头部图（各栏目）                                            */
/* ================================================================ */
function generatePageHeaders() {
  const W = 1920;
  const H = 460;
  const pages = [
    ['header-about.svg', THEMES.brand, 101],
    ['header-product.svg', THEMES.fresh, 102],
    ['header-mode.svg', THEMES.sky, 103],
    ['header-duty.svg', THEMES.wheat, 104],
    ['header-news.svg', THEMES.slate, 105],
    ['header-contact.svg', THEMES.coral, 106],
  ];
  for (const [file, theme, seed] of pages) {
    const reg = defsRegistry();
    const rand = mulberry32(seed);
    let body = skyline(reg, theme, W, H, rand, { baseY: H * 1.02, density: 1.2 });
    body += beams(W, H);
    reg.add(`fadeH${seed}`, linear(`fadeH${seed}`, [['#000', 0, 0.42], ['#000', 0.6, 0.12], ['#000', 1, 0.3]], { x2: 1, y2: 0 }));
    body += `<rect width="${W}" height="${H}" fill="url(#fadeH${seed})"/>`;
    write(file, svgDoc(W, H, reg.render() + body, ' preserveAspectRatio="xMidYMid slice"'));
  }
}

/* ================================================================ */
/* 4. 集团业务配图（4 张，各主题不同）                                */
/* ================================================================ */
function generateBusinessCovers() {
  const W = 1600;
  const H = 1000;
  const specs = [
    ['biz-smart-market.svg', THEMES.fresh, 201, 'stall'],
    ['biz-neighbor-center.svg', THEMES.sky, 202, 'building'],
    ['biz-dining.svg', THEMES.coral, 203, 'bowl'],
    ['biz-street.svg', THEMES.dusk, 204, 'street'],
  ];

  for (const [file, theme, seed, motive] of specs) {
    const reg = defsRegistry();
    const rand = mulberry32(seed);
    let body = skyline(reg, theme, W, H, rand, { baseY: H * 0.9 });

    if (motive === 'stall') {
      // 菜市场摊位：遮阳顶棚 + 货架
      for (let i = 0; i < 6; i++) {
        const x = 150 + i * 230;
        body += `<path d="M${x} 420 q60 -70 120 0 Z" fill="#fff" opacity="${0.12 + (i % 2) * 0.06}"/>`;
        body += `<rect x="${x + 8}" y="430" width="104" height="120" rx="10" fill="#000" opacity="0.16"/>`;
        // 框里的果蔬点
        for (let k = 0; k < 14; k++) {
          body += `<circle cx="${r2(x + 22 + rand() * 76)}" cy="${r2(455 + rand() * 80)}" r="${r2(7 + rand() * 6)}" fill="${
            ['#9BE07F', '#FFDE7A', '#FF8F6B', '#7FD8F7'][k % 4]
          }" opacity="${r2(0.45 + rand() * 0.4)}"/>`;
        }
      }
      // 地砖
      for (let i = 0; i < 10; i++) {
        body += `<path d="M${i * 170} ${H} L${i * 170 + 260} ${H * 0.78}" stroke="#fff" stroke-width="1.5" opacity="0.07"/>`;
      }
    } else if (motive === 'building') {
      // 邻里中心：主体建筑 + 15 分钟圈
      body += `<g opacity="0.2">
        <rect x="520" y="330" width="560" height="560" rx="18" fill="#000"/>
        <rect x="580" y="400" width="440" height="120" rx="8" fill="#CFEFFF" opacity="0.5"/>
        ${Array.from({ length: 4 }, (_, i) => `<rect x="${600 + i * 108}" y="560" width="72" height="56" rx="6" fill="#CFEFFF" opacity="0.35"/>`).join('')}
        ${Array.from({ length: 4 }, (_, i) => `<rect x="${600 + i * 108}" y="650" width="72" height="56" rx="6" fill="#CFEFFF" opacity="0.35"/>`).join('')}
      </g>`;
      body += `<circle cx="800" cy="650" r="300" stroke="#fff" stroke-width="2" stroke-dasharray="10 14" opacity="0.32" fill="none"/>`;
      body += `<circle cx="800" cy="650" r="440" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 18" opacity="0.16" fill="none"/>`;
    } else if (motive === 'bowl') {
      // 团餐：碗 + 蒸汽
      body += `<g opacity="0.2">
        <path d="M600 620 q200 220 400 0 Z" fill="#000"/>
        <ellipse cx="800" cy="618" rx="200" ry="26" fill="#FFE3CC" opacity="0.5"/>
      </g>`;
      for (let i = 0; i < 4; i++) {
        const x = 690 + i * 74;
        body += `<path d="M${x} 560 q28 -70 0 -140 q-28 -70 0 -130" stroke="#FFE3CC" stroke-width="5" opacity="${r2(
          0.12 + rand() * 0.18
        )}" fill="none" stroke-linecap="round"/>`;
      }
    } else {
      // 特色街区：灯串 + 老建筑立面
      body += `<path d="M0 320 Q400 440 800 320 T1600 320" stroke="#FFE6B0" stroke-width="3" fill="none" opacity="0.35"/>`;
      for (let i = 0; i < 22; i++) {
        const t = i / 21;
        const x = t * W;
        const y = 320 + Math.sin(t * Math.PI * 2) * 70;
        body += `<circle cx="${r2(x)}" cy="${r2(y + 26)}" r="${r2(4 + rand() * 3)}" fill="#FFE6B0" opacity="${r2(0.35 + rand() * 0.5)}"/>`;
      }
      body += `<g opacity="0.2">
        <rect x="300" y="470" width="300" height="420" rx="10" fill="#000"/>
        <rect x="640" y="410" width="340" height="480" rx="10" fill="#000"/>
        <rect x="1020" y="500" width="280" height="390" rx="10" fill="#000"/>
      </g>`;
    }

    reg.add(`fadeBiz${seed}`, linear(`fadeBiz${seed}`, [['#000', 0, 0], ['#000', 1, 0.45]], { x2: 0, y2: 1 }));
    body += `<rect width="${W}" height="${H}" fill="url(#fadeBiz${seed})"/>`;
    write(file, svgDoc(W, H, reg.render() + body, ' preserveAspectRatio="xMidYMid slice"'));
  }
}

/* ================================================================ */
/* 5. 项目案例图（6 张，同主题不同构图，制作成"门店照片"观感）        */
/* ================================================================ */
function generateProjects() {
  const W = 1000;
  const H = 700;
  const themes = [THEMES.sky, THEMES.fresh, THEMES.wheat, THEMES.coral, THEMES.slate, THEMES.dusk];
  for (let i = 0; i < 6; i++) {
    const theme = themes[i];
    const reg = defsRegistry();
    const rand = mulberry32(300 + i * 7);
    let body = skyline(reg, theme, W, H, rand, { baseY: H * 0.78, density: 0.75 });

    // 主建筑
    const bx = 120 + i * 26;
    const bw = 520;
    const by = 200 + (i % 3) * 24;
    body += `<g opacity="0.26">
      <rect x="${bx}" y="${by}" width="${bw}" height="${H - by}" rx="10" fill="#000"/>
      <rect x="${bx + 40}" y="${by + 60}" width="${bw - 80}" height="90" rx="6" fill="#${['DAEFFF', 'E3F7C9', 'FFF0C9', 'FFE3CC', 'D8ECFF', 'FFD9E6'][i]}" opacity="0.55"/>
    </g>`;
    // 招牌
    body += `<rect x="${bx + 60}" y="${by + 16}" width="${bw - 120}" height="30" rx="6" fill="#${['FFFFFF', 'FFFFFF', 'FFFFFF', 'FFFFFF', 'FFFFFF', 'FFFFFF'][i]}" opacity="0.28"/>`;
    // 窗户网格
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        if (rand() > 0.24) {
          body += `<rect x="${bx + 46 + col * 90}" y="${by + 180 + row * 86}" width="66" height="58" rx="5" fill="#fff" opacity="${r2(
            0.1 + rand() * 0.16
          )}"/>`;
        }
      }
    }
    // 门前人流点
    for (let k = 0; k < 12; k++) {
      const x = 120 + rand() * 800;
      const y = H * 0.84 + rand() * 70;
      body += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(6 + rand() * 7)}" fill="#000" opacity="${r2(0.12 + rand() * 0.14)}"/>`;
    }
    reg.add(`fadeP${i}`, linear(`fadeP${i}`, [['#000', 0, 0], ['#000', 1, 0.38]], { x2: 0, y2: 1 }));
    body += `<rect width="${W}" height="${H}" fill="url(#fadeP${i})"/>`;
    write(`project-0${i + 1}.svg`, svgDoc(W, H, reg.render() + body, ' preserveAspectRatio="xMidYMid slice"'));
  }
}

/* ================================================================ */
/* 6. 荣誉资质证书占位图（12 张不同花纹）                             */
/* ================================================================ */
function generateCertificates() {
  const W = 620;
  const H = 860;
  const palettes = [
    ['#8E0B12', '#C8161D'],
    ['#0F4C43', '#17795F'],
    ['#123B5E', '#1F6E9E'],
    ['#5A3B12', '#9C6B1F'],
    ['#241542', '#4B2B6E'],
    ['#1C2430', '#33465C'],
  ];
  for (let i = 0; i < 12; i++) {
    const [c1, c2] = palettes[i % palettes.length];
    const reg = defsRegistry();
    const rand = mulberry32(500 + i * 13);
    reg.add(`certBg${i}`, linear(`certBg${i}`, [['#FFFDF8', 0], ['#F6EFE2', 1]], { x2: 0, y2: 1 }));
    let body = `<rect width="${W}" height="${H}" fill="url(#certBg${i})"/>`;
    // 外框
    body += `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="${c1}" stroke-width="3" opacity="0.85"/>`;
    body += `<rect x="38" y="38" width="${W - 76}" height="${H - 76}" fill="none" stroke="${c2}" stroke-width="1" opacity="0.5"/>`;
    // 顶部装饰
    body += `<path d="M26 26 h140 v3 H29 v140 h-3 Z" fill="${c1}" opacity="0.5"/>`;
    body += `<path d="M${W - 26} ${H - 26} h-140 v-3 h137 v-140 h3 Z" fill="${c1}" opacity="0.5"/>`;
    // 徽章
    body += `<circle cx="${W / 2}" cy="176" r="52" fill="none" stroke="${c1}" stroke-width="3" opacity="0.8"/>`;
    body += `<circle cx="${W / 2}" cy="176" r="42" fill="none" stroke="${c2}" stroke-width="1.5" stroke-dasharray="4 5" opacity="0.7"/>`;
    body += `<path d="M${W / 2} 148 l8 20 22 2 -17 15 6 22 -19 -12 -19 12 6 -22 -17 -15 22 -2 Z" fill="${c2}" opacity="0.85"/>`;
    // 标题条（用色块代替真实文字）
    body += `<rect x="${W / 2 - 150}" y="268" width="300" height="16" rx="4" fill="${c1}" opacity="0.72"/>`;
    body += `<rect x="${W / 2 - 92}" y="298" width="184" height="9" rx="3" fill="${c2}" opacity="0.4"/>`;
    // 正文行
    for (let k = 0; k < 7; k++) {
      const wd = 220 + rand() * 180;
      body += `<rect x="${W / 2 - wd / 2}" y="${352 + k * 34}" width="${r2(wd)}" height="8" rx="4" fill="#6B5D4B" opacity="${r2(
        0.16 + rand() * 0.16
      )}"/>`;
    }
    // 印章
    body += `<g transform="translate(${W - 148},${H - 178})" opacity="0.72">
      <circle cx="0" cy="0" r="58" fill="none" stroke="${c1}" stroke-width="4"/>
      <circle cx="0" cy="0" r="48" fill="none" stroke="${c1}" stroke-width="1.4"/>
      <rect x="-30" y="-16" width="60" height="9" rx="2" fill="${c1}" opacity="0.75"/>
      <rect x="-30" y="0" width="60" height="9" rx="2" fill="${c1}" opacity="0.75"/>
      <rect x="-22" y="16" width="44" height="7" rx="2" fill="${c1}" opacity="0.55"/>
    </g>`;
    // 左下角编号
    body += `<rect x="70" y="${H - 96}" width="120" height="8" rx="4" fill="#6B5D4B" opacity="0.2"/>`;
    body += `<rect x="70" y="${H - 78}" width="86" height="8" rx="4" fill="#6B5D4B" opacity="0.2"/>`;
    write(`cert-${String(i + 1).padStart(2, '0')}.svg`, svgDoc(W, H, reg.render() + body));
  }
}

/* ================================================================ */
/* 7. 人物/团队占位头像（剪影）                                       */
/* ================================================================ */
function generateAvatars() {
  const W = 400;
  const H = 400;
  const palettes = [
    ['#F2C6BE', '#C8161D'],
    ['#C7E3D6', '#17795F'],
    ['#CBDDEF', '#1F6E9E'],
    ['#E7D3F0', '#4B2B6E'],
    ['#F0E1C0', '#9C6B1F'],
    ['#D6DEE8', '#33465C'],
  ];
  for (let i = 0; i < 6; i++) {
    const [bgSoft, fg] = palettes[i];
    const reg = defsRegistry();
    reg.add(`av${i}`, linear(`av${i}`, [[bgSoft, 0], ['#FFFFFF', 1]], { x2: 0, y2: 1 }));
    const body = `
      <rect width="${W}" height="${H}" fill="url(#av${i})"/>
      <circle cx="200" cy="158" r="62" fill="${fg}" opacity="0.82"/>
      <path d="M78 400 q0 -132 122 -132 q122 0 122 132 Z" fill="${fg}" opacity="0.82"/>
    `;
    write(`avatar-0${i + 1}.svg`, svgDoc(W, H, reg.render() + body));
  }
}

/* ================================================================ */
/* 8. 二维码占位（确定性矩阵，视觉上像二维码，不可扫码）              */
/* ================================================================ */
function generateQrPlaceholders() {
  const N = 29;
  const cell = 8;
  const pad = 16;
  const size = N * cell + pad * 2;
  for (let v = 0; v < 2; v++) {
    const rand = mulberry32(900 + v);
    let body = `<rect width="${size}" height="${size}" fill="#fff"/>`;
    const inFinder = (r, c) =>
      (r < 9 && c < 9) || (r < 9 && c >= N - 9) || (r >= N - 9 && c < 9);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (inFinder(r, c)) continue;
        if (rand() > 0.5) {
          body += `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="#1B1B1F"/>`;
        }
      }
    }
    const finder = (r, c) => `
      <rect x="${pad + c * cell}" y="${pad + r * cell}" width="${7 * cell}" height="${7 * cell}" fill="#1B1B1F"/>
      <rect x="${pad + (c + 1) * cell}" y="${pad + (r + 1) * cell}" width="${5 * cell}" height="${5 * cell}" fill="#fff"/>
      <rect x="${pad + (c + 2) * cell}" y="${pad + (r + 2) * cell}" width="${3 * cell}" height="${3 * cell}" fill="#1B1B1F"/>`;
    body += finder(0, 0) + finder(0, N - 7) + finder(N - 7, 0);
    write(`qr-${v + 1}.svg`, svgDoc(size, size, body));
  }
}

/* ================================================================ */
/* 9. 图标集（线性风格，统一 stroke=currentColor）                    */
/* ================================================================ */
const ICONS = {
  'icon-mission': '<path d="M12 3l2.6 5.6 6.2.7-4.6 4.2 1.3 6.1L12 16.7 6.5 19.6l1.3-6.1L3.2 9.3l6.2-.7z"/>',
  'icon-vision': '<circle cx="12" cy="12" r="3.2"/><path d="M2.2 12S5.6 5.8 12 5.8 21.8 12 21.8 12 18.4 18.2 12 18.2 2.2 12 2.2 12z"/>',
  'icon-value': '<path d="M12 21s-7.5-4.4-7.5-10A4.5 4.5 0 0 1 12 8a4.5 4.5 0 0 1 7.5 3c0 5.6-7.5 10-7.5 10z"/>',
  'icon-philosophy': '<path d="M12 21V8"/><path d="M12 8a4 4 0 1 0-4-4c0 2 1.5 3.4 4 4z"/><path d="M12 11c2.9-.5 4.6-2 4.6-4.3A3.6 3.6 0 0 0 12 8z"/><path d="M4 21h16"/>',
  'icon-smart': '<rect x="4" y="3" width="16" height="13" rx="2"/><path d="M9 21h6M12 16v5M8 7h3M8 10.5h6"/>',
  'icon-convenient': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  'icon-featured': '<path d="M4 5h16v10H4z"/><path d="M9 19h6M12 15v4"/><path d="M8 10.5h2M14 8.5h2"/>',
  'icon-standard': '<path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  'icon-human': '<circle cx="9.5" cy="8" r="3"/><path d="M3.8 20v-1.6A4.5 4.5 0 0 1 8.3 14h2.4a4.5 4.5 0 0 1 4.5 4.4V20"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.4a4.5 4.5 0 0 1 2.4 4V20"/>',
  'icon-green': '<path d="M5 19c0-8 5.5-13 15-13 0 9-5 14-13 14"/><path d="M5 19c1-5 4-8 8-9.5"/>',
  'icon-merchant': '<path d="M4 9h16l-1.4 10.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8z"/><path d="M8.5 9V6.5a3.5 3.5 0 0 1 7 0V9"/>',
  'icon-resident': '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.6V20h13V9.6"/><path d="M10 20v-5h4v5"/>',
  'icon-government': '<path d="M3 10l9-6 9 6v2H3z"/><path d="M6 12v7M11 12v7M15 12v7M20 12v7"/><path d="M3 21h18"/>',
  'icon-phone': '<path d="M6.2 3.5h3l1.6 4-2 1.4a12 12 0 0 0 6.3 6.3l1.4-2 4 1.6v3a2.5 2.5 0 0 1-2.7 2.5C10.8 19.6 4.4 13.2 3.7 6.2A2.5 2.5 0 0 1 6.2 3.5z"/>',
  'icon-mail': '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7.5l8 5.5 8-5.5"/>',
  'icon-pin': '<path d="M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  'icon-clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.4l3.4 2"/>',
  'icon-arrow-right': '<path d="M5 12h13M12.5 5.5L19 12l-6.5 6.5"/>',
  'icon-arrow-left': '<path d="M19 12H6M11.5 5.5L5 12l6.5 6.5"/>',
  'icon-arrow-up': '<path d="M12 19V6M5.5 12.5L12 6l6.5 6.5"/>',
  'icon-play': '<circle cx="12" cy="12" r="9"/><path d="M10 8.4l5.6 3.6-5.6 3.6z" fill="currentColor"/>',
  'icon-quote': '<path d="M9.5 6C6.5 7.2 5 9.6 5 13v5h5.5v-6H8c0-2 .8-3.4 2.4-4zM19 6c-3 1.2-4.5 3.6-4.5 7v5H20v-6h-2.5c0-2 .8-3.4 2.4-4z"/>',
  'icon-shield': '<path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6z"/>',
  'icon-truck': '<path d="M3 7h10v9H3z"/><path d="M13 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  'icon-leaf': '<path d="M20 4C10 4 4 9 4 17c0 1 .2 2 .2 2S8 11 17 9c0 0-8 4-10 10h2c0 0 12 1 11-15z"/>',
  'icon-store': '<path d="M4 4h16l1.5 5a3 3 0 0 1-3 3.2 3 3 0 0 1-3-2.6 3 3 0 0 1-3 2.6 3 3 0 0 1-3-2.6 3 3 0 0 1-3 2.6A3 3 0 0 1 3.5 9z"/><path d="M5 12.5V20h14v-7.5"/>',
  'icon-chart': '<path d="M4 20h16"/><rect x="6" y="11" width="3.4" height="6" rx="1"/><rect x="11.3" y="7" width="3.4" height="10" rx="1"/><rect x="16.6" y="13" width="3.4" height="4" rx="1"/>',
  'icon-users': '<circle cx="8.5" cy="8.5" r="3.2"/><path d="M2.8 20a5.7 5.7 0 0 1 11.4 0"/><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.2 14.6A5.7 5.7 0 0 1 21.2 20"/>',
  'icon-build': '<path d="M3 21h18"/><path d="M6 21V8l6-4 6 4v13"/><path d="M10 21v-5h4v5"/>',
};

function generateIcons() {
  const out = {};
  for (const [name, inner] of Object.entries(ICONS)) {
    out[name] = inner;
    write(
      `${name}.svg`,
      svgDoc(
        24,
        24,
        `<g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none">${inner}</g>`
      )
    );
  }
  // JS 侧也用到，导出一份 spritesheet
  const symbols = Object.entries(ICONS)
    .map(
      ([name, inner]) =>
        `<symbol id="${name}" viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none">${inner}</g></symbol>`
    )
    .join('');
  write('sprite.svg', `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">${symbols}</svg>`);
  return out;
}

/* ================================================================ */
/* 10. 纹理 / 装饰                                                    */
/* ================================================================ */
function generateDecor() {
  // 噪点纹理
  write(
    'noise.svg',
    svgDoc(
      200,
      200,
      `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="200" height="200" filter="url(#n)" opacity="0.5"/>`
    )
  );

  // 点阵
  const dots = [];
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) dots.push(`<circle cx="${x * 10 + 2}" cy="${y * 10 + 2}" r="1.2"/>`);
  write('dots.svg', svgDoc(200, 200, `<g fill="#C8161D" opacity="0.18">${dots.join('')}</g>`));

  // 新闻默认封面（无图时使用）
  const themes = [THEMES.brand, THEMES.fresh, THEMES.sky, THEMES.wheat, THEMES.dusk];
  for (let i = 0; i < 5; i++) {
    const reg = defsRegistry();
    const rand = mulberry32(700 + i * 9);
    let body = skyline(reg, themes[i], 800, 560, rand, { baseY: 520, density: 0.6 });
    body += `<rect width="800" height="560" fill="#000" opacity="0.22"/>`;
    write(`news-default-${i + 1}.svg`, svgDoc(800, 560, reg.render() + body, ' preserveAspectRatio="xMidYMid slice"'));
  }
}

/* ================================================================ */
/* 11. 企业模式 / 社会责任 示意图                                     */
/* ================================================================ */
function generateDiagrams() {
  // 产业链示意
  const chain = `
    <defs>${linear('chg', [['#C8161D', 0], ['#E8552F', 1]])}</defs>
    <g font-family="'PingFang SC','Microsoft YaHei',sans-serif" font-size="15" fill="#1B1B1F" text-anchor="middle">
      ${['种养基地', '生鲜物流', '中央厨房', '门店终端', '百姓餐桌']
        .map((t, i) => {
          const x = 60 + i * 190;
          return `
          <circle cx="${x}" cy="80" r="34" fill="url(#chg)" opacity="${1 - i * 0.12}"/>
          <text x="${x}" y="86" fill="#fff" font-weight="600" font-size="13">${i + 1}</text>
          <text x="${x}" y="146">${t}</text>
          ${i < 4 ? `<path d="M${x + 40} 80 h100" stroke="#C8161D" stroke-width="1.5" stroke-dasharray="4 5" opacity="0.5"/><path d="M${x + 132} 76 l8 4 -8 4z" fill="#C8161D" opacity="0.6"/>` : ''}
        `;
        })
        .join('')}
    </g>`;
  write('diagram-chain.svg', svgDoc(1000, 180, chain));

  // 15 分钟生活圈示意
  const circle = `
    <defs>${radial('glowC', [['#C8161D', 0, 0.16], ['#C8161D', 1, 0]])}</defs>
    <circle cx="300" cy="300" r="290" fill="url(#glowC)"/>
    <circle cx="300" cy="300" r="130" fill="none" stroke="#C8161D" stroke-width="1.5" stroke-dasharray="7 9" opacity="0.55"/>
    <circle cx="300" cy="300" r="225" fill="none" stroke="#C8161D" stroke-width="1.5" stroke-dasharray="4 12" opacity="0.3"/>
    <circle cx="300" cy="300" r="52" fill="#C8161D"/>
    <g font-family="'PingFang SC','Microsoft YaHei',sans-serif" font-size="13" fill="#fff" text-anchor="middle">
      <text x="300" y="296" font-weight="700" font-size="14">好邻里</text>
      <text x="300" y="316" font-size="11" opacity="0.8">生活中心</text>
    </g>
    ${['菜场', '超市', '餐饮', '教育', '医疗', '文体']
      .map((t, i) => {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const x = 300 + Math.cos(a) * 225;
        const y = 300 + Math.sin(a) * 225;
        return `<circle cx="${r2(x)}" cy="${r2(y)}" r="30" fill="#fff" stroke="#E6E0DA"/><text x="${r2(x)}" y="${r2(
          y + 5
        )}" font-family="'PingFang SC','Microsoft YaHei',sans-serif" font-size="12" fill="#3A3A42" text-anchor="middle">${t}</text>`;
      })
      .join('')}
    `;
  write('diagram-circle.svg', svgDoc(600, 600, circle));

  // 社会责任：数据柱状装饰（纯装饰）
  const bars = Array.from({ length: 14 }, (_, i) => {
    const h = 40 + mulberry32(i + 3)() * 150;
    return `<rect x="${30 + i * 42}" y="${200 - h}" width="22" height="${r2(h)}" rx="8" fill="#C8161D" opacity="${r2(
      0.18 + (i / 14) * 0.6
    )}"/>`;
  }).join('');
  write('diagram-bars.svg', svgDoc(640, 220, bars));
}

/* ================================================================ */
/* 执行                                                              */
/* ================================================================ */
function main() {
  generateLogo();
  generateBanners();
  generatePageHeaders();
  generateBusinessCovers();
  generateProjects();
  generateCertificates();
  generateAvatars();
  generateQrPlaceholders();
  generateIcons();
  generateDecor();
  generateDiagrams();

  const files = fs.readdirSync(OUT).sort();
  console.log(`✔ 已生成 ${files.length} 个原创素材 → public/assets/svg/`);
  console.log(files.map((f) => '  · ' + f).join('\n'));
}

main();
