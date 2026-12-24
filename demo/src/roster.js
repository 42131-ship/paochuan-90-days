// v1.12 full ship manning roster (19 posts across 3 departments).
// Pure data + pure lookups (no DOM, no Math.random, no Date). The six named
// crew in game.js ROLES stay the P0 core watch; every other post on a real
// merchant ship is recorded here with duties, certificate, berth count and
// whether it is standard manning or only carried on some ship types.
// Event cards link back with `ev.who === rank.id`; named 3D crew link with
// `rank.roleId` -> ROLES key.

import { ROLES } from './game.js';
import { EVENTS } from './events.js';

export const DEPARTMENTS = Object.freeze([
  { id: 'deck', name: '甲板部', en: 'Deck Department', note: '航行驾驶 · 船体保养 · 货物积载与系固 · 救生消防' },
  { id: 'engine', name: '轮机部', en: 'Engine Department', note: '主机辅机 · 电力电气 · 管路泵阀 · 防污染' },
  { id: 'catering', name: '事务部', en: 'Catering Department', note: '伙食 · 生活服务 · 接待' },
]);

// level: 管理级 / 操作级 / 支持级 (STCW-style functional tiers used on CN ships)
// manning: 标准配员 | 常见配置 | 部分船型 | 自动化船
// optional: true when the post is only carried on some ship types.
export const ROSTER = Object.freeze([
  // ---------------- 甲板部 ----------------
  {
    id: 'captain', title: '船长', short: '船长', en: 'Master / Captain', dept: 'deck', level: '管理级',
    cert: '船长适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: null, roleId: 'captain',
    color: '#173b4b', quote: '先看舵机，再谈别的。',
    duties: ['对全船安全、船期与对外联络负最终责任', '离泊/靠泊等关键节点亲口下令并放行', '统筹甲板部、轮机部与事务部，是船上最高指挥'],
    authority: '全船最高指挥权；船长章与离泊鸣笛口令不得由他人代行。',
  },
  {
    id: 'chiefMate', title: '大副', short: '大副', en: 'Chief Officer / Chief Mate', dept: 'deck', level: '管理级',
    cert: '大副适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'captain', roleId: 'chiefMate',
    color: '#c76a2b', quote: '先看受力路线，再喊快。',
    duties: ['主持甲板部日常工作，编制甲板作业与保养计划', '主管货物配载、装卸监控与绑扎质量验收', '复核交接记录与甲板安全，是甲板部第一负责人'],
    authority: '派工甲板任务并验收；复核交接班记录；不代替船长下离泊口令。',
  },
  {
    id: 'secondMate', title: '二副', short: '二副', en: 'Second Officer', dept: 'deck', level: '操作级',
    cert: '二副适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefMate', roleId: null,
    color: '#2c6d8a', quote: '海图不更新，船就开进旧版本。',
    duties: ['海图、航海通告、航线设计与航海图书资料管理', '雷达、AIS、罗经、测深仪等导航设备维护校准', '航行与停泊值班，靠离泊协助并记录船位'],
    authority: '负责航行资料与导航仪器；值班时执行驾驶台口令，不擅自改航线。',
  },
  {
    id: 'thirdMate', title: '三副', short: '三副', en: 'Third Officer', dept: 'deck', level: '操作级',
    cert: '三副适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefMate', roleId: null,
    color: '#3a8f9c', quote: '救生衣够不够，点名比喊口号管用。',
    duties: ['救生、消防、堵漏设备的日常管理与维护', '编制应急部署表，组织消防、弃船、堵漏演习', '航行与停泊值班，靠离泊与检疫安检协助'],
    authority: '主管救生消防应急设备；有权叫停不合格的演习准备，验收向大副报告。',
  },
  {
    id: 'bosun', title: '水手长', short: '水手长', en: 'Bosun / Boatswain', dept: 'deck', level: '支持级',
    cert: '高级值班水手证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefMate', roleId: 'bosun',
    color: '#d99a2b', quote: '松了就楔，楔不住就喊我。',
    duties: ['带领值班水手与实习生完成甲板保养、除锈刷漆与绑扎', '现场安全看护、纠正动作，盯紧受力路线', '完工向大副报验，管好锚缆与甲板属具'],
    authority: '现场带班与动作纠正；不签复核章，不越过船长/大副下令离泊。',
  },
  {
    id: 'carpenter', title: '木工', short: '木工', en: 'Carpenter', dept: 'deck', level: '支持级',
    cert: '值班水手证 + 木工技能', berth: '1 人', manning: '部分船型', optional: true, supervisor: 'bosun', roleId: null,
    color: '#9a6a2f', quote: '木头先看，别等靠岸出洋相。',
    duties: ['木作与航次维修保养，修箱脚、护木与甲板木件', '起锚机操作与日常保养', '淡水舱、压载舱测量与维护'],
    authority: '木作与测量记录；动火/拆卸须报水手长、大副同意。',
    note: '集装箱船常由水手长兼任；散货船、杂货船多单配。',
  },
  {
    id: 'qm', title: '舵工', short: '舵工', en: 'Quartermaster (QM)', dept: 'deck', level: '支持级',
    cert: '值班水手证', berth: '1–2 人', manning: '常见配置', optional: false, supervisor: 'bosun', roleId: null,
    color: '#4c8f6f', quote: '手操舵两秒，别贪。',
    duties: ['进港、狭窄水道与恶劣天气手动操舵', '按驾驶台口令调整航向并复诵确认', '协助瞭望、带缆与甲板杂项'],
    authority: '按口令操舵；发现舵效异常立即报告，不擅自改舵令。',
    note: '不少船型由值班水手（一水）兼任舵工。',
  },
  {
    id: 'ab', title: '值班水手', short: '值班水手', en: 'Able Seafarer (AB)', dept: 'deck', level: '支持级',
    cert: '值班水手适任证', berth: '2–3 人（三班）', manning: '标准配员', optional: false, supervisor: 'bosun', roleId: 'ratedSeafarer',
    color: '#e26d4f', quote: '缸子续上，鹰眼打开。',
    duties: ['按值班表巡视甲板与舱面，发现异常立即报告', '填写本班交接记录，向接班人与大副交代未了事项', '绑扎、保养时搭手传递工具，协助实习生完成动作'],
    authority: '填写与交接本班记录；不单独盖复核章，不替代水手长带班或船长指挥。',
  },
  {
    id: 'cadetDeck', title: '实习水手', short: '实习水手', en: 'Deck Cadet', dept: 'deck', level: '支持级',
    cert: '实习记录簿（在海龄）', berth: '1–2 人', manning: '常见配置', optional: false, supervisor: 'bosun', roleId: 'intern',
    color: '#f28b3c', quote: '多干一遍，手感就记住了。',
    duties: ['跟随大副/水手长/值班水手轮岗学习，在带班或旁站下动手', '绑扎、除锈刷漆、清洁与物资搬运', '完成个人休息与状态调整，保证下一班能站住岗'],
    authority: '仅可在带班/旁站下协助操作；不独立操作关键设备，不持有船长章或部门复核章。',
  },
  {
    id: 'welder', title: '焊工', short: '焊工', en: 'Welder / Fitter', dept: 'deck', level: '支持级',
    cert: '焊工证 + 值班水手/机工证', berth: '1 人', manning: '部分船型', optional: true, supervisor: 'bosun', roleId: null,
    color: '#b55a3c', quote: '别找铁皮，有事找我。',
    duties: ['船体、护舷、舱盖与管路支架的电焊气割', '航次临时补焊与结构加固', '动火作业看火、防护与完工报验'],
    authority: '持证动火；每次动火须经大副/轮机长同意并落实看火人。',
    note: '部分船型配专职焊工（铜匠），部分由甲板部或轮机部持证人员兼任。',
  },

  // ---------------- 轮机部 ----------------
  {
    id: 'chiefEngineer', title: '轮机长（老轨）', short: '老轨', en: 'Chief Engineer', dept: 'engine', level: '管理级',
    cert: '轮机长适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'captain', roleId: 'chiefEngineer',
    color: '#3d8fa3', quote: '机舱 41℃，我没事，就是有点熟。',
    duties: ['对机舱动力、舵机液压与防污染设备负总责', '带教实习人员：先授权、再旁站、最后复核结果', '设备异常时决定是否启用应急操作，并向船长报告'],
    authority: '授权并旁站应急舵机/油水分离器操作；复核机舱操作结果；轮机部技术总负责。',
  },
  {
    id: 'secondEngineer', title: '大管', short: '大管', en: 'Second Engineer', dept: 'engine', level: '管理级',
    cert: '大管轮适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefEngineer', roleId: null,
    color: '#2f7f95', quote: '主机喘得匀，我就睡得着。',
    duties: ['主机、推进装置、舵机动力设备的运行与维护', '安排机舱日常值班、检修与备件计划', '机舱防火防爆、油污处理；轮机长不在时代理其职责'],
    authority: '主持主机与动力设备检修；轮机长授权下代行轮机部管理。',
  },
  {
    id: 'thirdEngineer', title: '二管', short: '二管', en: 'Third Engineer', dept: 'engine', level: '操作级',
    cert: '二管轮适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefEngineer', roleId: null,
    color: '#4e9cab', quote: '曲线稳，比我的恋爱曲线稳。',
    duties: ['辅机/发电机、锅炉、分油机与供油系统管理', '燃油加装、沉淀、过滤与损耗统计', '机舱值班，处置辅机与电气设备小故障'],
    authority: '主管辅机与燃油系统；加装燃油须轮机长批准并做好防污染。',
  },
  {
    id: 'fourthEngineer', title: '三管', short: '三管', en: 'Fourth Engineer', dept: 'engine', level: '操作级',
    cert: '三管轮适任证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefEngineer', roleId: null,
    color: '#5aa5a0', quote: '手先洗，再摸参数。',
    duties: ['副锅炉及附属系统、各类水泵、管系与甲板机械', '油水分离器、应急设备与机舱消防泵维护', '机舱清洁、备件整理，协助各轮机员检修'],
    authority: '主管泵系、管系与防污染设备；油水分离器操作须按规程并报轮机长。',
  },
  {
    id: 'eto', title: '电机员（ETO）', short: '电机员 ETO', en: 'Electro-Technical Officer', dept: 'engine', level: '操作级',
    cert: '电子电气员适任证', berth: '1 人', manning: '自动化船', optional: true, supervisor: 'chiefEngineer', roleId: null,
    color: '#7c6bb0', quote: '它怕我，屏幕自己好了。',
    duties: ['全船电气设备、配电系统与自动化报警系统维护', '发电机并电、岸电切换与绝缘检查', '配合导航/通信电子设备检修，处理突发失电'],
    authority: '主管全船电气与自动化设备；带电作业须持证并按规程挂牌上锁。',
    note: '自动化程度高的船单配 ETO；老旧船或由轮机员兼任。',
  },
  {
    id: 'oiler', title: '值班机工', short: '值班机工', en: 'Oiler / Motorman', dept: 'engine', level: '支持级',
    cert: '值班机工适任证', berth: '2–3 人（三班）', manning: '常见配置', optional: false, supervisor: 'secondEngineer', roleId: null,
    color: '#8a7a4d', quote: '量油尺拔出来像蘸了墨。',
    duties: ['机舱值班巡检：主机、辅机、油位、压力与温度', '填写机舱值班记录并及时报告异常', '协助设备保养、拆装、清洁与油污处理'],
    authority: '巡检与记录；发现异常立即报告值班轮机员，不擅自拆修关键设备。',
  },
  {
    id: 'cadetEngine', title: '实习机工', short: '实习机工', en: 'Engine Cadet', dept: 'engine', level: '支持级',
    cert: '实习记录簿（在海龄）', berth: '1–2 人', manning: '常见配置', optional: false, supervisor: 'chiefEngineer', roleId: null,
    color: '#c08a4a', quote: '师傅，这声音正常吗？',
    duties: ['跟随轮机员与值班机工轮岗学习', '机舱清洁、工具整理、备件搬运', '在旁站下协助巡检与检修'],
    authority: '仅可旁站协助；不独立操作主机、配电与防污染设备。',
  },

  // ---------------- 事务部 ----------------
  {
    id: 'cook', title: '大厨', short: '大厨', en: 'Cook / Chief Cook', dept: 'catering', level: '支持级',
    cert: '船员膳食服务证', berth: '1 人', manning: '标准配员', optional: false, supervisor: 'chiefMate', roleId: null,
    color: '#c98532', quote: '海上日出免费，葱花要加钱。',
    duties: ['全船一日三餐与夜宵，按值班人数留饭', '伙食采购计划、库存与厨房卫生管理', '照顾晕船餐、病号餐与节日加餐'],
    authority: '主管厨房与伙食；食材验收与菜单调整向大副报备。',
  },
  {
    id: 'steward', title: '大台（服务员）', short: '大台', en: 'Steward / Messman', dept: 'catering', level: '支持级',
    cert: '船员基本安全培训证', berth: '1 人', manning: '部分船型', optional: true, supervisor: 'cook', roleId: null,
    color: '#d6a24c', quote: '刚拖的，踩了我就当没看见。',
    duties: ['餐厅、厨房与生活区清洁', '餐具洗消、茶水与夜宵分发', '生活用品发放与来客接待'],
    authority: '生活区卫生与餐具管理；不参与驾驶与机舱值班。',
    note: '部分船型由大厨或水手兼大台；大型船、客船单配服务生。',
  },
]);

const RANK_BY_ID = Object.fromEntries(ROSTER.map((r) => [r.id, r]));
export const ROSTER_IDS = Object.freeze(ROSTER.map((r) => r.id));

export function rankById(id) {
  return RANK_BY_ID[id] || null;
}

export function rosterByDept(deptId) {
  return ROSTER.filter((r) => r.dept === deptId);
}

export function crewNameForRank(rankId) {
  const r = RANK_BY_ID[rankId];
  if (!r || !r.roleId || !ROLES[r.roleId]) return '';
  return ROLES[r.roleId].name;
}

// Event cards tied to this post (`ev.who === rank.id`).
export function cardsForRank(rankId) {
  return EVENTS.filter((e) => e.who === rankId);
}

export function rosterStats() {
  const stats = { total: ROSTER.length, byDept: {}, optional: 0, named: 0, cards: 0 };
  for (const d of DEPARTMENTS) stats.byDept[d.id] = ROSTER.filter((r) => r.dept === d.id).length;
  for (const r of ROSTER) {
    if (r.optional) stats.optional += 1;
    if (r.roleId) stats.named += 1;
  }
  stats.cards = EVENTS.filter((e) => e.who && RANK_BY_ID[e.who]).length;
  return stats;
}
