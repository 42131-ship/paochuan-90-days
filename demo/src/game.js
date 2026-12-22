// Pure P0 vertical-slice rules. No DOM / WebGL dependencies so it can be
// exercised with plain Node.

export const INITIAL_STATS = Object.freeze({ fatigue: 42, seasick: 38, sanity: 72 });
export const VOYAGE_META = Object.freeze({
  seed: 'WX-0412',
  shipName: '跑船90天号',
  day: 23,
  totalDays: 90,
  daysRemaining: 67,
  lostContactDays: 4,
  baseSalary: 6200,
});

export const BEATS = [
  {
    id: 'shift1', badge: '04:00–08:00 班', title: '风暴夜值班', duration: 16, eventAt: 0.7,
    scene: 'bridge', event: 'storm_cargo',
    intro: '老轨：雾大，盯紧仪表。先跟我值一班。',
  },
  {
    id: 'storm', badge: '风暴窗口 · 06:10', title: '全船强制协作', duration: 13, eventAt: 0.55,
    scene: 'bridge', event: 'storm_blackout',
    intro: '广播：横摇 12°，风暴窗口已开启。',
  },
  {
    id: 'handover', badge: '08:00 交接班', title: '航海日志', duration: 12, eventAt: 0.5,
    scene: 'bridge', event: 'handover_log',
    intro: '交班时间到。老轨把航海日志推到你面前。',
  },
  {
    id: 'meal', badge: '用餐窗口 · 09:00', title: '十分钟喘息', duration: 12, eventAt: 0.5,
    scene: 'bridge', event: 'meal_break',
    intro: '广播：风小了一点。去喘口气吧。',
  },
  {
    id: 'shift3', badge: '20:00–24:00 班', title: '设备告警', duration: 13, eventAt: 0.55,
    scene: 'bridge', event: 'device_help',
    intro: '广播：油水分离器 15ppm 报警，已持续 2 班次。',
  },
  {
    id: 'night4', badge: '00:00–04:00 夜班', title: '眼皮打架', duration: 12, eventAt: 0.5,
    scene: 'bridge', event: 'night_coffee',
    intro: '广播：最后一班，值班的人别让眼皮先下班。',
  },
  {
    id: 'dawn', badge: '04:00 风暴余波', title: '第 23 天', duration: 12, eventAt: 0.5,
    scene: 'bridge', event: 'fresh_vegetables',
    intro: '广播：第 23 天未靠港。新鲜蔬菜库存见底。',
  },
  {
    id: 'port', badge: '港口窗口 · 04:30', title: '离泊倒计时', duration: 12, eventAt: 0.5,
    scene: 'ship', event: 'port_mooring',
    intro: '引航员已就位，拖轮在左舷待命。',
  },
];

export const EVENTS = {
  storm_cargo: {
    id: 'storm_cargo', tag: 'L1 两难 · 风暴夜', title: '甲板上的箱子开始跳了',
    body: '白毛风把船摇到 12°。对讲机里大副在喊人，可你只是今天的实习水手。',
    options: [
      {
        id: 'A', label: '冲去甲板固定货物', hint: '体温↓ · 晕船↑ · 船况保住',
        effects: { fatigue: 12, seasick: 10, sanity: -4, assessment: 1, hidden: { hull: 12, temp: -8 } },
        broadcast: '大副：绑扎带拉紧！……行，你小子没掉链子。',
      },
      {
        id: 'B', label: '留在驾驶台报告', hint: '考核− · 船况↓ · 腿还软',
        effects: { fatigue: 4, seasick: 2, sanity: -6, assessment: -1, hidden: { hull: -10 } },
        broadcast: '老轨：你报告得倒是快，箱子替你把船况摔掉了一截。',
      },
    ],
  },
  storm_blackout: {
    id: 'storm_blackout', tag: '风暴窗口 · 突发', title: '探照灯抽了一下，仪表盘全暗',
    body: '船体猛地一歪，咖啡杯先下班了。驾驶台只剩应急灯在闪。',
    options: [
      {
        id: 'A', label: '切应急电，先稳舵', hint: '心理− · 稳住船况',
        effects: { fatigue: 5, seasick: 4, sanity: -5, assessment: 1, hidden: { hull: 4 } },
        broadcast: '你：应急电已上，航向 180 稳住了！',
      },
      {
        id: 'B', label: '摸黑硬顶这一班', hint: '疲劳↑ · 晕船↑',
        effects: { fatigue: 10, seasick: 8, sanity: -7, assessment: -1, hidden: { hull: -6 } },
        broadcast: '广播：能见度不足，驾驶台请注意瞭望。',
      },
    ],
  },
  handover_log: {
    id: 'handover_log', tag: 'L1 值班判断 · 交接班', title: '“一切正常”四个字最好写',
    body: '航海日志摊在面前。偏航和油水分离器的橙灯，都还不算致命。',
    options: [
      {
        id: 'A', label: '如实写下，再口头交接', hint: '考核+ · 老轨多看你一眼',
        effects: { fatigue: 2, seasick: 0, sanity: 2, assessment: 1, hidden: { rating: 1 } },
        broadcast: '老轨：字写得歪，事儿记得全。行。',
      },
      {
        id: 'B', label: '只写“一切正常”交差', hint: '考核− · 省事但心虚',
        effects: { fatigue: -1, seasick: 0, sanity: -4, assessment: -1, hidden: { rating: -1 } },
        broadcast: '老轨：日志糊弄过去，下一班就得替你擦屁股。',
      },
    ],
  },
  meal_break: {
    id: 'meal_break', tag: '用餐窗口 · 09:00', title: '难得风小了一点，去哪儿喘口气？',
    body: '豆芽盆在桌边晃，泡面罐头在柜子里响。你可以选一个地方待一会儿。',
    options: [
      {
        id: 'A', label: '回宿舍看一眼家人照片', hint: '疲劳↓ · 心理↑ · 去宿舍',
        effects: { fatigue: -10, seasick: 0, sanity: 8, assessment: 0, scene: 'cabin' },
        broadcast: '照片里的人在笑。你忽然觉得这趟还能跑。',
      },
      {
        id: 'B', label: '去走廊吹吹风', hint: '晕船↓ · 心理↑ · 去走廊',
        effects: { fatigue: -3, seasick: -9, sanity: 4, assessment: 0, scene: 'corridor' },
        broadcast: '走廊的灯一闪一闪，海腥味总算没那么顶了。',
      },
    ],
  },
  night_coffee: {
    id: 'night_coffee', tag: 'L1 生活判断 · 夜班', title: '最后一班，眼皮比船还沉',
    body: '第三杯速溶咖啡在柜子里招手。走廊尽头有冷水，也有十分钟风。',
    options: [
      {
        id: 'A', label: '去走廊冷水洗把脸', hint: '疲劳↓ · 心理↑',
        effects: { fatigue: -6, seasick: 0, sanity: 3, assessment: 0 },
        broadcast: '冷水一激灵，走廊的灯都精神了。',
      },
      {
        id: 'B', label: '再来一杯浓咖啡硬顶', hint: '疲劳↓↓ · 心理− · 心跳加速',
        effects: { fatigue: -10, seasick: 1, sanity: -5, assessment: 0 },
        broadcast: '老轨：少喝点，别把心口喝得比主机还响。',
      },
    ],
  },
  fresh_vegetables: {
    id: 'fresh_vegetables', tag: 'L1 生活判断 · 第 23 天', title: '豆芽盆里只剩最后一把绿',
    body: '二十三天没靠港。大厨说晚饭缺一口青菜，你柜子里还藏着最后一把豆芽。',
    options: [
      {
        id: 'A', label: '端给大厨，全船加一勺汤', hint: '心理↑ · 考核+ · 全船好感',
        effects: { fatigue: 0, seasick: 0, sanity: 5, assessment: 1, hidden: { rating: 1 } },
        broadcast: '大厨：好家伙，这盆豆芽比工资条还暖。',
      },
      {
        id: 'B', label: '藏回柜子，自己偷偷吃', hint: '心理− · 考核− · 别让人看见',
        effects: { fatigue: 2, seasick: 0, sanity: -3, assessment: -1, hidden: { rating: -1 } },
        broadcast: '老轨：柜子里的豆芽味，全船都闻见了。',
      },
    ],
  },
  device_help: {
    id: 'device_help', tag: '设备告警 · 已持续 2 班次', title: '油水分离器 15ppm 报警',
    body: '橙灯亮了两个班次。老轨说过：这阀你别硬拧，先喊我。',
    options: [
      {
        id: 'A', label: '发 type:help 呼叫老轨', hint: '考核+ · 老轨在场',
        effects: { fatigue: 2, seasick: 2, sanity: 3, assessment: 1, hidden: { alert: -1 } },
        broadcast: '老轨：你可算喊人了。先关出海阀，我来。',
      },
      {
        id: 'B', label: '自己硬扛到靠港', hint: '船况↓ · 公司评级− · 全船压力',
        effects: { fatigue: 8, seasick: 4, sanity: -8, assessment: -1, hidden: { hull: -8, alert: 1, rating: -1 } },
        broadcast: '老轨：这活儿我上航次就说过。',
      },
    ],
  },
  port_mooring: {
    id: 'port_mooring', tag: 'L4 港口窗口 · 04:30 倒计时', title: '单绑→解缆，船尾在催',
    body: '拖轮的汽笛响了。缆绳一圈圈吃劲，码头就在舷侧。',
    options: [
      {
        id: 'A', label: '按顺序逐根解缆，报告驾驶台', hint: '进度稳 · 考核+',
        effects: { fatigue: 6, seasick: 1, sanity: 2, assessment: 1 },
        broadcast: '三副：船尾解缆完毕，单绑正常。',
      },
      {
        id: 'B', label: '抄起一根就急着松', hint: '进度快 · 老水手告诫',
        effects: { fatigue: 5, seasick: 2, sanity: -3, assessment: -1, hidden: { hull: -3 } },
        broadcast: '水手长：别站缆圈里！急什么，海又不会跑。',
      },
    ],
  },
};

const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));
const clone = (v) => JSON.parse(JSON.stringify(v));

export class GameSession {
  constructor() {
    this.stats = { ...INITIAL_STATS };
    this.peaks = { fatigue: this.stats.fatigue, seasick: this.stats.seasick, sanityMin: this.stats.sanity };
    this.hidden = { hull: 76, temp: 72, alert: 1, rating: 0 };
    this.assessment = 0;
    this.beats = clone(BEATS);
    this.beatIndex = 0;
    this.beatElapsed = 0;
    this.eventShown = false;
    this.eventOpen = false;
    this.finished = false;
    this.choices = [];
    this.sceneOverride = null;
    this.lastOutcome = null;
    this.summary = null;
    this._startBeat(0);
  }

  get beat() { return this.beats[this.beatIndex]; }
  get currentEvent() { return EVENTS[this.beat.event]; }
  get progress() { return clamp(this.beatElapsed / this.beat.duration, 0, 1); }
  get scene() {
    if (this.sceneOverride) return this.sceneOverride;
    const beat = this.beat;
    // The port beat uses the full-ship hero view; gallery naming stays separate.
    return beat.scene;
  }
  get timeLabel() {
    const beat = this.beat;
    if (beat.id === 'port') return '港口窗口 · 离泊倒计时 04:30';
    return beat.badge;
  }

  _startBeat(index) {
    this.beatIndex = index;
    this.beatElapsed = 0;
    this.eventShown = false;
    this.eventOpen = false;
    this.sceneOverride = null;
    this.lastOutcome = null;
    this.broadcast = this.beat.intro;
  }

  tick(dt) {
    if (this.finished || this.eventOpen) return;
    const step = Math.min(Math.max(dt, 0), 0.25);
    this.beatElapsed += step;
    if (!this.eventShown && this.beatElapsed >= this.beat.eventAt) {
      this.eventShown = true;
      this.eventOpen = true;
    }
    if (!this.eventOpen && this.beatElapsed >= this.beat.duration) this._finishBeat();
  }

  skip() {
    if (this.finished || this.eventOpen) return;
    if (!this.eventShown) {
      this.beatElapsed = Math.max(this.beatElapsed, this.beat.eventAt);
      this.eventShown = true;
      this.eventOpen = true;
      return;
    }
    this._finishBeat();
  }

  choose(optionId) {
    if (!this.eventOpen) return null;
    const ev = this.currentEvent;
    const opt = ev.options.find((o) => o.id === optionId);
    if (!opt) return null;
    const e = opt.effects;
    this.stats.fatigue = clamp(this.stats.fatigue + (e.fatigue || 0));
    this.stats.seasick = clamp(this.stats.seasick + (e.seasick || 0));
    this.stats.sanity = clamp(this.stats.sanity + (e.sanity || 0));
    this.assessment += e.assessment || 0;
    if (e.hidden) {
      for (const [k, v] of Object.entries(e.hidden)) {
        if (k in this.hidden) this.hidden[k] = clamp(this.hidden[k] + v, -5, 130);
      }
    }
    this.peaks.fatigue = Math.max(this.peaks.fatigue, this.stats.fatigue);
    this.peaks.seasick = Math.max(this.peaks.seasick, this.stats.seasick);
    this.peaks.sanityMin = Math.min(this.peaks.sanityMin, this.stats.sanity);
    this.choices.push({ beat: this.beat.id, event: ev.id, option: opt.id, label: opt.label });
    this.broadcast = opt.broadcast;
    this.lastOutcome = { eventId: ev.id, option: opt.id, label: opt.label, hint: opt.hint, broadcast: opt.broadcast };
    this.sceneOverride = e.scene || null;
    this.eventOpen = false;
    return this.lastOutcome;
  }

  _finishBeat() {
    if (this.beatIndex >= this.beats.length - 1) {
      this._finalize();
      return;
    }
    this._startBeat(this.beatIndex + 1);
  }

  _finalize() {
    this.finished = true;
    const passed = this.assessment >= 1;
    const salary = VOYAGE_META.baseSalary + this.assessment * 180;
    let verdict;
    if (this.assessment >= 3) verdict = '老轨：行啊，卡带。下趟还带你。';
    else if (passed) verdict = '海只是这趟先放过了你。';
    else verdict = '老轨：这趟不亏，下次记得先喊人。';
    this.summary = {
      seed: VOYAGE_META.seed,
      day: VOYAGE_META.day,
      totalDays: VOYAGE_META.totalDays,
      daysRemaining: VOYAGE_META.daysRemaining,
      lostContactDays: VOYAGE_META.lostContactDays,
      fatiguePeak: Math.round(this.peaks.fatigue),
      seasickPeak: Math.round(this.peaks.seasick),
      sanityMin: Math.round(this.peaks.sanityMin),
      assessment: this.assessment,
      passed,
      assessmentLabel: passed ? '通过' : '待改进 · 软重来',
      salary,
      baseSalary: VOYAGE_META.baseSalary,
      bonus: salary - VOYAGE_META.baseSalary,
      verdict,
      choices: clone(this.choices),
      crew: ['你 · 实习水手', '老轨 · 带教', '大副 · 甲板', '阿岚 · 值班水手', '老周 · 水手长'],
      shipName: VOYAGE_META.shipName,
    };
  }
}
