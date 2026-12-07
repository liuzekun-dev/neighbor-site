'use strict';
/**
 * 关于我们 · 静态内容
 * 说明：以下为公司介绍性文案模板，可整体替换为企业真实文案。
 */

module.exports = {
  meta: {
    title: 'about',
    headerImage: '/assets/svg/header-about.svg',
    kicker: 'ABOUT US',
    title: '关于我们',
    subtitle: '认真做好民生事  勤奋扎根一座城',
    desc: '深耕社区商业十余年，以"智慧农贸 + 邻里中心 + 团膳餐饮 + 特色街区"四大板块，构建一站式社区邻里生活服务生态。',
  },

  // 公司简介
  intro: {
    image: '/assets/svg/biz-neighbor-center.svg',
    year: '2013',
    lead: '一家致力于社区生活配套服务的商业运营集团',
    paragraphs: [
      '公司以"整合资源、创新发展、助农增收"为经营理念，坚持"立足本地、辐射长三角、面向全国"的发展战略，专注民生、深耕社区生活配套服务，持续完善管理架构、推进多业态协同发展。',
      '围绕社区居民"一日三餐"与"衣食住行"，公司着力发展三大核心业态：智慧菜场、智慧生活超市、社区美食广场，并引入主力品牌与网红餐饮，联动线上线下，依托自有种植养殖基地，实现从田间地头到百姓餐桌的全链条闭环，以数据赋能现代农业。',
      '旗下团膳品牌专注为产业园区、厂区、校区、医院等企事业单位提供中央厨房与膳食服务，以安全、健康、营养、美味、快捷为标准，构建从食材溯源到终端供餐的食品安全可控体系。',
      '未来，公司将继续深耕"民生菜篮子工程"与"社会化团膳服务"，助力乡村振兴，积极服务三农事业，为百姓的美好健康生活持续努力。',
    ],
  },

  // 关键数字
  stats: [
    { value: 30, suffix: '亿', label: '年销售总额' },
    { value: 10000, suffix: '+', label: '商超与商户资源', format: 'wan' },
    { value: 20000, suffix: '+', label: '提供就业岗位', format: 'wan' },
    { value: 1000000, suffix: '+', label: '每天服务人次', format: 'wan' },
  ],

  // 企业文化
  culture: [
    {
      icon: 'mission',
      title: '使命',
      text: '帮助农民增收，帮助商户赚钱，让百姓买得放心。',
    },
    {
      icon: 'vision',
      title: '愿景',
      text: '让百姓生活更幸福、更美好，成为最值得信赖的社区生活服务商。',
    },
    {
      icon: 'value',
      title: '价值观',
      text: '认真做好民生事，勤奋扎根一座城。',
    },
    {
      icon: 'philosophy',
      title: '经营理念',
      text: '为顾客提供绿色食品，为员工搭建创业平台，为社会创造民生价值。',
    },
  ],

  // 发展历程
  history: [
    { year: '2002', tag: '启程创业', text: '创立调味品品牌，开启腌制调味品产业化道路。' },
    { year: '2006', tag: '业态探索', text: '创办首家餐饮门店，开始涉足餐饮服务行业。' },
    { year: '2008', tag: '快速发展', text: '成立餐饮公司，为大型企事业单位提供中央厨房与团膳服务。' },
    { year: '2013', tag: '里程碑', text: '正式创立邻里中心品牌，开出首家以"邻里中心"为核心概念的城市社区商业综合体。' },
    { year: '2014', tag: '创新发展', text: '进入农贸流通与零售领域，在城市居民区系统布局农贸市场。' },
    { year: '2016', tag: '规模发展', text: '规模化农产品种养基地落成，直供旗下团膳中央厨房与智慧菜场。' },
    { year: '2017', tag: '稳健发展', text: '以中央空调、智能秤、农残检测为标志的 2.0 版智慧菜市场面世。' },
    { year: '2018', tag: '品牌丰收', text: '荣获全国性餐饮品牌奖项，门店规模突破 30 家；智慧菜场升级 3.0，建成全链条溯源与物流控制体系。' },
    { year: '2019', tag: '全面发展', text: '启动全国发展战略，业务拓展至多个省市。' },
    { year: '2021', tag: '持续发展', text: '荣获全国生鲜农产品零售行业示范市场称号；多地旗舰项目开业，智慧菜场升级至 4.0。' },
    { year: '2022', tag: '飞跃发展', text: '筹建经营大数据中心，实现区域市场数据一体化；建成现代农业田园综合体。' },
    { year: '2024', tag: '标准引领', text: '全面升级智慧农贸市场标准体系，成为行业标准的引领者。' },
    { year: '未来', tag: '继续前行', text: '朝着"全国领先的社区生活服务集团"目标奔跑在路上。' },
  ],

  // 荣誉资质（占位证书图，后台可替换为真实扫描件）
  honors: Array.from({ length: 12 }, (_, i) => ({
    image: `/assets/svg/cert-${String(i + 1).padStart(2, '0')}.svg`,
    title: '荣誉资质',
    year: 2019 + Math.floor(i / 3),
  })),

  // 媒体报道
  media: [
    { image: '/assets/svg/news-default-1.svg', title: '社区"一刻钟便民生活圈" 让幸福"近在咫尺"', source: '发展进行时', date: '2023.08.29' },
    { image: '/assets/svg/news-default-2.svg', title: '便民服务圈再扩容 "小修小补"门前搞定', source: '城市频道 · 零距离', date: '2023.03.06' },
    { image: '/assets/svg/news-default-3.svg', title: '农贸市场升级改造 老菜场变身智慧集市', source: '新闻综合', date: '2021.12.17' },
    { image: '/assets/svg/news-default-4.svg', title: '聚焦民生实事，打造百姓身边的"幸福圈"', source: '新闻联播', date: '2022.12.20' },
    { image: '/assets/svg/news-default-5.svg', title: '智慧农贸赋能城市治理，让菜篮子更安心', source: '城市观察', date: '2023.06.21' },
    { image: '/assets/svg/news-default-1.svg', title: '从田间到餐桌：一条完整的农产品供应链', source: '经济纵横', date: '2022.11.03' },
  ],

  // 战略蓝图
  blueprint: {
    image: '/assets/svg/diagram-circle.svg',
    lead: '以社区为圆心，以步行 15 分钟为半径',
    paragraphs: [
      '公司以"立足本地、辐射长三角、面向全国"为发展路径，构建"一个中心 + 四大板块 + 全链支撑"的社区商业生态：以社区邻里生活服务中心为核心场景，以智慧农贸、邻里中心、团膳餐饮、特色街区为四大业务板块，以种养基地、生鲜物流、中央厨房、数据中台为全链支撑。',
      '通过标准化运营手册、数字化管理系统与统一品牌形象，实现跨区域快速复制；以"一店一策"的本地化运营，让每一个邻里中心都成为社区的"生活七点半"。',
    ],
    pillars: [
      { title: '区域布局', text: '以长三角为核心，稳步向全国重点城市群拓展。' },
      { title: '标准复制', text: '六化建设标准 + 数字化运营体系，保证门店品质一致。' },
      { title: '全链保障', text: '种养基地、冷链物流、中央厨房构成稳定供应底座。' },
      { title: '数据驱动', text: '经营大数据中心统一管理交易、客流与商品结构。' },
    ],
  },

  // 团队建设
  team: {
    lead: '一群人，一件事，一座城',
    paragraphs: [
      '我们相信，社区商业的核心是"人"。公司建立了从储备店长到区域经理的完整人才培养路径，通过内训体系、轮岗实践与专项考核，让一线员工拥有清晰的成长通道。',
      '同时，公司持续开展团建活动、技能竞赛与员工关怀计划，营造"简单、务实、有温度"的组织氛围。',
    ],
    photos: [
      { image: '/assets/svg/project-01.svg', title: '年度员工大会' },
      { image: '/assets/svg/project-02.svg', title: '门店技能竞赛' },
      { image: '/assets/svg/project-03.svg', title: '团队户外拓展' },
      { image: '/assets/svg/project-04.svg', title: '新员工训练营' },
      { image: '/assets/svg/project-05.svg', title: '志愿者服务' },
      { image: '/assets/svg/project-06.svg', title: '年度表彰盛典' },
    ],
  },

  // 全国部分项目案例（首页与关于页共用）
  projects: [
    { image: '/assets/svg/project-01.svg', title: '某某区好邻里生活中心', city: '南京' },
    { image: '/assets/svg/project-02.svg', title: '某某街道邻里中心', city: '南京' },
    { image: '/assets/svg/project-03.svg', title: '某某新区智慧农贸市场', city: '合肥' },
    { image: '/assets/svg/project-04.svg', title: '某某路好邻里生活广场', city: '阜阳' },
    { image: '/assets/svg/project-05.svg', title: '某某社区民生综合体', city: '马鞍山' },
    { image: '/assets/svg/project-06.svg', title: '某某时光里特色街区', city: '南京' },
  ],
};
