// Pure P0 vertical-slice rules. No DOM / WebGL dependencies so it can be
// exercised with plain Node.
//
// Design correction (2026-12-22 evening): incidents are NOT A/B dilemmas.
// A beat raises an on-site alert; the player must physically complete the
// matching action in src/actions.js. Only then does resolveTask() write stats,
// assessment and the work log. There is no option button that bypasses work.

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
    id: 'shift1', badge: '04:00–08:00 班', title: '风暴夜值班', duration: 14, alertAt: 0.5,
    scene: 'bridge', task: 'lash_cargo',
    intro: '老轨：雾大，盯紧仪表。先跟我值一班。',
  },
  {
    id: 'storm', badge: '风暴窗口 · 06:10', title: '全船强制协作', duration: 12, alertAt: 0.5,
    scene: 'bridge', task: 'emergency_steer',
    intro: '广播：横摇 12°，风暴窗口已开启。',
  },
  {
    id: 'handover', badge: '08:00 交接班', title: '航海日志', duration: 11, alertAt: 0.45,
    scene: 'bridge', task: 'handover_stamp',
    intro: '交班时间到。老轨把航海日志推到你面前。',
  },
  {
    id: 'meal', badge: '用餐窗口 · 09:00', title: '十分钟喘息', duration: 11, alertAt: 0.4,
    scene: 'cabin', task: 'meal_pour',
    intro: '广播：风小了一点。回宿舍泡碗热的，喘口气。',
  },
  {
    id: 'shift3', badge: '20:00–24:00 班', title: '设备告警', duration: 12, alertAt: 0.5,
    scene: 'bridge', task: 'separator_valve',
    intro: '广播：油水分离器 15ppm 报警，已持续 2 班次。',
  },
  {
    id: 'night4', badge: '00:00–04:00 夜班', title: '眼皮打架', duration: 11, alertAt: 0.4,
    scene: 'corridor', task: 'wash_face',
    intro: '广播：最后一班，值班的人别让眼皮先下班。',
  },
  {
    id: 'dawn', badge: '04:00 风暴余波', title: '第 23 天 · 保养', duration: 12, alertAt: 0.45,
    scene: 'corridor', task: 'rust_paint',
    intro: '广播：风暴过后，走廊护栏底板锈了一片。趁天亮收拾它。',
  },
  {
    id: 'port', badge: '港口窗口 · 04:30', title: '离泊倒计时', duration: 12, alertAt: 0.4,
    scene: 'ship', task: 'port_horn',
    intro: '引航员已就位，拖轮在左舷待命。',
  },
];

// Every task is an actual manual action. quality = 'good' when the gesture is
// completed cleanly; 'rough' still requires full completion but is graded down.
export const TASKS = {
  lash_cargo: {
    id: 'lash_cargo', action: 'lashing', variant: 'cargo', renderer: '3d',
    tag: 'L1 风暴抢修', title: '甲板货箱松动', need: '去甲板绑扎加固', alertLine: '横摇 12°，2 号箱开始跳了！',
    coach: '绑扎不是点一下就好：把绑带拖过三个受力导环，再按住棘轮左右拉紧。',
    steps: ['按住带扣，把绑带依次拖过 3 个导环', '按住棘轮手柄左右往复拉紧，直到张力满格'],
    hint: '货箱还在晃——张力越高，它越稳。',
    actionLabel: '绑扎加固 · 甲板货箱',
    good: {
      effects: { fatigue: 9, seasick: 4, sanity: 1, assessment: 1, hidden: { hull: 8 } },
      broadcast: '大副：绑带吃上劲了！货箱稳了，干得漂亮。',
    },
    rough: {
      effects: { fatigue: 12, seasick: 6, sanity: -2, assessment: 0, hidden: { hull: 3 } },
      broadcast: '大副：绑是绑上了，松紧不太匀。再练练手。',
    },
  },
  emergency_steer: {
    id: 'emergency_steer', action: 'wheel', variant: 'steering', renderer: '3d',
    tag: 'L2 全船告警', title: '应急舵机失压', need: '转动手轮，建立应急油压', alertLine: '舵机压力掉了，驾驶台失稳！',
    coach: '手指按住手轮外圈，沿圆周顺时针转动，把应急油压打回来。',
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
    id: 'handover_stamp', action: 'stamp', variant: 'log',
    tag: 'L1 交接班', title: '航海日志待签章', need: '核对航次，在签名线上盖章', alertLine: '交班时间到，老轨把日志推了过来。',
    coach: '拿起船长章，对准签名线中央，松手盖下。',
    steps: ['按住铜章拿起', '拖到签名线中央，松手盖正'],
    hint: '章要盖在签名线上，别盖歪，也别连盖几次。',
    actionLabel: '交接班 · 核对并盖日志章',
    good: {
      effects: { fatigue: 2, seasick: 0, sanity: 2, assessment: 1, hidden: { rating: 1 } },
      broadcast: '老轨：章盖得端正。交班清楚，下一班好接。',
    },
    rough: {
      effects: { fatigue: 3, seasick: 0, sanity: 0, assessment: 0, hidden: { rating: 0 } },
      broadcast: '老轨：章歪了点，事交清了就行。',
    },
  },
  meal_pour: {
    id: 'meal_pour', action: 'hold', variant: 'pour',
    tag: '用餐窗口 · 09:00', title: '泡碗热汤面', need: '按住水壶，往泡面杯里注水', alertLine: '风小了，肚子里先叫了一声。',
    coach: '按住水壶把手别松，等热水注到刻度线。',
    steps: ['按住水壶', '持续注水到满杯，别中途松手'],
    hint: '松手水就停，面条也会硬。',
    actionLabel: '用餐窗口 · 注水泡面',
    good: {
      effects: { fatigue: -10, seasick: -2, sanity: 6, assessment: 0 },
      broadcast: '热汤面下肚，胃里暖了，人也缓过来了。',
    },
    rough: {
      effects: { fatigue: -4, seasick: 0, sanity: 2, assessment: 0 },
      broadcast: '面泡得有点硬，好歹垫了垫肚子。',
    },
  },
  separator_valve: {
    id: 'separator_valve', action: 'wheel', variant: 'separator', renderer: '3d',
    tag: 'L2 设备告警', title: '油水分离器 15ppm 报警', need: '旋开排污阀，把油水排净', alertLine: '橙灯亮了两个班次，报警声一直在催。',
    coach: '老轨在旁边看着：握住红色排污阀手轮，顺时针旋开 1.5 圈。',
    steps: ['按住排污阀手轮外圈', '顺时针转满 1.5 圈，等压力回落'],
    hint: '稳住节奏，别把手轮来回拧。',
    actionLabel: '设备排故 · 油水分离器排污阀',
    good: {
      effects: { fatigue: 5, seasick: 2, sanity: 1, assessment: 1, hidden: { hull: 2, alert: -1 } },
      broadcast: '老轨：排污阀关得稳，15ppm 报警落了。',
    },
    rough: {
      effects: { fatigue: 7, seasick: 3, sanity: -1, assessment: 0, hidden: { hull: 1 } },
      broadcast: '老轨：报警落了，不过手轮回得急，下次稳一点。',
    },
  },
  wash_face: {
    id: 'wash_face', action: 'hold', variant: 'wash',
    tag: 'L1 夜班状态', title: '眼皮比船还沉', need: '按住冷水阀，洗把脸', alertLine: '眼皮开始打架，走廊尽头有冷水。',
    coach: '按住红色冷水阀别松，等水把困意冲走。',
    steps: ['按住冷水阀', '持续冲 1.6 秒，别松手'],
    hint: '水声起来就别停，停了更困。',
    actionLabel: '夜班提神 · 冷水阀冲脸',
    good: {
      effects: { fatigue: -8, seasick: -1, sanity: 4, assessment: 0 },
      broadcast: '冷水一激灵，最后一班的眼睛睁开了。',
    },
    rough: {
      effects: { fatigue: -3, seasick: 0, sanity: 1, assessment: 0 },
      broadcast: '水溅了一身，困意还在眼皮上打转。',
    },
  },
  rust_paint: {
    id: 'rust_paint', action: 'maintenance', variant: 'rail', renderer: '3d',
    tag: 'L1 维护保养', title: '护栏底板锈蚀掉漆', need: '先除锈，再刷漆', alertLine: '风暴过后，栏杆底板锈了一片，趁天亮快处理。',
    coach: '两步都别省：先用钢丝刷来回刷掉锈斑，锈净了再换漆刷，把新漆刷匀。',
    steps: ['钢丝刷来回刷：锈层擦掉露亮钢，覆盖到 94%', '换漆刷拖过底板：湿亮新漆覆盖到 94%'],
    hint: '脏了就刷脏的地方；刷干净再上漆，别在完好的地方空蹭。',
    actionLabel: '除锈刷漆 · 走廊护栏底板',
    good: {
      effects: { fatigue: 8, seasick: 2, sanity: 3, assessment: 1, hidden: { hull: 4 } },
      broadcast: '大副：锈除净了，新漆也匀。船就得这么养！',
    },
    rough: {
      effects: { fatigue: 10, seasick: 3, sanity: 1, assessment: 0, hidden: { hull: 2 } },
      broadcast: '大副：锈掉了，漆面厚薄不一，下次手稳一点。',
    },
  },
  port_horn: {
    id: 'port_horn', action: 'hold', variant: 'horn',
    tag: 'L4 港口窗口 · 04:30 倒计时', title: '离泊前鸣笛', need: '按住汽笛拉绳，长鸣一声', alertLine: '拖轮在等信号，船尾在催。',
    coach: '握住铜汽笛的拉环别松，拉响一声长笛再松手。',
    steps: ['按住汽笛拉环', '稳住拉满，听汽笛响起再松手'],
    hint: '短促点按只会断断续续，稳住一口气拉响。',
    actionLabel: '港口离泊 · 拉响长笛',
    good: {
      effects: { fatigue: 3, seasick: 1, sanity: 3, assessment: 1 },
      broadcast: '汽笛长鸣，离泊！老轨朝你竖了个大拇指。',
    },
    rough: {
      effects: { fatigue: 4, seasick: 2, sanity: 1, assessment: 0 },
      broadcast: '汽笛断断续续，好歹响了。码头在催了。',
    },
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
    if (this.beat.id === 'port') return '港口窗口 · 离泊倒计时 04:30';
    return this.beat.badge;
  }

  _startBeat(index) {
    this.beatIndex = index;
    this.beatElapsed = 0;
    this.taskShown = false;
    this.taskActive = false;
    this.taskResolved = false;
    this.lastOutcome = null;
    this.broadcast = this.beat.intro;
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
    const e = res.effects;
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
    const entry = {
      beat: this.beat.id, taskId: task.id, action: task.action, variant: task.variant || '',
      quality: q, good: q === 'good', label: task.actionLabel, title: task.title,
    };
    this.actions.push(entry);
    this.broadcast = res.broadcast;
    this.lastOutcome = {
      taskId: task.id, quality: q, good: q === 'good', label: task.actionLabel,
      title: task.title, broadcast: res.broadcast, entry,
    };
    this.taskActive = false;
    this.taskResolved = true;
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
    if (this.assessment >= 5) verdict = '老轨：行啊，卡带。下趟还带你。';
    else if (passed) verdict = '老轨：活儿都上手了。手再稳些，下趟更漂亮。';
    else verdict = '海只是这趟先放过了你。';
    const goodCount = this.actions.filter((a) => a.good).length;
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
      actions: clone(this.actions),
      goodCount,
      crew: ['你 · 实习水手', '老轨 · 带教', '大副 · 甲板', '阿岚 · 值班水手', '老周 · 水手长'],
      shipName: VOYAGE_META.shipName,
    };
  }
}
