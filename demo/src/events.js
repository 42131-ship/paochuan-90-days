// v1.11 voyage preparation, deterministic ship-seed events and meta progress.
// Pure data + pure functions (no DOM, no Math.random, no Date), so the same
// voyage seed + same player choices always produce the same encounter cards.
// Events are flavour/ticker cards, never A/B dilemmas and never a bypass for a
// hands-on job: physical work still decides assessment and wages.

export const LOADOUT_BUDGET = 150;

export const LOADOUT_ITEMS = Object.freeze([
  {
    id: 'grip_shoes', name: '防滑工作鞋', icon: '🥾', cost: 60, kind: 'passive', tag: '甲板 · 被动',
    desc: '绑扎 / 保养后额外少掉 3 点疲劳；甲板湿滑，先保命再耍帅。',
    quip: '鞋底咬住甲板了，这回不是脚滑，是心动。',
  },
  {
    id: 'sea_patch', name: '晕船贴', icon: '🩹', cost: 30, kind: 'use', uses: 2, effect: { seasick: -14 },
    desc: '用一次：晕船 -14，共 2 次。贴耳后，别贴脑门。',
    quip: '贴上之后，胃终于不替你开会了。',
  },
  {
    id: 'ginger_tea', name: '保温杯姜茶', icon: '🍵', cost: 35, kind: 'use', uses: 2,
    effect: { fatigue: -10, seasick: -5, sanity: 2 },
    desc: '用一次：疲劳 -10 · 晕船 -5 · 心理 +2，共 2 次。',
    quip: '吨吨吨，一口热的下肚，班味都淡了。',
  },
  {
    id: 'energy_bar', name: '能量棒', icon: '🍫', cost: 30, kind: 'use', uses: 1,
    effect: { fatigue: -14 },
    desc: '用一次：疲劳 -14，共 1 次。嚼起来像纸板，但有用。',
    quip: '味道像纸板，作用像外挂。',
  },
  {
    id: 'family_voice', name: '家人语音条', icon: '📻', cost: 25, kind: 'use', uses: 1,
    effect: { sanity: 16, fatigue: -2 },
    desc: '用一次：心理 +16 · 疲劳 -2，共 1 次。信号一格也能听清“注意安全”。',
    quip: '“注意安全”四个字，比咖啡管用。',
  },
  {
    id: 'earplugs', name: '降噪耳塞', icon: '🎧', cost: 30, kind: 'passive', tag: '心理 · 被动',
    desc: '心理不会跌破 55；机舱低频像念经，戴上等于静音。',
    quip: '世界安静了，只剩下你和报表。',
  },
  {
    id: 'lucky_sock', name: '显眼包红袜', icon: '🧦', cost: 10, kind: 'passive', tag: '节目效果 · 被动',
    desc: '开局节目效果 +2，船员群聊多看你两眼。',
    quip: '脚踝一露，全船都认识你了。',
  },
]);

const ITEM_BY_ID = Object.fromEntries(LOADOUT_ITEMS.map((i) => [i.id, i]));

export function loadoutItem(id) { return ITEM_BY_ID[id] || null; }

// Keeps the chosen order but drops unknown ids and anything over budget, so a
// crafted localStorage value can never grant free gear or negative remittance.
export function normalizeLoadout(ids, budget = LOADOUT_BUDGET) {
  const out = []; let spent = 0;
  if (!Array.isArray(ids)) return out;
  for (const raw of ids) {
    const item = ITEM_BY_ID[raw];
    if (!item || out.includes(raw)) continue;
    if (spent + item.cost > budget) continue;
    out.push(raw); spent += item.cost;
  }
  return out;
}

export const VOYAGE_SEEDS = Object.freeze([
  { id: 'WX-0412', label: '雾夜风暴', sea: '雾夜 · 横摇 12°', note: '首航默认船期：雾大、横摇、舵机爱闹脾气。' },
  { id: 'WX-0414', label: '冷锋横摇', sea: '冷锋 · 甲板结露', note: '冷锋到货，甲板像抹了油，手机先冻关机。' },
  { id: 'WX-0417', label: '季风大浪', sea: '季风 · 涌浪 3 m', note: '季风顶头，拖鞋和晕船贴都各奔东西。' },
  { id: 'WX-0419', label: '闷热低压', sea: '低压 · 机舱 41℃', note: '闷热低压，机舱像蒸笼，老轨说自己快熟了。' },
  { id: 'WX-0503', label: '平流雾', sea: '平流雾 · 能见度 0.2 nm', note: '平流雾锁港，雷达上全是显眼包。' },
  { id: 'WX-0508', label: '回南天', sea: '回南天 · 走廊出水', note: '回南天，走廊墙在流汗，扶手像刚洗完澡。' },
]);

const SEED_BY_ID = Object.fromEntries(VOYAGE_SEEDS.map((s) => [s.id, s]));

export function seedForVoyage(n = 0) {
  const len = VOYAGE_SEEDS.length;
  const i = ((Math.round(Number(n) || 0) % len) + len) % len;
  return VOYAGE_SEEDS[i].id;
}

export function getSeaState(seed) {
  return SEED_BY_ID[seed] || VOYAGE_SEEDS[0];
}

export function hash32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// v1.11 encounter cards. `effects` are applied automatically on trigger and
// `replyEffects` when the player taps the one-tap "回个 1" reaction. Base
// WX-0412 cards only add 节目效果, so the baseline balance and legacy tests do
// not drift; conditional cards react to state (fatigue / sanity / loadout).
export const EVENTS = Object.freeze([
  // ---- shift1 04:00-08:00 风暴夜值班 ----
  {
    id: 's1_radio_ktv', beats: ['shift1'], priority: 1, tag: '对讲机', title: '串台了',
    text: '对讲机突然切进隔壁船：有人在唱《爱如火》，还破音了。老轨默默把音量拧小。',
    reply: '回个 1', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_group_1', beats: ['shift1'], priority: 1, tag: '船讯群', title: '收到请回复',
    text: '岸基调度：收到请回复。全船秒回 26 个“1”，船长回了一个“。”',
    reply: '跟队形', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_hat', beats: ['shift1'], priority: 1, tag: '甲板', title: '帽子贴纸',
    text: '安全帽上贴的“暴富”被海风吹翻成“暴负”。老周：挺押韵，别撕。',
    reply: '笑一个', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_frost_seed', beats: ['shift1'], priority: 2, when: { seed: 'WX-0414' }, tag: '冷锋', title: '冷锋到货',
    text: '体感温度直降 8℃，手机先一步冻关机。老轨：这叫物理防沉迷。',
    reply: '搓搓手', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, seasick: 2 },
  },
  {
    id: 's1_tired', beats: ['shift1'], priority: 2, when: { minFatigue: 60 }, tag: '身体', title: '眼皮打架',
    text: '甲板晃成 Excel 表格，你盯着绑带，绑带也在盯着你。',
    reply: '醒醒', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- storm 06:10 全船强制协作 ----
  {
    id: 'st_qun', beats: ['storm'], priority: 1, tag: '船讯群', title: '吻住，别方',
    text: '老轨在群里打“稳住，别慌”，手一抖发成“吻住，别方”。全船没人敢纠正。',
    reply: '收到', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'st_tug_chat', beats: ['storm'], priority: 1, tag: '对讲机', title: '拖轮串线',
    text: '拖轮频道突然来一句：“船上还有烤肠吗？”大副：先看舵机，靠港再说。',
    reply: '回个 1', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'st_flipflop', beats: ['storm'], priority: 2, when: { seed: 'WX-0417' }, tag: '甲板', title: '拖鞋失踪',
    text: '一个浪打上甲板，老周的拖鞋只剩一只。他说另一只已经先去下一个港口了。',
    reply: '节哀', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, seasick: 3 },
  },
  {
    id: 'st_gut', beats: ['storm'], priority: 2, when: { minSeasick: 55 }, tag: '生理', title: '胃里开会',
    text: '晕船顶到嗓子眼，你打了个嗝，自己都闻到“海的味道”。',
    reply: '咽回去', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- handover 08:00 交接班 ----
  {
    id: 'ho_read', beats: ['handover'], priority: 1, tag: '船讯群', title: '已读乱回',
    text: '大副发“交接记录拍照发群”。你回“好的老板”，全船沉默，阿岚替你补了句“收到”。',
    reply: '撤回重发', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'ho_heartbeat', beats: ['handover'], priority: 1, tag: '航海日志', title: '心电图',
    text: '浪一晃，阿岚的字迹歪成心电图。大副：字能认出来就行，比上趟强。',
    reply: '夸一句', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'ho_lowsan', beats: ['handover'], priority: 2, when: { maxSanity: 40 }, tag: '心理', title: '破防前兆',
    text: '突然很想给家里打电话，卫星电话余额：0.00。你对着忙音说了句“我挺好的”。',
    reply: '深呼吸', replyMeme: 2, replyEffects: { sanity: 4 }, effects: { meme: 2, sanity: -1 },
  },

  // ---- meal 09:00 个人休息 ----
  {
    id: 'me_melon', beats: ['meal'], priority: 1, tag: '餐厅', title: '冬瓜开会',
    text: '今日菜单：冬瓜炖冬瓜，配冬瓜汤。老周：船上伙食的标准是保命，不是享受。',
    reply: '添碗汤', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_lgm', beats: ['meal'], priority: 1, tag: '餐厅', title: '老干妈失踪',
    text: '餐厅那瓶老干妈又不见了。全船群开始悬赏，船长说：查监控，不查手机功耗。',
    reply: '提供线索', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'me_zip_tie', beats: ['meal'], priority: 1, tag: '生活区', title: '餐具哲学',
    text: '泡面没有叉子，你用两根扎带夹面。阿岚：还挺专业，像做手术。',
    reply: '骄傲', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_oven_seed', beats: ['meal'], priority: 2, when: { seed: 'WX-0419' }, tag: '机舱', title: '机舱 41℃',
    text: '机舱热到 41℃，老轨发来的语音有气无力：“我没事，就是有点熟。”',
    reply: '送瓶水', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },
  {
    id: 'me_tea', beats: ['meal'], priority: 2, when: { hasItem: 'ginger_tea' }, tag: '保温杯', title: '姜茶开光',
    text: '保温杯拧开，姜味飘满生活区。老周探头：分一口？就一口。',
    reply: '不给', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- shift3 20:00-24:00 设备告警 ----
  {
    id: 's3_mishear', beats: ['shift3'], priority: 1, tag: '对讲机', title: '听岔了',
    text: '机舱太吵，老轨喊“排污阀”，你听成“排我”，差点把自己拧了。老轨：先拧阀。',
    reply: '我没事', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's3_checkup', beats: ['shift3'], priority: 1, tag: '体检报告', title: '转氨酶',
    text: '油水分离器 15ppm 报警，像极了体检报告上那个偏高的箭头：不致命，但得管。',
    reply: '管住嘴', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's3_humid_seed', beats: ['shift3'], priority: 2, when: { seed: 'WX-0508' }, tag: '走廊', title: '回南天',
    text: '走廊墙在出水，扶手像刚洗完澡。阿岚说这叫“船内天气预报：局部有雨”。',
    reply: '扶稳', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, seasick: 1 },
  },
  {
    id: 's3_muyu', beats: ['shift3'], priority: 2, when: { hasItem: 'earplugs' }, tag: '降噪', title: '静音模式',
    text: '戴上耳塞，机舱低频瞬间变默片。你看着报警灯闪，像看一场无声的春晚。',
    reply: '阿弥陀佛', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- night4 00:00-04:00 夜班 ----
  {
    id: 'n4_five_min', beats: ['night4'], priority: 1, tag: '夜班', title: '闭眼五分钟',
    text: '夜班最大的敌人不是风暴，是“我就闭眼五分钟”。你刚闭眼，对讲机就响了。',
    reply: '我醒着', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'n4_splash', beats: ['night4'], priority: 1, tag: '盥洗区', title: '对讲机进水',
    text: '冷水一激灵，水花溅到对讲机上。阿岚：它要是哑了，今晚你就得靠吼。',
    reply: '擦擦', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'n4_mama', beats: ['night4'], priority: 1, tag: '船讯群', title: '六十秒语音',
    text: '妈妈发来 60 秒语音，前 55 秒是“喂？听得到吗？”最后一句：“注意安全。”',
    reply: '听完了', replyMeme: 2, replyEffects: { sanity: 4 }, effects: { meme: 1 },
  },
  {
    id: 'n4_tired', beats: ['night4'], priority: 2, when: { minFatigue: 60 }, tag: '身体', title: '眼皮投降',
    text: '你的眼皮在做最后的抵抗，值班表上的字开始游泳。冷水阀在走廊尽头招手。',
    reply: '撑住', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, fatigue: 3 },
  },

  // ---- dawn 04:00 风暴余波 ----
  {
    id: 'da_salt', beats: ['dawn'], priority: 1, tag: '保养', title: '已读乱回',
    text: '刚刷好的漆被海风糊了一层盐雾，像没发送成功的消息又被退了回来。老周：再刷，别破防。',
    reply: '再刷一遍', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_gull', beats: ['dawn'], priority: 1, tag: '甲板', title: '海鸥差评',
    text: '一只海鸥落在刚除锈的护栏上，看了看，留下一条白色差评。老周：别追，追不上。',
    reply: '给差评', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_drill', beats: ['dawn'], priority: 1, tag: '全船广播', title: '演习警报',
    text: '突然拉响消防演习警报，老周逐舱点名：“毛巾捂口鼻，别坐电梯。”虽然是演习，脚步还是快了两拍。',
    reply: '已就位', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_shake', beats: ['dawn'], priority: 2, when: { minFatigue: 60 }, tag: '身体', title: '手抖成筛子',
    text: '钢丝刷在手里抖成筋膜枪，老周看了一眼：“卡带，先喘口气再刷。”',
    reply: '喘口气', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, fatigue: 3 },
  },
  {
    id: 'da_sock', beats: ['dawn'], priority: 2, when: { hasItem: 'lucky_sock' }, tag: '显眼包', title: '红袜出圈',
    text: '你弯腰刷漆，露出一截红袜。老周沉默三秒：行，本命年上船，海风都得让路。',
    reply: '本命年', replyMeme: 2, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- port 04:30 港口窗口 ----
  {
    id: 'po_tug_late', beats: ['port'], priority: 1, tag: '驾驶台', title: '拖轮马上到',
    text: '拖轮在对讲机里说“马上到”，这句话你 20 分钟前就听过了。船长：先把缆备好，别催。',
    reply: '再等等', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'po_pilot', beats: ['port'], priority: 1, tag: '引航员', title: '缆绳够吗',
    text: '引航员上船第一句：“缆绳够不够？”大副：“够，比我的睡眠时间富裕。”',
    reply: '够用', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_signal', beats: ['port'], priority: 1, tag: '码头', title: '信号满格',
    text: '靠港瞬间手机信号满格，全船同时低头，像一场没有口令的集会。船长：先干活，再刷。',
    reply: '就刷一下', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_fx', beats: ['port'], priority: 1, tag: '船讯群', title: '汇率研究',
    text: '工资还没到账，群里已经开始研究汇率了。老轨：先离泊，钱跑不了。',
    reply: '看看再说', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'po_psc', beats: ['port'], priority: 1, tag: '全船广播', title: 'PSC 检查',
    text: '港口国检查要来，全船开始“大型收拾屋子”，连灭火器都被擦得反光。',
    reply: '收拾', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'po_mist_seed', beats: ['port'], priority: 2, when: { seed: 'WX-0503' }, tag: '平流雾', title: '能见度 0.2 nm',
    text: '平流雾把码头吞了半截。引航员说：“别怕，雷达上全是显眼包。”',
    reply: '盯雷达', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, sanity: -1 },
  },
  {
    id: 'po_wage', beats: ['port'], priority: 2, when: { minDay: 24 }, tag: '船讯群', title: '工资到账',
    text: '短信：工资到账。你还没来得及高兴，房租、话费和花呗已经先开了个会。',
    reply: '先存着', replyMeme: 2, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },
]);

function eventMatches(ev, ctx) {
  if (ev.beats && !ev.beats.includes(ctx.beatId)) return false;
  const w = ev.when || {};
  if (w.seed && w.seed !== ctx.seed) return false;
  if (ctx.practice && ev.priority > 1) return false;
  if (typeof w.minFatigue === 'number' && !(ctx.stats.fatigue >= w.minFatigue)) return false;
  if (typeof w.minSeasick === 'number' && !(ctx.stats.seasick >= w.minSeasick)) return false;
  if (typeof w.maxSanity === 'number' && !(ctx.stats.sanity <= w.maxSanity)) return false;
  if (typeof w.minDay === 'number' && !(VOYAGE_META_DAY + ctx.dayOffset >= w.minDay)) return false;
  if (w.hasItem && !(ctx.itemIds || []).includes(w.hasItem)) return false;
  return true;
}

// Local mirror of the contract day only for event trigger comparisons.
const VOYAGE_META_DAY = 23;

export function pickEvent(ctx) {
  const used = new Set(ctx.used || []);
  let pool = EVENTS.filter((ev) => !used.has(ev.id) && eventMatches(ev, ctx));
  if (!pool.length) pool = EVENTS.filter((ev) => eventMatches(ev, ctx));
  if (!pool.length) return null;
  const top = Math.max(...pool.map((ev) => ev.priority || 1));
  const finalists = pool.filter((ev) => (ev.priority || 1) === top);
  const key = `${ctx.seed || 'WX-0412'}|${ctx.beatId}|${ctx.beatIndex}|${ctx.dayOffset || 0}|${ctx.practice ? 'p' : 'r'}|${finalists.map((e) => e.id).join(',')}`;
  return finalists[hash32(key) % finalists.length];
}

export function eventById(id) { return EVENTS.find((e) => e.id === id) || null; }

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first_watch', name: '初次上船', icon: '⚓', desc: '完整跑完一条船期（加练不算）。' },
  { id: 'all_good', name: '八项全优', icon: '⭐', desc: '八个工位全部一次做到位。' },
  { id: 'meme_lord', name: '梗王', icon: '🎤', desc: '单趟节目效果达到 12。' },
  { id: 'soft_landing', name: '没破防', icon: '🫠', desc: '考核没过或被换下，但心理最低值仍不低于 35。' },
  { id: 'saver', name: '省到就是赚到', icon: '💰', desc: '一分钱装备预算没花还能活着下船。' },
  { id: 'bag_master', name: '补给大师', icon: '🎒', desc: '一趟用掉 3 次以上自带补给。' },
  { id: 'sea_legend', name: '风暴夜传说', icon: '🌪️', desc: '达成隐藏结局「风暴夜传说」。' },
  { id: 'practice_makes', name: '手感是练出来的', icon: '🎯', desc: '完成任意一次单项加练。' },
]);

export function deriveEnding({ assessment = 0, meme = 0, passed = false, earlyEnd = false, practice = false } = {}) {
  if (practice) return { id: 'practice', title: '单项加练', verdict: '老轨：手感是练出来的，再来一遍。' };
  if (earlyEnd) return { id: 'early', title: '提前下船', verdict: '大副：脸色不对就下去歇着，船离了谁都转。' };
  if (passed && assessment >= 5 && meme >= 10) return { id: 'legend', title: '风暴夜传说', verdict: '老轨：行啊卡带，活儿漂亮，梗也密，下趟还带你。' };
  if (passed && assessment >= 5) return { id: 'steady', title: '稳如老狗', verdict: '老轨：行啊，卡带。下趟还带你。' };
  if (passed) return { id: 'passed', title: '稳住了', verdict: '老轨：活儿都上手了。手再稳些，下趟更漂亮。' };
  return { id: 'honest', title: '已老实', verdict: '海只是这趟先放过了你。' };
}

export function deriveAchievements({ assessment = 0, goodCount = 0, passed = false, earlyEnd = false, sanityMin = 100, spent = LOADOUT_BUDGET, itemUses = 0, ending = '', practice = false, practiceDone = false } = {}) {
  const out = [];
  if (practice) {
    if (practiceDone || goodCount >= 1) out.push('practice_makes');
    return out;
  }
  out.push('first_watch');
  if (goodCount === 8) out.push('all_good');
  if ((ending === 'legend')) out.push('sea_legend');
  if (spent === 0) out.push('saver');
  if (itemUses >= 3) out.push('bag_master');
  if ((earlyEnd || !passed) && sanityMin >= 35) out.push('soft_landing');
  return out;
}

// 节目效果 counts shown on cards/settlement; achievement threshold uses the
// final total, so the helper above accepts it via this second pass.
export function applyMemeAchievements(list, meme) {
  if (!Array.isArray(list)) return list;
  if (meme >= 12 && !list.includes('meme_lord')) return [...list, 'meme_lord'];
  return list;
}

export function eventHighlight(log) {
  if (!Array.isArray(log) || !log.length) return '';
  let best = log[0];
  for (const ev of log) {
    const score = (ev.meme || 0) + (ev.reacted ? 2 : 0);
    if (score >= ((best.meme || 0) + (best.reacted ? 2 : 0))) best = ev;
  }
  return `${best.tag} · ${best.title}：${best.text}`;
}
