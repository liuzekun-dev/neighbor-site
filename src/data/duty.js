'use strict';
/**
 * 社会责任 · 静态内容
 */
module.exports = {
  meta: {
    headerImage: '/assets/svg/header-duty.svg',
    kicker: 'SOCIAL RESPONSIBILITY',
    title: '社会责任',
    subtitle: '创造良好经济效益，也创造积极社会影响',
    desc: '企业可持续发展的能力，不仅体现在经济效益，也体现在对员工、对社会的积极影响上。',
  },

  intro: {
    lead: '守法经营是底线，回馈社会是本分',
    paragraphs: [
      '一方面守法经营，满足社会与市场需求，保障老百姓的食品安全；另一方面积极履行社会责任，关爱弱势群体、捐资帮扶、参与乡村建设，切实关注民生问题，接受舆论与社会监督。',
      '我们将永葆对社会的感恩之心，用实际行动彰显企业担当，让"好邻里"真正成为社区里那个可以托付的名字。',
    ],
    illustration: '/assets/svg/diagram-bars.svg',
  },

  // 关爱帮扶
  care: {
    id: 'gabf',
    title: '关爱帮扶',
    subtitle: '把温暖送到真正需要的人手上',
    lead: '每逢节日与寒潮，门店员工都会走进社区，看望孤寡老人、慰问一线劳动者、为困难家庭送去米面粮油。',
    items: [
      { image: '/assets/svg/project-01.svg', title: '看望社区孤寡老人', year: '2019' },
      { image: '/assets/svg/project-02.svg', title: '爱心物资发放', year: '2021' },
      { image: '/assets/svg/project-03.svg', title: '为老人赠送米面粮油', year: '2022' },
      { image: '/assets/svg/project-04.svg', title: '春节暖冬慰问养老院', year: '2022' },
      { image: '/assets/svg/project-05.svg', title: '暖冬慰问敬老院', year: '2023' },
      { image: '/assets/svg/project-06.svg', title: '金秋重阳社区行', year: '2023' },
      { image: '/assets/svg/project-01.svg', title: '为环卫工人送物资', year: '2023' },
      { image: '/assets/svg/project-02.svg', title: '小学生爱国教育研学', year: '2024' },
    ],
  },

  // 创文创卫
  civ: {
    id: 'cwcw',
    title: '创文创卫',
    subtitle: '让菜场的"颜值"与"功能"一起提升',
    lead: '通过对传统农贸市场划行归市、干湿分区等科学布局，围绕突出问题开展综合整治与日常管理，实现"颜值"与"功能"双提升。',
    points: [
      '业态划行归市，动线更清晰、分区更合理。',
      '干湿分离、生熟分离，卫生标准可执行。',
      '统一招牌与导视，视觉形象规范一致。',
      '引入志愿服务岗，文明引导常态化。',
    ],
    gallery: [
      '/assets/svg/project-03.svg',
      '/assets/svg/project-04.svg',
      '/assets/svg/project-05.svg',
      '/assets/svg/project-06.svg',
      '/assets/svg/project-01.svg',
    ],
  },

  // 振兴乡村
  rural: {
    id: 'zxxc',
    title: '振兴乡村',
    subtitle: '让农产品直接走进城市社区',
    lead: '在各地建设田园农场基地项目，依托成熟的种养基地管理模式与全国市场庞大的农产品消化能力，无缝对接、包销各类农产品，实行生态科学化种植与规模精细化经营的融合。',
    points: [
      { no: '01', title: '建基地', text: '与地方合作建设现代农业田园综合体，形成稳定产能。' },
      { no: '02', title: '包销路', text: '依托全国门店网络，对基地农产品实施订单包销。' },
      { no: '03', title: '建通路', text: '搭建农产品直销渠道，打通种植—运输—零售一条龙服务。' },
      { no: '04', title: '共富裕', text: '带动农户就业增收，实现百姓共同富裕。' },
    ],
    gallery: [
      '/assets/svg/biz-smart-market.svg',
      '/assets/svg/project-02.svg',
      '/assets/svg/project-05.svg',
    ],
  },
};
