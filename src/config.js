'use strict';
/**
 * 站点配置
 * 所有可运营的内容都在后台「站点设置」里改，这里只放默认值与环境变量。
 */
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

module.exports = {
  ROOT,
  PORT: Number(process.env.PORT || 3000),
  HOST: process.env.HOST || '127.0.0.1',

  // 后台默认账号（首次启动写入数据库，登录后可改密码）
  ADMIN_USER: process.env.ADMIN_USER || 'admin',
  ADMIN_PASS: process.env.ADMIN_PASS || 'Admin@123456',

  SESSION_HOURS: 8,

  // 上传限制
  UPLOAD_MAX_BYTES: 4 * 1024 * 1024, // 4MB
  UPLOAD_EXTS: ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'],

  // 留言防刷：同一 IP 在窗口期内最多提交次数
  RATE_WINDOW_MS: 10 * 60 * 1000,
  RATE_MAX: 5,

  // 分页
  NEWS_PAGE_SIZE: 8,
  ADMIN_PAGE_SIZE: 15,

  /** 站点默认设置（数据库 settings 表为空时使用） */
  DEFAULT_SETTINGS: {
    site_name: '好邻里集团',
    site_short: '好邻里',
    site_en: 'HAO LIN LI GROUP',
    site_slogan: '美好生活  邻里相伴',
    site_desc: '一站式社区邻里生活服务中心',
    site_kicker: '中国智慧社区商业领跑者',
    site_sub_kicker: '认真做好民生事  勤奋扎根一座城',

    phone: '025-86800673',
    email: 'contact@example.com',
    address: '南京市栖霞区和悦街5号',

    invest_project_phone: '137 0000 0000',
    invest_shop_phone: '136 0000 0000',

    icp: '苏ICP备0000000000号-1',
    police_no: '',

    stat_provinces: '8',
    stat_cities: '23',
    stat_stores: '86',

    footer_note: '本站为公司官网演示站点，所有图文素材均为原创生成，可自由替换。',
    copyright: 'Copyright © 2025 好邻里集团  All Rights Reserved',
  },
};
