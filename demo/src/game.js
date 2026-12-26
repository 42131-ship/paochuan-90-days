// Pure P0 vertical-slice rules. No DOM / WebGL dependencies so it can be
// exercised with plain Node.
//
// Design correction (2026-12-22 evening): incidents are NOT A/B dilemmas.
// A beat raises an on-site alert; the player must physically complete the
// matching action in src/actions.js. Only then does resolveTask() write stats,
// assessment and the work log. There is no option button that bypasses work.

import {
  LOADOUT_BUDGET, normalizeLoadout, loadoutItem, pickEvent, getSeaState,
  deriveEnding, deriveAchievements, applyMemeAchievements, eventHighlight,
} from './events.js';

export const PRACTICE_TASKS = Object.freeze(['lash_cargo', 'emergency_steer', 'meal_pour', 'port_horn']);

export const INITIAL_STATS = Object.freeze({ fatigue: 42, seasick: 38, sanity: 72 });

// v1.18 「数值同步」单一事实源：面板文案、HUD 警告与提前下船阈值都读这里，
// game.test 会交叉校验三者一致。affects/notAffects 描述的是当前代码的真实行为，
// 不含猜测；修订规则时必须同时改这里与引用它的判定函数。
export const STAT_RULES = Object.freeze({
  fatigue: Object.freeze({
    key: 'fatigue', label: '疲劳', icon: '⚡', start: INITIAL_STATS.fatigue, dir: 'above',
    warn: Object.freeze([[60, '眼皮打架'], [80, '快站不住了']]),
    critical: Object.freeze({ op: '>=', value: 85, label: '提前下船（软重来）' }),
    affects: Object.freeze([
      'HUD 警告标签：≥60「眼皮打架」、≥80「快站不住了」',
      '任务结算后若 ≥85：触发「提前下船（软重来）」，本趟航次提前结束',
      '事件卡筛选：≥55/≥60/≥65 会触发「眼皮打架」「眼皮投降」「手抖成筛子」等疲劳向卡片',
      '计入结算「疲劳峰值」，影响结算页的状态回顾',
    ]),
    notAffects: Object.freeze([
      '不影响 8 项操作的手势判定，也不影响「到位 / 勉强」质量评级',
      '不影响考核分 assessment，也不影响工资（基础 ¥7,280 + 每分 ¥180）',
      '不影响节目效果 meme、物资预算 ¥150 与负重 3.50 kg',
      '不会直接扣除隐藏船体/温度，也不是即时死亡',
    ]),
    relief: '消耗品：姜茶 -10、能量棒 -14、加餐泡面 -6、暖水袋 -4（每次）；被动：防滑鞋（绑扎/刷漆结算额外 -3）、防滑手套（绑扎/刷漆/分离器结算额外 -2）',
  }),
  seasick: Object.freeze({
    key: 'seasick', label: '晕船', icon: '🌊', start: INITIAL_STATS.seasick, dir: 'above',
    warn: Object.freeze([[55, '胃里翻江倒海'], [80, '晕船到顶了']]),
    critical: Object.freeze({ op: '>=', value: 90, label: '提前下船（软重来）' }),
    affects: Object.freeze([
      'HUD 警告标签：≥55「胃里翻江倒海」、≥80「晕船到顶了」',
      '任务结算后若 ≥90：触发「提前下船（软重来）」，本趟航次提前结束',
      '事件卡筛选：≥55 会触发「胃里开会」「手操舵」等晕船向卡片',
      '计入结算「晕船峰值」，影响结算页的状态回顾',
    ]),
    notAffects: Object.freeze([
      '不影响 8 项操作的手势判定与「到位 / 勉强」质量评级',
      '不影响考核分 assessment、工资与节目效果 meme',
      '不影响物资预算 ¥150 与负重 3.50 kg',
      '不会直接扣除隐藏船体/温度，也不是即时死亡',
    ]),
    relief: '消耗品：晕船贴 -14（2 次）、姜茶 -5（2 次）、暖水袋 -6；被动：防水雨衣（绑扎/刷漆结算额外 -2）、腕式晕船环（每次动作结算额外 -1）',
  }),
  sanity: Object.freeze({
    key: 'sanity', label: '心理', icon: '💛', start: INITIAL_STATS.sanity, dir: 'below',
    warn: Object.freeze([[40, '心里发空'], [20, '快破防了']]),
    critical: Object.freeze({ op: '<=', value: 8, label: '提前下船（软重来）' }),
    affects: Object.freeze([
      'HUD 警告标签：≤40「心里发空」、≤20「快破防了」',
      '任务结算后若 ≤8：触发「提前下船（软重来）」，本趟航次提前结束',
      '事件卡筛选：≤40/≤45 会触发「破防前兆」「三管袖口」等心理向卡片',
      '计入结算「心理最低值」，并影响成就「没破防」（结算最低值 ≥35）',
      '降噪耳塞：带有负面心理扣减的结算不会让心理低于 55',
    ]),
    notAffects: Object.freeze([
      '不影响 8 项操作的手势判定与「到位 / 勉强」质量评级',
      '不影响考核分 assessment、工资与节目效果 meme',
      '不影响物资预算 ¥150 与负重 3.50 kg',
      '不会直接扣除隐藏船体/温度，也不是即时死亡',
    ]),
    relief: '消耗品：家人语音条 +16、姜茶 +2（2 次）、加餐泡面 +3；被动：降噪耳塞（负面扣减后不低于 55）',
  }),
});

// v1.18 纯函数：按 STAT_RULES 计算 HUD 警告（每项状态只取最严重的一档）。
export function statWarnings(stats) {
  const out = [];
  for (const rule of Object.values(STAT_RULES)) {
    const v = Number(stats?.[rule.key]) || 0;
    for (let i = rule.warn.length - 1; i >= 0; i--) {
      const [threshold, label] = rule.warn[i];
      const hit = rule.dir === 'below' ? v <= threshold : v >= threshold;
      if (hit) { out.push({ code: rule.key, level: i + 1, label, threshold }); break; }
    }
  }
  return out;
}

// v1.18 纯函数：结算后的提前下船原因（临界阈值）。
export function statCriticalReason(stats) {
  for (const rule of Object.values(STAT_RULES)) {
    const v = Number(stats?.[rule.key]) || 0;
    const c = rule.critical;
    const hit = c.op === '>=' ? v >= c.value : v <= c.value;
    if (hit) return rule.key;
  }
  return null;
}
export const VOYAGE_META = Object.freeze({
  seed: 'WX-0412',
  shipName: '躺平号',
  day: 23,
  totalDays: 90,
  daysRemaining: 67,
  lostContactDays: 4,
  baseSalary: 6200,
});

// v0.7 role/duty registry. Research: Space Station 14 job prototypes
// (description + supervisors + access), TG job datums and Goon job datums
// (role ID card / supervisor requirement). Every named person has explicit
// duties and authority; tasks carry a dispatcher→executor→on-site→verifier
// chain so responsibility is visible, not just a post-hoc broadcast.
export const ROLES = Object.freeze({
  intern: {
    id: 'intern', name: '你', title: '实习水手', short: '实习水手', department: '甲板部 · 跟班轮岗', supervisor: 'chiefMate',
    color: '#f28b3c', badge: '卡带',
    duties: ['跟随大副/老周/老轨轮岗学习，在带班或旁站下动手协助', '动手前听交底，动作完成后请带班/验收人确认', '完成个人休息与状态调整，保证下一班能站住岗'],
    authority: '仅可在带班/旁站下协助操作；不独立操作关键设备，不持有船长章或部门复核章，不单独签发交接记录。',
  },
  chiefEngineer: {
    id: 'chiefEngineer', name: '老轨', title: '轮机长', short: '老轨', department: '轮机部', supervisor: 'captain',
    color: '#3d8fa3', badge: '轮机长',
    duties: ['对机舱动力、舵机液压与防污染设备负总责', '带教实习水手：先授权、再旁站、最后复核结果', '设备异常时决定是否启用应急操作，并向船长报告'],
    authority: '授权并旁站应急舵机/油水分离器操作；复核机舱操作结果；离泊时在驾驶台见证。',
  },
  chiefMate: {
    id: 'chiefMate', name: '大副', title: '大副 · 甲板部负责人', short: '大副', department: '甲板部', supervisor: 'captain',
    color: '#c76a2b', badge: '甲板部',
    duties: ['编制甲板作业计划，向水手长交底并分配任务', '对货箱绑扎、甲板保养等作业质量负责并验收', '复核交接记录，确认上一班事项清楚后才能放行'],
    authority: '派工甲板任务（绑扎、除锈刷漆）并验收；复核交接班记录；不代替船长下离泊口令。',
  },
  bosun: {
    id: 'bosun', name: '老周', title: '水手长', short: '水手长', department: '甲板部', supervisor: 'chiefMate',
    color: '#d99a2b', badge: '水手长',
    duties: ['带领值班水手和实习生到甲板现场干活', '绑扎时盯受力路线与松紧，保养时交底除锈刷漆顺序', '现场安全看护、纠正动作，完工向大副报验'],
    authority: '现场带班与动作纠正；不签复核章，不越过船长/大副下令离泊。',
  },
  ratedSeafarer: {
    id: 'ratedSeafarer', name: '阿岚', title: '值班水手', short: '值班水手', department: '甲板部', supervisor: 'bosun',
    color: '#e26d4f', badge: '值班水手',
    duties: ['按值班表巡视甲板与舱面，发现异常立即报告', '填写本班交接记录，向接班人和大副交代未了事项', '绑扎/保养时搭手传递工具，协助实习生完成动作'],
    authority: '填写与交接本班记录；不单独盖复核章，不替代水手长带班或船长指挥。',
  },
  captain: {
    id: 'captain', name: '船长', title: '船长 · 全船总指挥', short: '船长', department: '全船 · 驾驶台', supervisor: null,
    color: '#173b4b', badge: '全船',
    duties: ['对全船安全、船期与对外联络负最终责任', '离泊/靠泊等关键节点下达口令并放行', '统筹大副、轮机长等各岗位，最终考核带教成果'],
    authority: '全船最高指挥权；离泊鸣笛等关键操作必须由船长下令/验收，船长章不由实习水手代盖。',
  },
});

// v1.0 crew work/rest schedule: who is on watch, working, or resting in each
// of the 8 beats, and the real location they should be found in.
// `place` drives Stage presence (bridge/corridor); `station:'cargo'` drives
// the on-deck 3D crew inside the lashing workstation. Other places (engine,
// deck, rest quarters, ship exterior) are not walkable P0 scenes yet, but are
// still recorded so the duty board tells the truth about where everyone is.
// status: onWatch = 当班值守, working = 现场作业, resting = 休班/休息.
export const CREW_SCHEDULE = Object.freeze({
  shift1: {
    chiefEngineer: { status: 'onWatch', place: 'engine', station: null, location: '机舱 · 主机集控位', brief: '机舱值班', task: '监控主机/舵机液压，保持与驾驶台联络' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 甲板作业指挥位', brief: '驾驶台当班', task: '指挥甲板货箱绑扎，向船长回报' },
    bosun: { status: 'working', place: 'deck', station: 'cargo', location: '甲板货舱 · 2号箱绑扎点', brief: '甲板 · 带班绑扎', task: '带班绑扎，安全交底与受力路线' },
    ratedSeafarer: { status: 'working', place: 'deck', station: 'cargo', location: '甲板货舱 · 2号箱绑扎点', brief: '甲板 · 搭手作业', task: '随水手长递带/看紧绑带，搭手固定货箱' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 全船指挥位', brief: '驾驶台指挥', task: '全船指挥，监控风暴与甲板绑扎进度' },
  },
  storm: {
    chiefEngineer: { status: 'onWatch', place: 'bridge', station: 'steering', location: '驾驶台 · 应急舵机旁站位', brief: '驾驶台 · 应急旁站', task: '授权并旁站应急舵机操作，复核油压' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 甲板警戒位', brief: '驾驶台当班', task: '甲板警戒，确认货箱与人员安全' },
    bosun: { status: 'working', place: 'deck', station: null, location: '甲板货舱 · 巡查加固点', brief: '甲板 · 巡查加固', task: '风暴中巡查货箱，必要时加固' },
    ratedSeafarer: { status: 'working', place: 'deck', station: null, location: '甲板货舱 · 警戒点', brief: '甲板 · 警戒', task: '随水手长警戒，传达驾驶台指令' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 应急指挥位', brief: '驾驶台指挥', task: '强制协作：保持航向，协调轮机/甲板' },
  },
  handover: {
    chiefEngineer: { status: 'resting', place: 'rest', station: null, location: '生活区 · 轮机部交班后休息', brief: '交班后休息', task: '交班后休息待命，不扰驾驶台交接' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: 'handover', location: '驾驶台 · 交接复核位', brief: '驾驶台 · 复核交接', task: '复核阿岚填写交接记录，向实习生派值班交接章' },
    bosun: { status: 'resting', place: 'rest', station: null, location: '生活区 · 甲板部交班后休息', brief: '交班后休息', task: '交班后休息，等待甲板作业通知' },
    ratedSeafarer: { status: 'working', place: 'bridge', station: 'handover', location: '驾驶台 · 交接填写位', brief: '驾驶台 · 交接填写', task: '填写本班交接记录，向接班人交代未尽事项' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 交接监督位', brief: '驾驶台指挥', task: '监督交接班，听大副汇报' },
  },
  meal: {
    chiefEngineer: { status: 'onWatch', place: 'engine', station: null, location: '机舱 · 值守位', brief: '机舱值守', task: '机舱值守，监控主机工况' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 甲板部值守位', brief: '驾驶台值守', task: '值守并整理下午甲板作业计划' },
    bosun: { status: 'resting', place: 'rest', station: null, location: '生活区 · 船员休息舱', brief: '个人休息', task: '个人用餐/休息，非岗位作业' },
    ratedSeafarer: { status: 'resting', place: 'rest', station: null, location: '生活区 · 船员休息舱', brief: '下班休息', task: '下班休息/个人用餐，非岗位作业' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 值守位', brief: '驾驶台值守', task: '值守，保持航行监控' },
  },
  shift3: {
    chiefEngineer: { status: 'onWatch', place: 'bridge', station: 'separator', location: '驾驶台 · 轮机监控位', brief: '驾驶台 · 轮机监控', task: '监控油水分离器告警，授权旁站排污操作' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 甲板值班位', brief: '驾驶台当班', task: '甲板值班，保持与机舱联络' },
    bosun: { status: 'resting', place: 'rest', station: null, location: '生活区 · 船员休息舱', brief: '休班休息', task: '休班休息（非当班）' },
    ratedSeafarer: { status: 'onWatch', place: 'deck', station: null, location: '甲板 · 夜班巡视线', brief: '甲板夜班巡视', task: '甲板夜班巡视，检查货箱与舷边' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 全船指挥位', brief: '驾驶台指挥', task: '全船指挥，听取机舱告警汇报' },
  },
  night4: {
    chiefEngineer: { status: 'onWatch', place: 'engine', station: null, location: '机舱 · 夜班集控位', brief: '机舱夜班值守', task: '夜班机舱值守' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 夜航值班位', brief: '驾驶台当班', task: '夜航值班，监督甲板巡视' },
    bosun: { status: 'resting', place: 'rest', station: null, location: '生活区 · 船员休息舱', brief: '休班休息', task: '休班休息；不安排夜班巡视' },
    ratedSeafarer: { status: 'onWatch', place: 'corridor', station: 'wash', location: '走廊 · 夜班巡视线', brief: '盥洗区旁站巡视', task: '夜班巡视，在盥洗区旁提醒当班实习生保持清醒' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 夜航指挥位', brief: '驾驶台指挥', task: '夜航值守，保持航向' },
  },
  dawn: {
    chiefEngineer: { status: 'onWatch', place: 'engine', station: null, location: '机舱 · 夜班交接位', brief: '机舱值守', task: '机舱值守，准备交接' },
    chiefMate: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 保养验收位', brief: '驾驶台当班', task: '安排风暴余波甲板保养并准备验收' },
    bosun: { status: 'working', place: 'corridor', station: 'maintenance', location: '走廊 → 甲板保养点', brief: '走廊 → 甲板保养', task: '带班前往护栏保养点，携带钢丝刷/漆刷' },
    ratedSeafarer: { status: 'working', place: 'corridor', station: null, location: '走廊 → 甲板保养点', brief: '走廊 → 随班搭手', task: '随水手长前往保养点，协助工具/除锈刷漆' },
    captain: { status: 'onWatch', place: 'bridge', station: null, location: '驾驶台 · 全船指挥位', brief: '驾驶台指挥', task: '全船指挥，准备港口窗口' },
  },
  port: {
    chiefEngineer: { status: 'onWatch', place: 'engine', station: 'horn', location: '驾驶台侧翼 · 离泊见证位', brief: '驾驶台侧翼见证鸣笛', task: '机旁值守，到驾驶台侧翼见证鸣笛' },
    chiefMate: { status: 'onWatch', place: 'deck', station: null, location: '船首 · 离泊指挥位', brief: '船首系解缆指挥', task: '船首系解缆指挥，向船长回报距离' },
    bosun: { status: 'working', place: 'deck', station: null, location: '甲板 · 解缆作业点', brief: '甲板解缆带班', task: '带队解缆/收缆' },
    ratedSeafarer: { status: 'working', place: 'deck', station: null, location: '甲板 · 解缆作业点', brief: '甲板解缆搭手', task: '协助解缆，听船长/大副口令' },
    captain: { status: 'onWatch', place: 'bridge', station: 'horn', location: '驾驶台侧翼 · 离泊指挥位', brief: '离泊总指挥', task: '离泊总指挥，到侧翼亲口下令并验收鸣笛' },
  },
});

export const BEATS = [
  {
    id: 'shift1', badge: '04:00–08:00 班', title: '风暴夜值班', duration: 14, alertAt: 0.5,
    scene: 'bridge', task: 'lash_cargo',
    intro: '老轨：雾大，盯紧仪表。先跟我值一班。',
  },
  {
    id: 'storm', badge: '风暴窗口 · 06:10', title: '全船强制协作', duration: 12, alertAt: 0.5,
    scene: 'bridge', task: 'emergency_steer',
    intro: '老轨：风暴窗口到了，舵机失压就按应急程序来！',
  },
  {
    id: 'handover', badge: '08:00 交接班', title: '航海日志', duration: 11, alertAt: 0.45,
    scene: 'bridge', task: 'handover_stamp',
    intro: '阿岚把交接记录填好，大副复核后递到你面前。',
  },
  {
    id: 'meal', badge: '用餐窗口 · 09:00', title: '十分钟喘息', duration: 11, alertAt: 0.4,
    scene: 'cabin', task: 'meal_pour',
    intro: '广播：风小了一点。回宿舍泡碗热的，喘口气。',
  },
  {
    id: 'shift3', badge: '20:00–24:00 班', title: '设备告警', duration: 12, alertAt: 0.5,
    scene: 'bridge', task: 'separator_valve',
    intro: '老轨：油水分离器 15ppm 报警，已持续 2 班次。',
  },
  {
    id: 'night4', badge: '00:00–04:00 夜班', title: '眼皮打架', duration: 11, alertAt: 0.4,
    scene: 'corridor', task: 'wash_face',
    intro: '广播：最后一班，值班的人别让眼皮先下班。',
  },
  {
    id: 'dawn', badge: '04:00 风暴余波', title: '第 23 天 · 保养', duration: 12, alertAt: 0.45,
    scene: 'corridor', task: 'rust_paint',
    intro: '老周：风暴过后护栏底板锈了一片，大副安排了保养，趁天亮收拾它。',
  },
  {
    id: 'port', badge: '港口窗口 · 04:30', title: '离泊倒计时', duration: 12, alertAt: 0.4,
    scene: 'ship', task: 'port_horn',
    intro: '船长：引航员已就位，拖轮在左舷待命，各就各位。',
  },
];

// Every task is an actual manual action. quality = 'good' when the gesture is
// completed cleanly; 'rough' still requires full completion but is graded down.
export const TASKS = {
  lash_cargo: {
    id: 'lash_cargo', action: 'lashing', variant: 'cargo', renderer: '3d',
    workType: 'role', department: '甲板部 · 货箱绑扎', dispatcher: 'chiefMate', executor: 'intern', onSite: 'bosun', verifier: 'chiefMate',
    authority: '大副派工 → 老周带班 → 你协助绑扎 → 大副验收；实习生不单独签认。',
    tag: 'L1 风暴抢修', title: '甲板货箱松动', need: '去甲板绑扎加固', alertLine: '老周：横摇 12°，2 号箱开始跳了！卡带，跟我上甲板把它绑住！',
    coach: '老周带班交底：把带扣从缠带轴拖过三个受力导环，再按住棘轮左右拉紧到 100%。你在旁协助，完工由大副验收。',
    steps: ['按住带扣，把绑带依次拖过 3 个导环', '按住棘轮手柄左右往复拉紧，直到张力满格'],
    hint: '货箱还在晃——张力越高，它越稳。',
    actionLabel: '绑扎加固 · 甲板货箱',
    good: {
      effects: { fatigue: 9, seasick: 4, sanity: 1, assessment: 1, hidden: { hull: 8 } },
      broadcast: '大副（验收）：绑带吃上劲了！货箱稳了，老周带得不错，卡带也干得漂亮。',
    },
    rough: {
      effects: { fatigue: 12, seasick: 6, sanity: -2, assessment: 0, hidden: { hull: 3 } },
      broadcast: '大副（验收）：绑是绑上了，松紧不太匀。老周，回头再带他练练手。',
    },
  },
  emergency_steer: {
    id: 'emergency_steer', action: 'wheel', variant: 'steering', renderer: '3d',
    workType: 'role', department: '轮机部 · 驾驶台协作', dispatcher: 'chiefEngineer', executor: 'intern', onSite: 'chiefEngineer', verifier: 'chiefEngineer',
    authority: '老轨授权并全程旁站；你只按口令协助转动应急手轮，异常立即报告。',
    tag: 'L2 全船告警', title: '应急舵机失压', need: '在老轨旁站下转动手轮，建立应急油压', alertLine: '老轨：舵机压力掉了！卡带，过来按住手轮，听我口令顺时针转！',
    coach: '老轨授权并旁站：按住 3D 橙色手轮外圈，沿圆周顺时针转满 2 圈，把油压打回来；别毛躁，我盯着表。',
    steps: ['按住手轮外圈', '顺时针转满 2 圈，把压力打到绿色区'],
    hint: '顺着轮缘画圈；来回倒转只会白费力气。',
    actionLabel: '应急舵机 · 手轮建压',
    good: {
      effects: { fatigue: 5, seasick: 3, sanity: 2, assessment: 1, hidden: { hull: 3 } },
      broadcast: '老轨：应急油压回来了，舵稳住了！',
    },
    rough: {
      effects: { fatigue: 7, seasick: 4, sanity: 0, assessment: 0, hidden: { hull: 1 } },
      broadcast: '老轨：油压是上来了，就是手轮转得有点毛躁。',
    },
  },
  handover_stamp: {
    id: 'handover_stamp', action: 'stamp', variant: 'log', renderer: '3d',
    workType: 'role', department: '甲板部 · 交接班', dispatcher: 'chiefMate', executor: 'intern', onSite: 'ratedSeafarer', verifier: 'chiefMate',
    authority: '阿岚填写并交班 → 大副复核 → 你只负责协助盖值班交接章；船长章不代盖，交接责任归值班驾驶员/大副。',
    tag: 'L1 交接班', title: '航海日志待盖交接章', need: '核对交接记录，在交接签名线上盖交接章', alertLine: '阿岚：本班交接记录填好了，大副复核过了。卡带，你来把值班交接章盖正。',
    coach: '大副复核过了：拿起值班交接章（不是船长章），对准交接签名线中央，松手盖下。',
    steps: ['按住铜章拿起', '拖到签名线中央，松手盖正'],
    hint: '章要盖在签名线上，别盖歪，也别连盖几次。',
    actionLabel: '值班交接 · 核对并盖交接章',
    good: {
      effects: { fatigue: 2, seasick: 0, sanity: 2, assessment: 1, hidden: { rating: 1 } },
      broadcast: '大副：章盖得端正，交接事项清楚。阿岚记录完整，下一班好接。',
    },
    rough: {
      effects: { fatigue: 3, seasick: 0, sanity: 0, assessment: 0, hidden: { rating: 0 } },
      broadcast: '大副：章歪了点，交接事项清楚就行；阿岚的记录没问题。',
    },
  },
  meal_pour: {
    id: 'meal_pour', action: 'hold', variant: 'pour', renderer: '3d',
    workType: 'personal', department: '生活区 · 个人休息（非岗位）', dispatcher: null, executor: 'intern', onSite: null, verifier: null,
    authority: '个人用餐与状态调整，不计入岗位派工，不占岗位考核加分。',
    tag: '个人休息 · 09:00', title: '泡碗热汤面', need: '按住水壶，往泡面杯里注水', alertLine: '风小了，肚子里先叫了一声；十分钟个人休息，先照顾自己。',
    coach: '按住水壶把手别松，等热水注到刻度线。',
    steps: ['按住水壶', '持续注水到满杯，别中途松手'],
    hint: '松手水就停，面条也会硬。',
    actionLabel: '个人休息 · 注水泡面',
    good: {
      effects: { fatigue: -10, seasick: -2, sanity: 6, assessment: 0 },
      broadcast: '（个人休息）热汤面下肚，胃里暖了，人也缓过来了。',
    },
    rough: {
      effects: { fatigue: -4, seasick: 0, sanity: 2, assessment: 0 },
      broadcast: '（个人休息）面泡得有点硬，好歹垫了垫肚子。',
    },
  },
  separator_valve: {
    id: 'separator_valve', action: 'wheel', variant: 'separator', renderer: '3d',
    workType: 'role', department: '轮机部 · 防污染设备', dispatcher: 'chiefEngineer', executor: 'intern', onSite: 'chiefEngineer', verifier: 'chiefEngineer',
    authority: '老轨授权并旁站；你协助旋开排污阀，异常立即回报，不擅自离岗。',
    tag: 'L2 设备告警', title: '油水分离器 15ppm 报警', need: '在老轨旁站下旋开排污阀，把油水排净', alertLine: '老轨：油水分离器 15ppm 报警了！卡带，握住红色排污阀手轮，听我口令慢慢旋开 1.5 圈！',
    coach: '老轨授权并在旁边看着：握住红色排污阀手轮，顺时针旋开 1.5 圈，等 ppm 回落；别来回倒转，我盯着表。',
    steps: ['按住排污阀手轮外圈', '顺时针转满 1.5 圈，等压力回落'],
    hint: '稳住节奏，别把手轮来回拧。',
    actionLabel: '设备排故 · 油水分离器排污阀',
    good: {
      effects: { fatigue: 5, seasick: 2, sanity: 1, assessment: 1, hidden: { hull: 2, alert: -1 } },
      broadcast: '老轨（旁站复核）：排污阀关得稳，15ppm 报警落了。',
    },
    rough: {
      effects: { fatigue: 7, seasick: 3, sanity: -1, assessment: 0, hidden: { hull: 1 } },
      broadcast: '老轨（旁站复核）：报警落了，不过手轮回得急，下次稳一点。',
    },
  },
  wash_face: {
    id: 'wash_face', action: 'hold', variant: 'wash', renderer: '3d',
    workType: 'personal', department: '个人状态 · 非岗位', dispatcher: null, executor: 'intern', onSite: null, verifier: null,
    authority: '个人提神与状态调整，不计入岗位派工，不占岗位考核加分。',
    tag: '个人状态 · 夜班', title: '眼皮比船还沉', need: '按住冷水阀，洗把脸', alertLine: '眼皮开始打架——这是你自己的身体信号，去走廊尽头用冷水洗把脸。',
    coach: '按住红色冷水阀别松，等水把困意冲走。',
    steps: ['按住冷水阀', '持续冲 1.6 秒，别松手'],
    hint: '水声起来就别停，停了更困。',
    actionLabel: '个人状态 · 冷水阀冲脸',
    good: {
      effects: { fatigue: -8, seasick: -1, sanity: 4, assessment: 0 },
      broadcast: '（个人状态）冷水一激灵，最后一班的眼睛睁开了。',
    },
    rough: {
      effects: { fatigue: -3, seasick: 0, sanity: 1, assessment: 0 },
      broadcast: '（个人状态）水溅了一身，困意还在眼皮上打转。',
    },
  },
  rust_paint: {
    id: 'rust_paint', action: 'maintenance', variant: 'rail', renderer: '3d',
    workType: 'role', department: '甲板部 · 维护保养', dispatcher: 'chiefMate', executor: 'intern', onSite: 'bosun', verifier: 'chiefMate',
    authority: '大副安排保养 → 老周带班交底 → 你动手除锈刷漆 → 大副验收；工具和工序听老周指挥。',
    tag: 'L1 维护保养', title: '护栏底板锈蚀掉漆', need: '在老周带班下先除锈，再刷漆', alertLine: '老周：风暴过后栏杆底板锈了一片，大副安排了保养。卡带，拿上刷子跟我处理！',
    coach: '老周带班交底：两步都别省——先用钢丝刷来回刷掉锈斑，锈净了再换漆刷，把新漆刷匀；完工由大副验收。',
    steps: ['钢丝刷来回刷：锈层擦掉露亮钢，覆盖到 94%', '换漆刷拖过底板：湿亮新漆覆盖到 94%'],
    hint: '脏了就刷脏的地方；刷干净再上漆，别在完好的地方空蹭。',
    actionLabel: '除锈刷漆 · 走廊护栏底板',
    good: {
      effects: { fatigue: 8, seasick: 2, sanity: 3, assessment: 1, hidden: { hull: 4 } },
      broadcast: '大副（验收）：锈除净了，新漆也匀。老周带班到位，船就得这么养！',
    },
    rough: {
      effects: { fatigue: 10, seasick: 3, sanity: 1, assessment: 0, hidden: { hull: 2 } },
      broadcast: '大副（验收）：锈掉了，漆面厚薄不一，下次手稳一点；老周再盯他一遍。',
    },
  },
  port_horn: {
    id: 'port_horn', action: 'hold', variant: 'horn', renderer: '3d',
    workType: 'role', department: '驾驶台 · 全船离泊', dispatcher: 'captain', executor: 'intern', onSite: 'chiefEngineer', verifier: 'captain',
    authority: '船长下令并验收；老轨在驾驶台见证；你只按船长的鸣笛指令执行拉环，不自行决定离泊。',
    tag: 'L4 船长令 · 离泊倒计时', title: '离泊前鸣笛', need: '听船长口令，按住汽笛拉环长鸣', alertLine: '船长：拖轮在等信号。卡带，听我口令——握住铜汽笛拉环，长鸣一声！',
    coach: '船长下令并验收：握住铜汽笛的拉环别松，拉响一声长笛再松手；老轨在旁见证。',
    steps: ['按住汽笛拉环', '稳住拉满，听汽笛响起再松手'],
    hint: '短促点按只会断断续续，稳住一口气拉响。',
    actionLabel: '船长令 · 拉响离泊长笛',
    good: {
      effects: { fatigue: 3, seasick: 1, sanity: 3, assessment: 1 },
      broadcast: '船长：笛声响亮，解缆离泊！老轨也朝你竖了个大拇指。',
    },
    rough: {
      effects: { fatigue: 4, seasick: 2, sanity: 1, assessment: 0 },
      broadcast: '船长：笛声断断续续，好歹响了。码头在催了，下趟把气拉足。',
    },
  },
};

const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
const clone = (v) => JSON.parse(JSON.stringify(v));

export class GameSession {
  // dayOffset advances the 90-day contract clock after each completed voyage
  // (main.js feeds the persisted run count). Pure rules stay deterministic.
  // v1.11: seed / loadout / practiceTask are optional; a bare `new GameSession()`
  // keeps the original WX-0412, empty-loadout baseline exactly.
  constructor({ dayOffset = 0, seed = null, loadout = null, practiceTask = null } = {}) {
    this.dayOffset = clamp(Math.round(dayOffset || 0), 0, VOYAGE_META.daysRemaining);
    this.seed = typeof seed === 'string' && seed ? seed : VOYAGE_META.seed;
    this.seaState = getSeaState(this.seed);
    this.practiceTask = practiceTask && TASKS[practiceTask] && PRACTICE_TASKS.includes(practiceTask) ? practiceTask : null;
    this.loadout = normalizeLoadout(loadout);
    this.loadoutItems = this.loadout.map((id) => loadoutItem(id)).filter(Boolean);
    this.spent = this.loadoutItems.reduce((a, i) => a + i.cost, 0);
    this.remittance = LOADOUT_BUDGET - this.spent;
    this.bag = {};
    this.passive = {};
    for (const it of this.loadoutItems) {
      if (it.kind === 'use') this.bag[it.id] = it.uses;
      else this.passive[it.id] = true;
    }
    this.itemUses = 0;
    this.meme = this.passive.lucky_sock ? 2 : 0;
    this.seenEventIds = [];
    this.eventLog = [];
    this.event = null;
    this.stats = { ...INITIAL_STATS };
    this.peaks = { fatigue: this.stats.fatigue, seasick: this.stats.seasick, sanityMin: this.stats.sanity };
    this.hidden = { hull: 76, temp: 72, alert: 1, rating: 0 };
    this.assessment = 0;
    this.beats = this.practiceTask
      ? [clone(BEATS.find((b) => b.task === this.practiceTask))]
      : clone(BEATS);
    this.beatIndex = 0;
    this.beatElapsed = 0;
    this.taskShown = false;
    this.taskActive = false;
    this.taskResolved = false;
    this.finished = false;
    this.actions = [];
    this.lastOutcome = null;
    this.summary = null;
    this._startBeat(0);
  }

  get beat() { return this.beats[this.beatIndex]; }
  get currentTask() { return TASKS[this.beat.task]; }
  get progress() { return clamp(this.beatElapsed / this.beat.duration, 0, 1); }
  get scene() { return this.beat.scene; }
  get timeLabel() {
    if (this.practiceTask) return `单项加练 · ${this.currentTask.title}`;
    if (this.beat.id === 'port') return '港口窗口 · 离泊倒计时 04:30';
    return this.beat.badge;
  }

  // HUD pressure chips: thresholds are warnings only. Hitting a critical
  // threshold after a job triggers a soft early end (never a hard death).
  get warnings() {
    // v1.18 阈值统一读 STAT_RULES，避免文案与判定漂移。
    return statWarnings(this.stats);
  }

  _refreshPeaks() {
    this.peaks.fatigue = Math.max(this.peaks.fatigue, this.stats.fatigue);
    this.peaks.seasick = Math.max(this.peaks.seasick, this.stats.seasick);
    this.peaks.sanityMin = Math.min(this.peaks.sanityMin, this.stats.sanity);
  }

  _applyStatEffects(e, { floorSanity = true } = {}) {
    if (!e) return;
    const f = Number(e.fatigue) || 0; const s = Number(e.seasick) || 0; const m = Number(e.sanity) || 0;
    this.stats.fatigue = clamp(this.stats.fatigue + f);
    this.stats.seasick = clamp(this.stats.seasick + s);
    let san = clamp(this.stats.sanity + m);
    if (floorSanity && this.passive?.earplugs && m < 0) san = Math.max(55, san);
    this.stats.sanity = san;
    this._refreshPeaks();
  }

  _pullEvent({ apply = true } = {}) {
    if (this.finished) { this.event = null; return; }
    const ev = pickEvent({
      seed: this.seed, beatId: this.beat.id, beatIndex: this.beatIndex, dayOffset: this.dayOffset,
      stats: this.stats, itemIds: this.loadout, meme: this.meme, practice: !!this.practiceTask,
      used: this.seenEventIds,
    });
    if (!ev) { this.event = null; return; }
    this.seenEventIds.push(ev.id);
    const autoMeme = Math.max(0, Number(ev.effects?.meme ?? ev.meme ?? 1) || 0);
    if (apply) {
      this.meme += autoMeme;
      this._applyStatEffects(ev.effects);
    }
    this.event = {
      id: ev.id, who: ev.who || null, seq: this.eventLog.length + 1, tag: ev.tag, title: ev.title, text: ev.text,
      reply: ev.reply || '回个 1', replyMeme: ev.replyMeme ?? 1,
      replyEffects: ev.replyEffects ? { ...ev.replyEffects } : null,
      effects: ev.effects ? { ...ev.effects } : null,
      meme: autoMeme, reacted: false, practice: !!this.practiceTask,
    };
    this.eventLog.push(this.event);
  }

  reactEvent() {
    if (!this.event || this.event.reacted || this.finished) return null;
    const ev = this.event;
    ev.reacted = true;
    const gain = Math.max(0, Number(ev.replyMeme) || 0);
    this.meme += gain;
    this._applyStatEffects(ev.replyEffects);
    return { id: ev.id, memeGain: gain, stats: { ...this.stats }, meme: this.meme };
  }

  useItem(id) {
    if (this.finished) return { ok: false, reason: 'finished' };
    const def = loadoutItem(id);
    if (!def || def.kind !== 'use') return { ok: false, reason: def ? 'passive' : 'unknown' };
    const left = this.bag[id] || 0;
    if (left <= 0) return { ok: false, reason: 'empty', id, name: def.name };
    this.bag[id] = left - 1;
    this.itemUses += 1;
    this._applyStatEffects(def.effect);
    return { ok: true, id, name: def.name, left: this.bag[id], effect: def.effect, quip: def.quip, stats: { ...this.stats } };
  }

  _pressureReason() {
    if (this.practiceTask || this.finished) return null;
    return statCriticalReason(this.stats);
  }

  _startBeat(index) {
    this.beatIndex = index;
    this.beatElapsed = 0;
    this.taskShown = false;
    this.taskActive = false;
    this.taskResolved = false;
    this.lastOutcome = null;
    this.broadcast = this.beat.intro;
    this.event = null;
    this._pullEvent();
  }

  tick(dt) {
    if (this.finished || this.taskActive) return;
    const step = Math.min(Math.max(dt, 0), 0.25);
    this.beatElapsed += step;
    if (!this.taskShown && this.beatElapsed >= this.beat.alertAt) {
      this.taskShown = true;
      this.taskActive = true;
      this.broadcast = this.currentTask.alertLine;
      return;
    }
    if (!this.taskActive && this.beatElapsed >= this.beat.duration) this._finishBeat();
  }

  // skip() can bring an alert forward, but it can NEVER bypass a pending
  // hands-on task. After a task is actually resolved, skip() advances the shift.
  skip() {
    if (this.finished || this.taskActive) return false;
    if (!this.taskShown) {
      this.beatElapsed = Math.max(this.beatElapsed, this.beat.alertAt);
      this.taskShown = true;
      this.taskActive = true;
      this.broadcast = this.currentTask.alertLine;
      return false;
    }
    this._finishBeat();
    return true;
  }

  resolveTask(quality = 'good') {
    if (!this.taskActive || this.finished) return null;
    const task = this.currentTask;
    const q = quality === 'good' ? 'good' : 'rough';
    const res = task[q];
    const e = { ...res.effects };
    // Equipment passives only apply when the player actually bought them; a
    // bare loadout keeps the exact legacy numbers.
    if (this.passive.grip_shoes && (task.id === 'lash_cargo' || task.id === 'rust_paint')) {
      e.fatigue = Math.max(0, (e.fatigue || 0) - 3);
    }
    // v1.16 物资盘点新增被动：都以「额外少扣一点」结算，不改变裸装基线。
    if (this.passive.work_gloves && ['lash_cargo', 'rust_paint', 'separator_valve'].includes(task.id)) {
      e.fatigue = Math.max(0, (e.fatigue || 0) - 2);
    }
    if (this.passive.raincoat && (task.id === 'lash_cargo' || task.id === 'rust_paint')) {
      e.seasick = Math.max(0, (e.seasick || 0) - 2);
    }
    if (this.passive.sea_band) e.seasick = Math.max(0, (e.seasick || 0) - 1);
    this._applyStatEffects(e);
    this.assessment += e.assessment || 0;
    if (e.hidden) {
      for (const [k, v] of Object.entries(e.hidden)) {
        if (k in this.hidden) this.hidden[k] = clamp(this.hidden[k] + v, -5, 130);
      }
    }
    const entry = {
      beat: this.beat.id, taskId: task.id, action: task.action, variant: task.variant || '',
      quality: q, good: q === 'good', label: task.actionLabel, title: task.title,
      workType: task.workType || 'role', department: task.department || '',
      roles: { dispatcher: task.dispatcher || null, executor: task.executor || 'intern', onSite: task.onSite || null, verifier: task.verifier || null },
      authority: task.authority || '',
    };
    this.actions.push(entry);
    this.broadcast = res.broadcast;
    this.lastOutcome = {
      taskId: task.id, quality: q, good: q === 'good', label: task.actionLabel,
      title: task.title, broadcast: res.broadcast, entry,
    };
    this.taskActive = false;
    this.taskResolved = true;
    // Survival pressure (v1.11): crossing a critical threshold after a job
    // ends the voyage early as a soft, non-humiliating "提前下船" — never death.
    const reason = this._pressureReason();
    if (reason) {
      this.lastOutcome.earlyEnd = true;
      this.lastOutcome.failReason = reason;
      this._finalize(reason);
    }
    return this.lastOutcome;
  }

  // v1.8 checkpoint: a compact, versioned snapshot of the pure rules state.
  // localStorage persistence itself lives in main.js (DOM/browser side).
  serialize() {
    return {
      v: 1,
      dayOffset: this.dayOffset,
      stats: { ...this.stats },
      peaks: { ...this.peaks },
      hidden: { ...this.hidden },
      assessment: this.assessment,
      beatIndex: this.beatIndex,
      beatElapsed: this.beatElapsed,
      taskShown: this.taskShown,
      taskActive: this.taskActive,
      taskResolved: this.taskResolved,
      finished: this.finished,
      actions: clone(this.actions),
      broadcast: this.broadcast,
      summary: this.summary ? clone(this.summary) : null,
      // v1.11: deterministic run identity + preparation + event log.
      seed: this.seed,
      practiceTask: this.practiceTask,
      loadout: [...this.loadout],
      bag: { ...this.bag },
      itemUses: this.itemUses,
      meme: this.meme,
      event: this.event ? clone(this.event) : null,
      eventLog: clone(this.eventLog),
      seenEventIds: [...this.seenEventIds],
    };
  }

  static restore(snap) {
    if (!snap || snap.v !== 1) return null;
    const s = new GameSession({
      dayOffset: snap.dayOffset,
      seed: snap.seed,
      loadout: snap.loadout,
      practiceTask: snap.practiceTask,
    });
    if (!Number.isInteger(snap.beatIndex) || snap.beatIndex < 0 || snap.beatIndex >= s.beats.length) return null;
    s.beatIndex = snap.beatIndex;
    s.beatElapsed = clamp(Number(snap.beatElapsed) || 0, 0, s.beat.duration * 2);
    for (const k of ['fatigue', 'seasick', 'sanity']) {
      const v = Number(snap.stats?.[k]);
      if (Number.isFinite(v)) s.stats[k] = clamp(v);
    }
    for (const k of ['fatigue', 'seasick', 'sanityMin']) {
      const v = Number(snap.peaks?.[k]);
      if (Number.isFinite(v)) s.peaks[k] = clamp(v);
    }
    for (const k of Object.keys(s.hidden)) {
      const v = Number(snap.hidden?.[k]);
      if (Number.isFinite(v)) s.hidden[k] = clamp(v, -5, 130);
    }
    const a = Number(snap.assessment);
    s.assessment = Number.isFinite(a) ? clamp(a, 0, 8) : 0;
    s.actions = Array.isArray(snap.actions)
      ? snap.actions.filter((x) => x && TASKS[x.taskId]).map((x) => clone(x))
      : [];
    s.taskShown = !!snap.taskShown;
    s.taskActive = !!snap.taskActive;
    s.taskResolved = !!snap.taskResolved;
    s.finished = !!snap.finished;
    s.summary = snap.summary ? clone(snap.summary) : null;
    s.broadcast = typeof snap.broadcast === 'string' ? snap.broadcast : s.beat.intro;
    s.lastOutcome = null;
    // v1.11 fields: keep unknown/legacy snapshots working, clamp forged bags.
    s.itemUses = Number.isFinite(Number(snap.itemUses)) ? clamp(Math.round(Number(snap.itemUses)), 0, 99) : s.itemUses;
    if (snap.bag && typeof snap.bag === 'object') {
      for (const id of Object.keys(s.bag)) {
        const v = Number(snap.bag[id]);
        if (Number.isFinite(v)) s.bag[id] = clamp(Math.round(v), 0, 9);
      }
    }
    if (Number.isFinite(Number(snap.meme))) s.meme = Math.max(0, Math.round(Number(snap.meme)));
    if (Array.isArray(snap.eventLog)) s.eventLog = clone(snap.eventLog);
    if (Array.isArray(snap.seenEventIds)) s.seenEventIds = [...snap.seenEventIds];
    else s.seenEventIds = s.eventLog.map((e) => e && e.id).filter(Boolean);
    s.event = snap.event ? clone(snap.event) : (s.eventLog.length ? clone(s.eventLog[s.eventLog.length - 1]) : null);
    // Legacy (pre-v1.11) snapshots carry no event log: undo the constructor's
    // first-beat event and re-draw silently for the restored beat, so old
    // saves neither lose stats nor double-apply card effects.
    if (!Array.isArray(snap.eventLog)) {
      s.meme = 0;
      s.seenEventIds = [];
      s.eventLog = [];
      s.event = null;
      s._pullEvent({ apply: false });
    }
    // A hands-on action cannot be serialized mid-gesture: restart the alert
    // from its beginning so the restored player physically completes it again.
    if (s.taskActive) {
      s.taskActive = false;
      s.taskShown = false;
      s.taskResolved = false;
      s.beatElapsed = Math.min(s.beatElapsed, Math.max(0, s.beat.alertAt - 0.01));
      s.broadcast = s.beat.intro;
    }
    return s;
  }

  _finishBeat() {
    if (this.beatIndex >= this.beats.length - 1) {
      this._finalize();
      return;
    }
    this._startBeat(this.beatIndex + 1);
  }

  // v1.11: ends the run — normal, soft early end (survival pressure), or a
  // single-task practice drill. Never a death screen; wages stay positive and
  // the player is always invited back.
  _finalize(failReason = null) {
    this.finished = true;
    const practice = !!this.practiceTask;
    const earlyEnd = !practice && !!failReason;
    const rawPassed = this.assessment >= 1;
    const goodCount = this.actions.filter((a) => a.good).length;
    const practiceDone = practice && this.actions.length >= 1;
    const passed = practice ? practiceDone : rawPassed && !earlyEnd;
    const ending = deriveEnding({
      assessment: this.assessment, meme: this.meme, passed: rawPassed && !earlyEnd, earlyEnd, practice,
    });
    // Legacy contract copy stays intact so old saves/log cards keep reading
    // the same lines; early endings prepend their softer new line.
    let verdict = ending.verdict;
    if (!practice && earlyEnd && !/海只是这趟先放过了你/.test(verdict)) verdict += '海只是这趟先放过了你。';
    const salary = practice ? 0 : VOYAGE_META.baseSalary + this.assessment * 180;
    let assessmentLabel;
    if (practice) assessmentLabel = practiceDone ? '单项加练 · 已完成' : '单项加练 · 未完成';
    else if (earlyEnd) assessmentLabel = '提前下船 · 软重来';
    else if (passed) assessmentLabel = '通过';
    else assessmentLabel = '待改进 · 软重来';
    let achievements = deriveAchievements({
      assessment: this.assessment, goodCount, passed, earlyEnd, sanityMin: Math.round(this.peaks.sanityMin),
      spent: this.spent, itemUses: this.itemUses, ending: ending.id, practice, practiceDone,
    });
    achievements = applyMemeAchievements(achievements, this.meme);
    this.summary = {
      seed: this.seed,
      seedName: this.seaState.label,
      seaState: this.seaState.sea,
      day: VOYAGE_META.day + this.dayOffset,
      dayOffset: this.dayOffset,
      totalDays: VOYAGE_META.totalDays,
      daysRemaining: VOYAGE_META.daysRemaining - this.dayOffset,
      lostContactDays: VOYAGE_META.lostContactDays,
      fatiguePeak: Math.round(this.peaks.fatigue),
      seasickPeak: Math.round(this.peaks.seasick),
      sanityMin: Math.round(this.peaks.sanityMin),
      assessment: this.assessment,
      passed,
      assessmentLabel,
      salary,
      baseSalary: VOYAGE_META.baseSalary,
      bonus: practice ? 0 : salary - VOYAGE_META.baseSalary,
      verdict,
      actions: clone(this.actions),
      goodCount,
      crew: ['你 · 实习水手', '老轨 · 轮机长（带教）', '大副 · 甲板部负责人', '阿岚 · 值班水手', '老周 · 水手长', '船长 · 全船指挥'],
      shipName: VOYAGE_META.shipName,
      // v1.11 meta: ending / achievements / loadout / deterministic event log.
      earlyEnd,
      failReason: earlyEnd ? failReason : null,
      ending: ending.id,
      endingTitle: ending.title,
      endingVerdict: ending.verdict,
      achievements,
      meme: this.meme,
      spent: this.spent,
      remittance: this.remittance,
      loadout: [...this.loadout],
      loadoutNames: this.loadoutItems.map((i) => i.name),
      itemUses: this.itemUses,
      practice,
      practiceTask: this.practiceTask,
      practiceTaskLabel: practice ? this.currentTask.actionLabel : null,
      eventCount: this.eventLog.length,
      reactedCount: this.eventLog.filter((e) => e.reacted).length,
      eventHighlight: eventHighlight(this.eventLog),
      eventLog: clone(this.eventLog),
    };
  }
}
