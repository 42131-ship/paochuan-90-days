// v1.11 voyage preparation, deterministic ship-seed events and meta progress.
// Pure data + pure functions (no DOM, no Math.random, no Date), so the same
// voyage seed + same player choices always produce the same encounter cards.
// Events are flavour/ticker cards, never A/B dilemmas and never a bypass for a
// hands-on job: physical work still decides assessment and wages.

export const LOADOUT_BUDGET = 150;
export const LOADOUT_CAPACITY = 3.5; // kg: 随身背包上限（盘点界面实时显示）
export const LOADOUT_CATEGORIES = Object.freeze([
  { id: 'all', label: '全部' },
  { id: 'supply', label: '补给' },
  { id: 'gear', label: '装备' },
  { id: 'emergency', label: '应急' },
]);

// v1.16 物资盘点：每件物品带 价格 / 重量 / 分类 / 效果描述，界面按参考图 2 的
// 左人物右清单布局呈现。基础套装恰好 ¥150（一键基础物资）。
export const LOADOUT_ITEMS = Object.freeze([
  {
    id: 'grip_shoes', name: '防滑工作鞋', icon: '🥾', cost: 60, kind: 'passive', tag: '甲板 · 被动',
    category: 'gear', weight: 0.85, basic: false,
    desc: '绑扎 / 保养后额外少掉 3 点疲劳；甲板湿滑，先保命再耍帅。',
    quip: '鞋底咬住甲板了，这回不是脚滑，是心动。',
  },
  {
    id: 'sea_patch', name: '晕船贴', icon: '🩹', cost: 30, kind: 'use', uses: 2, effect: { seasick: -14 },
    category: 'emergency', weight: 0.03, basic: true,
    desc: '用一次：晕船 -14，共 2 次。贴耳后，别贴脑门。',
    quip: '贴上之后，胃终于不替你开会了。',
  },
  {
    id: 'ginger_tea', name: '保温杯姜茶', icon: '🍵', cost: 35, kind: 'use', uses: 2,
    effect: { fatigue: -10, seasick: -5, sanity: 2 },
    category: 'supply', weight: 0.42, basic: true,
    desc: '用一次：疲劳 -10 · 晕船 -5 · 心理 +2，共 2 次。',
    quip: '吨吨吨，一口热的下肚，班味都淡了。',
  },
  {
    id: 'energy_bar', name: '能量棒', icon: '🍫', cost: 30, kind: 'use', uses: 1,
    effect: { fatigue: -14 },
    category: 'supply', weight: 0.12, basic: false,
    desc: '用一次：疲劳 -14，共 1 次。嚼起来像纸板，但有用。',
    quip: '味道像纸板，作用像外挂。',
  },
  {
    id: 'family_voice', name: '家人语音条', icon: '📻', cost: 25, kind: 'use', uses: 1,
    effect: { sanity: 16, fatigue: -2 },
    category: 'emergency', weight: 0.10, basic: false,
    desc: '用一次：心理 +16 · 疲劳 -2，共 1 次。信号一格也能听清“注意安全”。',
    quip: '“注意安全”四个字，比咖啡管用。',
  },
  {
    id: 'earplugs', name: '降噪耳塞', icon: '🎧', cost: 30, kind: 'passive', tag: '心理 · 被动',
    category: 'gear', weight: 0.05, basic: true,
    desc: '心理不会跌破 55；机舱低频像念经，戴上等于静音。',
    quip: '世界安静了，只剩下你和报表。',
  },
  {
    id: 'lucky_sock', name: '显眼包红袜', icon: '🧦', cost: 10, kind: 'passive', tag: '节目效果 · 被动',
    category: 'emergency', weight: 0.08, basic: false,
    desc: '开局节目效果 +2，船员群聊多看你两眼。',
    quip: '脚踝一露，全船都认识你了。',
  },
  {
    id: 'raincoat', name: '防水雨衣', icon: '🧥', cost: 35, kind: 'passive', tag: '甲板 · 被动',
    category: 'gear', weight: 0.45, basic: true,
    desc: '绑扎 / 除锈刷漆结算时晕船额外少 2 点；雨里站得干爽，脾气不炸。',
    quip: '雨点砸在帽檐上，你像一只快乐的黄色橡皮鸭。',
  },
  {
    id: 'work_gloves', name: '防滑手套', icon: '🧤', cost: 20, kind: 'passive', tag: '手部 · 被动',
    category: 'gear', weight: 0.15, basic: true,
    desc: '绑扎 / 除锈刷漆 / 排污后疲劳额外少 2 点；手稳，活也细。',
    quip: '手套一戴，铁锈都滑得抓不住你。',
  },
  {
    id: 'instant_noodles', name: '加餐泡面', icon: '🍜', cost: 15, kind: 'use', uses: 1,
    effect: { fatigue: -6, sanity: 3 },
    category: 'supply', weight: 0.10, basic: false,
    desc: '用一次：疲劳 -6 · 心理 +3，共 1 次。夜班前垫一口，比干扛强。',
    quip: '热水一冲，整条走廊都闻到了你的倔强。',
  },
  {
    id: 'hot_water_bottle', name: '暖水袋', icon: '♨️', cost: 20, kind: 'use', uses: 1,
    effect: { seasick: -6, fatigue: -4 },
    category: 'supply', weight: 0.62, basic: false,
    desc: '用一次：晕船 -6 · 疲劳 -4，共 1 次。捂在胃上，晃也没那么难受。',
    quip: '暖乎乎一团贴在肚子上，海浪都温柔了半度。',
  },
  {
    id: 'sea_band', name: '腕式晕船环', icon: '⭕', cost: 40, kind: 'passive', tag: '平衡 · 被动',
    category: 'emergency', weight: 0.06, basic: false,
    desc: '每次动作结算后晕船额外少 1 点（不低于 0）；按内关穴的物理止吐。',
    quip: '腕上一圈，晃成秋千也能稳住表情。',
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
    id: 's1_radio_ktv', who: 'chiefEngineer', beats: ['shift1'], priority: 1, tag: '对讲机', title: '串台了',
    text: '对讲机突然切进隔壁船：有人在唱《爱如火》，还破音了。老轨默默把音量拧小。',
    reply: '回个 1', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_group_1', who: 'captain', beats: ['shift1'], priority: 1, tag: '船讯群', title: '收到请回复',
    text: '岸基调度：收到请回复。全船秒回 26 个“1”，船长回了一个“。”',
    reply: '跟队形', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_hat', who: 'bosun', beats: ['shift1'], priority: 1, tag: '甲板', title: '帽子贴纸',
    text: '安全帽上贴的“暴富”被海风吹翻成“暴负”。老周：挺押韵，别撕。',
    reply: '笑一个', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_frost_seed', who: 'chiefEngineer', beats: ['shift1'], priority: 2, when: { seed: 'WX-0414' }, tag: '冷锋', title: '冷锋到货',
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
    id: 'st_qun', who: 'chiefEngineer', beats: ['storm'], priority: 1, tag: '船讯群', title: '吻住，别方',
    text: '老轨在群里打“稳住，别慌”，手一抖发成“吻住，别方”。全船没人敢纠正。',
    reply: '收到', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'st_tug_chat', who: 'chiefMate', beats: ['storm'], priority: 1, tag: '对讲机', title: '拖轮串线',
    text: '拖轮频道突然来一句：“船上还有烤肠吗？”大副：先看舵机，靠港再说。',
    reply: '回个 1', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'st_flipflop', who: 'bosun', beats: ['storm'], priority: 2, when: { seed: 'WX-0417' }, tag: '甲板', title: '拖鞋失踪',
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
    id: 'ho_read', who: 'chiefMate', beats: ['handover'], priority: 1, tag: '船讯群', title: '已读乱回',
    text: '大副发“交接记录拍照发群”。你回“好的老板”，全船沉默，阿岚替你补了句“收到”。',
    reply: '撤回重发', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'ho_heartbeat', who: 'ab', beats: ['handover'], priority: 1, tag: '航海日志', title: '心电图',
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
    id: 'me_melon', who: 'bosun', beats: ['meal'], priority: 1, tag: '餐厅', title: '冬瓜开会',
    text: '今日菜单：冬瓜炖冬瓜，配冬瓜汤。老周：船上伙食的标准是保命，不是享受。',
    reply: '添碗汤', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_lgm', who: 'captain', beats: ['meal'], priority: 1, tag: '餐厅', title: '老干妈失踪',
    text: '餐厅那瓶老干妈又不见了。全船群开始悬赏，船长说：查监控，不查手机功耗。',
    reply: '提供线索', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'me_zip_tie', who: 'ab', beats: ['meal'], priority: 1, tag: '生活区', title: '餐具哲学',
    text: '泡面没有叉子，你用两根扎带夹面。阿岚：还挺专业，像做手术。',
    reply: '骄傲', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_oven_seed', who: 'chiefEngineer', beats: ['meal'], priority: 2, when: { seed: 'WX-0419' }, tag: '机舱', title: '机舱 41℃',
    text: '机舱热到 41℃，老轨发来的语音有气无力：“我没事，就是有点熟。”',
    reply: '送瓶水', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },
  {
    id: 'me_tea', who: 'bosun', beats: ['meal'], priority: 2, when: { hasItem: 'ginger_tea' }, tag: '保温杯', title: '姜茶开光',
    text: '保温杯拧开，姜味飘满生活区。老周探头：分一口？就一口。',
    reply: '不给', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- shift3 20:00-24:00 设备告警 ----
  {
    id: 's3_mishear', who: 'chiefEngineer', beats: ['shift3'], priority: 1, tag: '对讲机', title: '听岔了',
    text: '机舱太吵，老轨喊“排污阀”，你听成“排我”，差点把自己拧了。老轨：先拧阀。',
    reply: '我没事', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's3_checkup', beats: ['shift3'], priority: 1, tag: '体检报告', title: '转氨酶',
    text: '油水分离器 15ppm 报警，像极了体检报告上那个偏高的箭头：不致命，但得管。',
    reply: '管住嘴', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's3_humid_seed', who: 'ab', beats: ['shift3'], priority: 2, when: { seed: 'WX-0508' }, tag: '走廊', title: '回南天',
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
    id: 'n4_splash', who: 'ab', beats: ['night4'], priority: 1, tag: '盥洗区', title: '对讲机进水',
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
    id: 'da_salt', who: 'bosun', beats: ['dawn'], priority: 1, tag: '保养', title: '已读乱回',
    text: '刚刷好的漆被海风糊了一层盐雾，像没发送成功的消息又被退了回来。老周：再刷，别破防。',
    reply: '再刷一遍', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_gull', who: 'bosun', beats: ['dawn'], priority: 1, tag: '甲板', title: '海鸥差评',
    text: '一只海鸥落在刚除锈的护栏上，看了看，留下一条白色差评。老周：别追，追不上。',
    reply: '给差评', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_drill', who: 'bosun', beats: ['dawn'], priority: 1, tag: '全船广播', title: '演习警报',
    text: '突然拉响消防演习警报，老周逐舱点名：“毛巾捂口鼻，别坐电梯。”虽然是演习，脚步还是快了两拍。',
    reply: '已就位', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_shake', who: 'bosun', beats: ['dawn'], priority: 2, when: { minFatigue: 60 }, tag: '身体', title: '手抖成筛子',
    text: '钢丝刷在手里抖成筋膜枪，老周看了一眼：“卡带，先喘口气再刷。”',
    reply: '喘口气', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 2, fatigue: 3 },
  },
  {
    id: 'da_sock', who: 'bosun', beats: ['dawn'], priority: 2, when: { hasItem: 'lucky_sock' }, tag: '显眼包', title: '红袜出圈',
    text: '你弯腰刷漆，露出一截红袜。老周沉默三秒：行，本命年上船，海风都得让路。',
    reply: '本命年', replyMeme: 2, replyEffects: { sanity: 2 }, effects: { meme: 2 },
  },

  // ---- port 04:30 港口窗口 ----
  {
    id: 'po_tug_late', who: 'captain', beats: ['port'], priority: 1, tag: '驾驶台', title: '拖轮马上到',
    text: '拖轮在对讲机里说“马上到”，这句话你 20 分钟前就听过了。船长：先把缆备好，别催。',
    reply: '再等等', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'po_pilot', who: 'chiefMate', beats: ['port'], priority: 1, tag: '引航员', title: '缆绳够吗',
    text: '引航员上船第一句：“缆绳够不够？”大副：“够，比我的睡眠时间富裕。”',
    reply: '够用', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_signal', who: 'captain', beats: ['port'], priority: 1, tag: '码头', title: '信号满格',
    text: '靠港瞬间手机信号满格，全船同时低头，像一场没有口令的集会。船长：先干活，再刷。',
    reply: '就刷一下', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_fx', who: 'chiefEngineer', beats: ['port'], priority: 1, tag: '船讯群', title: '汇率研究',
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
  // ---- v1.12: crew & post cards (41 more; total pool 78). All are ticker
  // posts + one-tap replies; `effects` is only 节目效果 +1 so the balance and
  // legacy WX-0412 baseline numbers never drift; `who` links to roster.js.
  {
    id: 's1_2nd_chart', who: 'secondMate', beats: ['shift1'], priority: 1, tag: '二副', title: '海图更新',
    text: '二副抱着航海通告进来：“昨晚海图改版，航线终点从‘家’改成‘下一个港’。”',
    reply: '收到', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's1_3rd_drill', who: 'thirdMate', beats: ['shift1'], priority: 1, tag: '三副', title: '救生衣点验',
    text: '三副清点救生衣：“少一件，谁拿去当枕头了？”老周看向你，你看向天花板。',
    reply: '不是我', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's1_oiler_dip', who: 'oiler', beats: ['shift1'], priority: 1, tag: '值班机工', title: '量油尺',
    text: '值班机工报油位：“左舱够，右舱悬，量油尺拔出来像刚蘸了墨。”',
    reply: '记上', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 's1_eto_alarm', who: 'eto', beats: ['shift1'], priority: 1, tag: '电机员 ETO', title: '报警合唱团',
    text: '电机员调报警屏：“别慌，这是演习模式。”话音刚落，全船警报一起唱起来。',
    reply: '关小声', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's1_cook_porridge', who: 'cook', beats: ['shift1'], priority: 2, when: { seed: 'WX-0414' }, tag: '大厨', title: '早餐玄学',
    text: '大厨宣布早餐：白粥、馒头、榨菜“按心情排列组合”。老轨说这叫稳定变量。',
    reply: '再来一碗', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },

  // ---- storm ----
  {
    id: 'st_2e_ballast', who: 'secondEngineer', beats: ['storm'], priority: 1, tag: '大管', title: '压载水跳舞',
    text: '大管盯着压载舱液位：“晃吧，晃匀了船就稳。”你听着像在安慰船，也在安慰自己。',
    reply: '稳住', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'st_qm_helm', who: 'qm', beats: ['storm'], priority: 2, when: { minSeasick: 55 }, tag: '舵工', title: '手操舵',
    text: '舵工把舵轮让给你感受两秒：“就两秒，别贪。”你盯着罗经，像在开一台很贵的方向盘。',
    reply: '还给师傅', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'st_carpenter_plug', who: 'carpenter', beats: ['storm'], priority: 1, tag: '木工', title: '木楔子',
    text: '木工拎着木楔子路过：“松了就楔，楔不住就喊我。”大副：这句话适合贴在驾驶台。',
    reply: '记住了', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'st_welder_grind', who: 'welder', beats: ['storm'], priority: 2, when: { seed: 'WX-0417' }, tag: '焊工', title: '焊花四溅',
    text: '焊工在遮蔽处补焊护舷，火花被浪一扑，像给风暴配了免费的烟花。',
    reply: '戴面罩', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'st_humid_2e', who: 'thirdEngineer', beats: ['storm'], priority: 1, tag: '二管', title: '分油机叹气',
    text: '二管盯着分油机：“它在叹气，不是坏了，是提醒我该排渣。”',
    reply: '排一下', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },

  // ---- handover ----
  {
    id: 'ho_2m_noon', who: 'secondMate', beats: ['handover'], priority: 1, tag: '二副', title: '日志接龙',
    text: '二副接航海日志：“上一位写‘海况：正常’，浪在窗外问：你再说一遍？”',
    reply: '如实写', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'ho_3e_log', who: 'thirdEngineer', beats: ['handover'], priority: 1, tag: '二管', title: '机舱日志',
    text: '二管交班只写了一句：“主机活着。”老轨批注：“请补充活着的方式。”',
    reply: '补充', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'ho_4e_oily', who: 'fourthEngineer', beats: ['handover'], priority: 2, when: { maxSanity: 45 }, tag: '三管', title: '三管袖口',
    text: '三管伸手递扳手，袖口比手套还黑。大副：先去洗手，再摸舵机参数。',
    reply: '先洗手', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'ho_ab_tea', who: 'ab', beats: ['handover'], priority: 1, tag: '值班水手', title: '缸子文化',
    text: '阿岚交班前灌满保温杯：“这只缸子见证了三任水手长。”老周：才三任，说明还没坏。',
    reply: '续上', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'ho_eto_check', who: 'eto', beats: ['handover'], priority: 1, tag: '电机员 ETO', title: '交接清单',
    text: '电机员递来一页交接清单，双面打印还有小字备注。大副：行，比简历还详细。',
    reply: '签收', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },

  // ---- meal ----
  {
    id: 'me_cook_noodle', who: 'cook', beats: ['meal'], priority: 1, tag: '大厨', title: '泡面自由',
    text: '大厨把泡面桶摆成一排：“加蛋的叫豪华版，加午餐肉的叫头等舱。”',
    reply: '头等舱', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_steward_mop', who: 'steward', beats: ['meal'], priority: 2, when: { seed: 'WX-0508' }, tag: '大台', title: '大台的拖把',
    text: '大台拖地拐弯像划龙舟，回头喊：“别踩，刚拖的，踩了我就当没看见。”',
    reply: '绕道', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_cadet_engineroom', who: 'cadetEngine', beats: ['meal'], priority: 2, when: { minDay: 25 }, tag: '实习机工', title: '机舱第一课',
    text: '实习机工跟着二管钻机舱：“师傅，这声音正常吗？”二管：“这个声音叫正常。”',
    reply: '听着像', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_cadet_deck_mop', who: 'cadetDeck', beats: ['meal'], priority: 1, tag: '实习水手', title: '甲板实习生',
    text: '两个实习生对着一桶油漆研究谁先开：“你先。”“你先。”老周：合着我带的是两个复读机。',
    reply: '我先', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'me_carpenter_water', who: 'carpenter', beats: ['meal'], priority: 1, tag: '木工', title: '淡水舱读数',
    text: '木工量完淡水舱：“今天够用。”全船松口气，像听到医生说“指标还行”。',
    reply: '干杯', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },

  // ---- shift3 ----
  {
    id: 's3_bosun_glove', who: 'bosun', beats: ['shift3'], priority: 1, tag: '水手长', title: '手套哲学',
    text: '老周从柜底翻出新手套：“新的留给夜班，旧的我戴出感情了。”',
    reply: '感动', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's3_2m_position', who: 'secondMate', beats: ['shift3'], priority: 1, tag: '二副', title: '船位在哪',
    text: '二副报船位，老轨在机舱补了一句：“反正不在家。”全船沉默一秒，然后都笑了。',
    reply: '扎心了', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's3_3m_trend', who: 'thirdEngineer', beats: ['shift3'], priority: 1, tag: '二管', title: '趋势图',
    text: '二管指着温度曲线：“这条线很稳，比我的恋爱曲线稳。”',
    reply: '稳住', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's3_eto_screen', who: 'eto', beats: ['shift3'], priority: 2, when: { seed: 'WX-0419' }, tag: '电机员 ETO', title: '屏幕蓝了',
    text: '电机员盯了监控屏三秒，屏幕自己好了。他淡定地说：“它怕我。”',
    reply: '信了', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 's3_steward_dishes', who: 'steward', beats: ['shift3'], priority: 1, tag: '大台', title: '夜宵窗口',
    text: '大台隔着门喊：“夜宵就一锅面，晚了只剩汤！”全船脚步突然整齐了。',
    reply: '冲', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },

  // ---- night4 ----
  {
    id: 'n4_4e_patrol', who: 'fourthEngineer', beats: ['night4'], priority: 1, tag: '三管', title: '夜班机舱巡礼',
    text: '三管打着手电巡机舱，声音从左舷绕到右舷，最后从背后冒出来：“还没睡？”',
    reply: '没睡', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'n4_ab_whistle', who: 'qm', beats: ['night4'], priority: 1, tag: '舵工', title: '水流声',
    text: '舵工说夜航要听水流，你看了一眼黑漆漆的海面，觉得它也在听你。',
    reply: '听海', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'n4_2e_boiler', who: 'secondEngineer', beats: ['night4'], priority: 1, tag: '大管', title: '锅炉的呼吸',
    text: '大管查完辅锅炉回来：“它喘得很均匀。”你决定今晚不多想这句话。',
    reply: '很好', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'n4_eto_night', who: 'eto', beats: ['night4'], priority: 1, tag: '电机员 ETO', title: '备用灯',
    text: '电机员半夜换走廊灯，顺手贴了张便签：“这个开关脾气好，轻按。”',
    reply: '轻按', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'n4_carpenter_dolphin', who: 'carpenter', beats: ['night4'], priority: 2, when: { minFatigue: 65 }, tag: '木工', title: '木工不睡',
    text: '木工蹲在甲板修一个松动的箱脚：“修完这个就睡。”你听着像你上周立的 flag。',
    reply: '早点睡', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },

  // ---- dawn ----
  {
    id: 'da_2e_paint', who: 'secondEngineer', beats: ['dawn'], priority: 1, tag: '大管', title: '机舱也要面子',
    text: '大管给机舱地板上漆，边刷边说：“给人看的是甲板，给自己看的是机舱。”',
    reply: '讲究', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_3m_lifeboat', who: 'thirdMate', beats: ['dawn'], priority: 1, tag: '三副', title: '救生艇检查',
    text: '三副给救生艇做检查保养，老周路过：“这艇比咱仨都精神。”',
    reply: '精神', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_cook_sunrise', who: 'cook', beats: ['dawn'], priority: 1, tag: '大厨', title: '凌晨四点的粥',
    text: '大厨五点半就起来熬粥：“海上日出免费，葱花要加钱。”',
    reply: '加一把', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_ab_rust', who: 'ab', beats: ['dawn'], priority: 1, tag: '值班水手', title: '打磨等级',
    text: '阿岚打磨护栏，随手画了个笑脸：“锈可以磨，心情不能生锈。”老周：别画，快磨。',
    reply: '磨', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_cadet_eng_bt', who: 'cadetEngine', beats: ['dawn'], priority: 2, when: { minFatigue: 55 }, tag: '实习机工', title: '机舱值日',
    text: '实习机工收拾工具盘，发现少了一把扳手，最后在自己口袋里找到。',
    reply: '笑死', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'da_cadet_deck_brush', who: 'cadetDeck', beats: ['dawn'], priority: 1, tag: '实习水手', title: '卡带的手速',
    text: '实习水手刷完一段护栏，兴奋地喊老周来看。老周看了三秒：“嗯，刷了。”',
    reply: '再刷一段', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },

  // ---- port ----
  {
    id: 'po_steward_signal', who: 'steward', beats: ['port'], priority: 1, tag: '大台', title: '靠港第一杯',
    text: '大台端来靠港后的第一杯热茶：“港在窗外，先别急着跑，缆还没系完。”',
    reply: '先系缆', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_carpenter_mooring', who: 'carpenter', beats: ['port'], priority: 1, tag: '木工', title: '缆桩检查',
    text: '木工拍了拍缆桩：“这木头得先看，别一靠岸就出洋相。”',
    reply: '看过', replyMeme: 1, replyEffects: { sanity: 1 }, effects: { meme: 1 },
  },
  {
    id: 'po_2m_leaving', who: 'secondMate', beats: ['port'], priority: 2, when: { seed: 'WX-0503' }, tag: '二副', title: '离港申请',
    text: '二副准备离港报文，嘴里念念有词：“时间、泊位、引航员，一个都不能少。”',
    reply: '齐了', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_eto_shore', who: 'eto', beats: ['port'], priority: 1, tag: '电机员 ETO', title: '岸电切换',
    text: '电机员切岸电前深吸一口气：“切好了是仪式，切不好是节目。”',
    reply: '别有节目', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
  },
  {
    id: 'po_welder_after', who: 'welder', beats: ['port'], priority: 1, tag: '焊工', title: '收工面罩',
    text: '焊工收起面罩：“这趟就补了个护舷，下回有事还找我，别找铁皮。”',
    reply: '找你', replyMeme: 1, replyEffects: { sanity: 2 }, effects: { meme: 1 },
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
