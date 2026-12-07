# 社区商业集团官网 · 完整建站工程

参考「南京好邻里集团」官网（njhll.com.cn）的信息架构与功能范围，**从零独立实现**的企业官网系统。
前台展示 + 新闻发布 + 留言管理 + 站点配置，全部开箱即用。

- **技术栈**：Node.js 原生 HTTP + 内置 `node:sqlite`
- **第三方依赖**：**零**（不需要 `npm install`）
- **图片素材**：全部由脚本程序化生成（原创 SVG），无版权风险

---

## 一、快速开始

### 环境要求

- **Node.js ≥ 22.13**（推荐 22.13+ 或 24.x）
  依赖内置模块 `node:sqlite`，低版本会报 `ERR_UNKNOWN_BUILTIN_MODULE`。
- 无需数据库服务，SQLite 文件自动创建。

### 三步启动

```bash
# 1. 初始化数据（仅首次）
node scripts/seed.js

# 2. 启动服务
node server.js

# 3. 打开浏览器
#    前台  http://127.0.0.1:3000/
#    后台  http://127.0.0.1:3000/admin/
```

默认后台账号：**admin / Admin@123456**（登录后请立即在「修改密码」中更换）

### 常用命令

| 命令 | npm 写法 | 作用 |
|---|---|---|
| `node server.js` | `npm start` | 启动服务（默认 127.0.0.1:3000） |
| `node --watch server.js` | `npm run dev` | 开发模式，改代码自动重启 |
| `node scripts/seed.js` | `npm run seed` | 写入示例数据（数据库为空时） |
| `node scripts/seed.js --force` | `npm run seed:force` | 清空并重建示例数据 |
| `node scripts/clean.js` | `npm run clean` | 清理测试残留数据 |
| `node scripts/generate-assets.js` | `npm run assets` | 重新生成全部 SVG 素材 |
| `node scripts/check.js` | `npm run check` | 全站页面体检（状态码 / 模板残留） |
| `node scripts/e2e-test.js` | `npm test` | 后台端到端测试（54 项） |
| `node scripts/shoot.js` | `npm run shoot` | 截图到 `_shots/`，人工核对视觉效果 |

### 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `PORT` | `3000` | 监听端口 |
| `HOST` | `127.0.0.1` | 监听地址，公网部署改 `0.0.0.0` |
| `ADMIN_USER` | `admin` | 首次启动创建的管理员账号 |
| `ADMIN_PASS` | `Admin@123456` | 首次启动创建的管理员密码 |
| `DB_FILE` | `data/site.db` | 数据库文件路径 |
| `DATA_DIR` | `data/` | 数据目录 |
| `ACCESS_LOG` | 开启 | 设为 `0` 关闭访问日志 |

---

## 二、目录结构

```
neighbor-site/
├── server.js                  入口：HTTP 服务 + 路由匹配 + 静态资源
├── package.json
├── data/
│   └── site.db                SQLite 数据库（自动创建）
├── scripts/
│   ├── generate-assets.js     原创 SVG 素材生成器（84 个文件）
│   ├── seed.js                示例数据
│   ├── clean.js               清理测试数据
│   ├── check.js               全站体检
│   └── _e2e-admin.js          后台端到端测试
├── public/                    静态资源（可直接被 Nginx 托管）
│   ├── css/
│   │   ├── base.css           设计系统：色彩 / 字体 / 版心 / 按钮 / 动画
│   │   ├── layout.css         头部 / 导航 / 抽屉 / 页脚 / 侧边工具
│   │   ├── pages.css          正文排版 / 时间轴 / 灯箱 / 分页
│   │   ├── home.css           首页
│   │   ├── about.css          关于我们
│   │   ├── product.css        集团业务
│   │   ├── mode.css           企业模式
│   │   ├── duty.css           社会责任
│   │   ├── news.css           新闻
│   │   ├── contact.css        招商合作
│   │   └── admin.css          后台
│   ├── js/
│   │   ├── main.js            公共交互（滚动/抽屉/显隐/数字/轨道/灯箱）
│   │   ├── home.js  about.js  mode.js  duty.js  news.js  contact.js  product.js
│   ├── assets/svg/            程序化生成的原创素材
│   └── uploads/               后台上传的图片
└── src/
    ├── config.js              配置与默认站点设置
    ├── db.js                  数据层（建表 / 查询 / 设置）
    ├── template.js            内置模板引擎（if / each / unless / 转义）
    ├── http-util.js           请求解析 / multipart / Cookie / HTML 清洗
    ├── auth.js                scrypt 密码 / 会话 / 限流
    ├── page.js                前台页面拼装
    ├── routes/
    │   ├── site.js            前台路由 + 留言 API + sitemap
    │   └── admin.js           后台路由（13 个页面）
    ├── services/content.js    内容聚合（新闻 / 业务 / 导航 / 分页）
    ├── data/                  静态文案（about / mode / duty）
    └── views/
        ├── partials/index.html 前台布局
        ├── pages/              首页与 8 个内页模板
        └── admin/              后台布局与 13 个页面模板
```

---

## 三、页面清单

### 前台

| 地址 | 页面 | 主要功能 |
|---|---|---|
| `/` | 首页 | 全屏轮播（自动/键盘/触摸）、数字滚动、集团产业横向拖拽轨道、六化网格、项目案例轨道、新闻三栏、招商 CTA |
| `/about.html` | 关于我们 | 公司简介、4 项数据、企业文化 4 卡、发展历程 12 节点时间轴（滚动进度）、荣誉资质 12 张（灯箱）、媒体报道、战略蓝图、团队建设 |
| `/product.html` | 集团业务 | 业务行卡片、产业链 5 段流程 |
| `/detail/<slug>.html` | 业务详情 | 头图、富文本正文、其他业务侧栏、CTA |
| `/mode.html` | 企业模式 | 4 个锚点板块：发展模式（三角）、产业链（5 步）、15 分钟圈、六化 Tab 切换 |
| `/duty.html` | 社会责任 | 4 个锚点板块：总述、关爱帮扶 8 图、创文创卫（灯箱）、振兴乡村 4 步 |
| `/news.html` | 新闻列表 | 栏目切换、分页、搜索 |
| `/news/<id>.html` | 栏目列表 | 单栏目分页 |
| `/article/<id>.html` | 新闻详情 | 摘要、富文本、上一篇/下一篇、相关推荐、浏览量自增 |
| `/contact.html` | 招商合作 | 项目招商 / 商铺招商 / 联系方式 / 二维码 / **留言表单**（前端校验 + 后端二次校验 + XSS 清洗 + 限流） |
| `/robots.txt` `/sitemap.xml` | SEO | 自动生成 |

### 后台 `/admin/`

| 地址 | 功能 |
|---|---|
| `/admin/login` | 登录（scrypt 加盐、失败限流） |
| `/admin/` | 控制台：未读留言、新闻数、浏览量、上线检查清单 |
| `/admin/messages` | 留言列表：全部/未读/已读筛选、搜索、分页、删除 |
| `/admin/messages/:id` | 留言详情（打开即标记已读）、一键拨号/发邮件 |
| `/admin/messages/export` | 导出 CSV（带 BOM，Excel 直接打开） |
| `/admin/articles` | 新闻列表：栏目/状态筛选、搜索、预览、删除 |
| `/admin/articles/new` `/admin/articles/:id` | 新建/编辑新闻：富文本、封面（地址或上传）、发布时间、置顶、草稿 |
| `/admin/categories` | 栏目增删改、排序 |
| `/admin/businesses` | 业务板块增删改（自动同步到首页/列表/导航） |
| `/admin/banners` | 首页轮播增删改、上传 |
| `/admin/settings` | 站点设置：名称、联系方式、广告数字、备案号（四组，即时生效） |
| `/admin/password` | 修改密码 |

---

## 四、素材替换指引

所有图片都是 `public/assets/svg/` 下的 **程序化生成 SVG**，可以三种方式替换：

### 方式一：直接覆盖同名文件（最快）

```bash
# 例：把首页第一张横幅换成自己的图
cp 你的图.jpg public/assets/svg/banner-01.svg   # 不推荐，扩展名会误导
```

更推荐：把图片放进 `public/uploads/`，然后在**后台**修改对应字段指向它。

### 方式二：走后台（推荐，非技术人员可操作）

| 要换的图 | 后台路径 |
|---|---|
| 首页轮播 3 张 | 首页轮播 → 编辑 → 上传背景图 |
| 4 个业务配图 | 业务板块 → 编辑 → 上传封面图 |
| 新闻封面 | 新闻管理 → 编辑 → 上传封面 |
| 荣誉资质 / 项目案例 / 团队照片 | 目前在后端数据文件中（见方式三） |

### 方式三：改数据文件

| 内容 | 文件 |
|---|---|
| 关于我们（简介、文化、历程、荣誉、媒体、蓝图、团队、案例） | `src/data/about.js` |
| 企业模式（发展模式、产业链、生活圈、六化） | `src/data/mode.js` |
| 社会责任（帮扶、创文、乡村） | `src/data/duty.js` |

把 `image: '/assets/svg/xxx.svg'` 改成 `image: '/uploads/你的图.jpg'` 即可。

### 需要替换的占位素材清单

| 文件 | 说明 | 建议尺寸 |
|---|---|---|
| `banner-01~03.svg` | 首页大横幅 | 1920×1000 |
| `header-*.svg` | 内页头图 6 张 | 1920×460 |
| `biz-*.svg` | 四大业务配图 | 1600×1000 |
| `project-01~06.svg` | 项目案例 | 1000×700 |
| `cert-01~12.svg` | 荣誉资质证书 | 620×860 |
| `news-default-1~5.svg` | 新闻默认封面 | 800×560 |
| `qr-1.svg` `qr-2.svg` | 二维码（**不可扫码**，需替换） | 任意方形 |
| `logo.svg` | 站点 Logo | 160×160 |

---

## 五、生产部署

### 方式一：直接跑（适合内网/测试）

```bash
HOST=0.0.0.0 PORT=80 ADMIN_PASS='换成强密码' node server.js
```

建议用 PM2 守护：

```bash
npm i -g pm2
pm2 start server.js --name site --env production
pm2 save && pm2 startup
```

### 方式二：Nginx 反向代理（推荐，可上 HTTPS）

```nginx
server {
    listen 80;
    server_name your-domain.com;
    client_max_body_size 8m;          # 允许上传 4MB 图片

    # 静态资源交给 Nginx，性能更好
    location /assets/  { root /var/www/neighbor-site/public; expires 30d; }
    location /uploads/ { root /var/www/neighbor-site/public; expires 30d; }
    location /css/     { root /var/www/neighbor-site/public; expires 7d; }
    location /js/      { root /var/www/neighbor-site/public; expires 7d; }

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }
}
```

> ⚠️ `X-Forwarded-Proto` 必须传，否则绕过 HTTPS 时会话 Cookie 不会带 `Secure` 标记。

### 上线检查清单

- [ ] 后台「修改密码」换成强密码（或启动时用 `ADMIN_PASS` 指定）
- [ ] 「站点设置」填入真实公司名、电话、地址、**ICP 备案号**
- [ ] 替换 logo、横幅、业务图、**二维码**
- [ ] 荣誉证书与案例换成真实素材，删除示例新闻与留言
- [ ] 配好 HTTPS（`certbot --nginx`）
- [ ] 设置定时备份：`cp data/site.db data/backup-$(date +%F).db`
- [ ] `robots.txt` 已自动屏蔽 `/admin/`

---

## 六、安全设计

| 风险 | 处理 |
|---|---|
| XSS | 模板默认 HTML 转义；富文本走白名单清洗（剔除 script/iframe/事件属性/危险协议） |
| SQL 注入 | 全部使用参数化查询 |
| 密码泄露 | scrypt 加盐哈希 + `timingSafeEqual`，不落明文 |
| 会话劫持 | HttpOnly + SameSite=Lax Cookie，令牌存库、8 小时过期、登出即失效 |
| 暴力破解 | 登录失败按 IP 限流（10 分钟 10 次） |
| 留言刷屏 | 按 IP 限流（10 分钟 5 次） |
| 上传攻击 | 扩展名白名单（jpg/png/webp/gif/svg）+ 随机文件名 + 4MB 上限 |
| 路径穿越 | 静态文件 `path.relative` 校验，拒绝 `../` |
| 后台暴露 | 全部路由强制登录，未登录跳登录页；`robots.txt` 屏蔽 |
| 点击劫持 | 可加 `X-Frame-Options`（如需嵌入，见 Nginx 配置） |

---

## 七、已知限制

1. **无邮件/短信通知**：留言只入库，需登录后台查看（符合"存后台人工看"的需求）。如需邮件通知，可在 `src/routes/site.js` 的留言保存后接入 SMTP。
2. **富文本为纯文本域**：后台编辑正文需手写基础 HTML，未集成富文本编辑器（如需要可接 TinyMCE/Quill）。
3. **荣誉资质/项目案例**：目前从 `src/data/about.js` 读取，未做成后台可编辑（约 1 小时工作量可补）。
4. **未做多语言**（按需求确认不需要）。
5. **Node 版本敏感**：`node:sqlite` 需 ≥ 22.13；老服务器请升级 Node 或改用 `better-sqlite3`。

---

## 八、自测结果

```
✔ 模板引擎单元测试        21/21
✔ 全站页面体检            19/19（无模板残留、无 undefined 泄漏）
✔ 后台端到端测试          54/54（鉴权/CRUD/上传/安全/登出）
✔ 视觉渲染检查            9/9（桌面 7 页 + 移动 2 页）
✔ SVG 素材生成            84 个文件
```

---

## 九、版权声明

- 本站**代码与视觉设计为独立原创实现**，信息架构参考了同类企业官网的常见形式。
- 所有图片（banner、配图、证书、图标、Logo）均由 `scripts/generate-assets.js` **程序化生成**，不包含任何第三方图片。
- 文案为通用模板，**上线前请替换为贵司真实信息**，避免与实际业务不符。
- `src/data/*.js` 与 `scripts/seed.js` 中的示例企业介绍，仅作结构演示，请自行替换。
