import assert from 'node:assert/strict';
import { GameSession, TASKS, BEATS, INITIAL_STATS, ROLES, CREW_SCHEDULE, STAT_RULES, statWarnings, statCriticalReason } from '../src/game.js';

function playRun(qualityFor) {
  const s = new GameSession();
  let guard = 0;
  while (!s.finished && guard++ < 4000) {
    if (s.taskActive) {
      // While a hands-on task is pending, the shift clock must stay frozen and
      // skip() must never bypass the manual work.
      const frozen = s.beatElapsed;
      s.tick(0.5);
      assert.equal(s.beatElapsed, frozen, 'shift clock paused while manual task pending');
      assert.equal(s.skip(), false, 'skip cannot bypass a pending manual action');
      const q = qualityFor(s.currentTask, s.actions.length);
      const before = { ...s.stats };
      const out = s.resolveTask(q);
      assert.ok(out, 'completed action must resolve');
      assert.equal(s.taskActive, false, 'task closes only after real completion');
      assert.equal(s.taskResolved, true);
      assert.ok(out.entry.label.length > 2);
      void before;
      // Work is necessary, but after resolving it the next shift can be entered.
      s.skip();
    } else {
      s.tick(0.1);
    }
  }
  assert.ok(s.finished, 'run must finish');
  return s;
}

// Static rules: events are alerts for real work, never A/B option lists.
assert.equal(BEATS.length, 8);
assert.equal(Object.keys(TASKS).length, 8);
for (const task of Object.values(TASKS)) {
  assert.equal(task.options, undefined, 'no multiple-choice options on a task');
  assert.ok(['lashing', 'wheel', 'stamp', 'hold', 'maintenance'].includes(task.action));
  assert.ok(task.good && task.rough && task.good.broadcast && task.rough.broadcast);
}
assert.equal(new Set(Object.values(TASKS).map((t) => t.action)).size, 5, 'five distinct gesture engines');
assert.ok(TASKS.lash_cargo.action === 'lashing');
assert.ok(TASKS.rust_paint.action === 'maintenance');
const rustPaintSteps = TASKS.rust_paint.steps.join('|');
assert.match(rustPaintSteps, /钢丝刷.*锈/);
assert.match(rustPaintSteps, /漆刷|刷漆|新漆/);
assert.match(TASKS.lash_cargo.steps.join('|'), /导环/);
assert.match(TASKS.lash_cargo.steps.join('|'), /拉紧/);
assert.equal(TASKS.lash_cargo.renderer, '3d', 'lashing uses Sculta 3D workstation');
assert.equal(TASKS.rust_paint.renderer, '3d', 'rust→paint uses Sculta 3D panel + tools');
assert.equal(TASKS.emergency_steer.renderer, '3d', 'emergency steering uses Sculta 3D wheel console');
assert.equal(TASKS.separator_valve.renderer, '3d', 'purifier valve uses Sculta 3D wheel cabinet');
assert.equal(TASKS.handover_stamp.renderer, '3d', 'handover log stamp uses Sculta 3D desk workstation');
assert.equal(TASKS.meal_pour.renderer, '3d', 'noodle pour uses Sculta 3D meal table');
assert.equal(TASKS.wash_face.renderer, '3d', 'cold-water wash uses Sculta 3D wash bay');
assert.equal(TASKS.port_horn.renderer, '3d', 'departure horn uses Sculta 3D bridge-wing horn station');
assert.equal(Object.values(TASKS).filter((t) => t.renderer === '3d').length, 8);
assert.equal(Object.values(TASKS).filter((t) => t.renderer !== '3d').length, 0);

// v0.7 role/duty registry: every named person has explicit duties + authority;
// every task has a valid responsibility chain or is explicitly personal rest.
const roleIds = ['intern', 'chiefEngineer', 'chiefMate', 'bosun', 'ratedSeafarer', 'captain'];
assert.deepEqual(Object.keys(ROLES), roleIds, 'six named crew roles');
assert.equal(ROLES.intern.title, '实习水手');
assert.equal(ROLES.ratedSeafarer.title, '值班水手', '阿岚 is the rated seafarer, never the intern');
assert.equal(ROLES.chiefEngineer.title, '轮机长');
assert.equal(ROLES.chiefMate.title, '大副 · 甲板部负责人');
assert.equal(ROLES.bosun.title, '水手长');
assert.equal(ROLES.captain.title, '船长 · 全船总指挥');
for (const id of roleIds) {
  const r = ROLES[id];
  assert.ok(r.name && r.short && r.department && r.badge && r.color, `${id} identity fields`);
  assert.ok(Array.isArray(r.duties) && r.duties.length >= 3, `${id} has explicit duties`);
  assert.ok(r.authority && r.authority.length > 10, `${id} has explicit authority boundary`);
  if (r.supervisor) assert.ok(roleIds.includes(r.supervisor), `${id} supervisor is a valid role`);
}
assert.equal(ROLES.captain.supervisor, null);
assert.match(ROLES.intern.authority, /不独立操作.*不持有船长章/);
assert.match(ROLES.bosun.duties.join('|'), /绑扎.*除锈刷漆|绑扎.*保养/s);
assert.match(ROLES.captain.duties.join('|'), /离泊.*口令/);

const roleTasks = ['lash_cargo', 'emergency_steer', 'handover_stamp', 'separator_valve', 'rust_paint', 'port_horn'];
const personalTasks = ['meal_pour', 'wash_face'];
for (const task of Object.values(TASKS)) {
  assert.ok(['role', 'personal'].includes(task.workType), `${task.id} workType`);
  assert.ok(task.department && task.authority, `${task.id} department + authority`);
  assert.equal(task.executor, 'intern', `${task.id} is performed by the intern`);
  if (task.workType === 'role') {
    assert.ok(roleIds.includes(task.dispatcher), `${task.id} dispatcher`);
    assert.ok(roleIds.includes(task.onSite), `${task.id} on-site lead`);
    assert.ok(roleIds.includes(task.verifier), `${task.id} verifier`);
    assert.notEqual(task.verifier, 'intern', 'intern never signs off their own key task');
  } else {
    assert.equal(task.dispatcher, null); assert.equal(task.onSite, null); assert.equal(task.verifier, null);
  }
}
assert.deepEqual(Object.values(TASKS).filter((t) => t.workType === 'role').map((t) => t.id), roleTasks);
assert.deepEqual(Object.values(TASKS).filter((t) => t.workType === 'personal').map((t) => t.id), personalTasks);
assert.deepEqual([TASKS.lash_cargo.dispatcher, TASKS.lash_cargo.onSite, TASKS.lash_cargo.verifier], ['chiefMate', 'bosun', 'chiefMate']);
assert.deepEqual([TASKS.rust_paint.dispatcher, TASKS.rust_paint.onSite, TASKS.rust_paint.verifier], ['chiefMate', 'bosun', 'chiefMate']);
assert.deepEqual([TASKS.emergency_steer.dispatcher, TASKS.emergency_steer.onSite, TASKS.emergency_steer.verifier], ['chiefEngineer', 'chiefEngineer', 'chiefEngineer']);
assert.deepEqual([TASKS.separator_valve.dispatcher, TASKS.separator_valve.onSite, TASKS.separator_valve.verifier], ['chiefEngineer', 'chiefEngineer', 'chiefEngineer']);
assert.deepEqual([TASKS.handover_stamp.dispatcher, TASKS.handover_stamp.onSite, TASKS.handover_stamp.verifier], ['chiefMate', 'ratedSeafarer', 'chiefMate']);
assert.match(TASKS.handover_stamp.coach, /值班交接章/);
assert.doesNotMatch(TASKS.handover_stamp.coach, /拿起船长章/);
assert.match(TASKS.handover_stamp.alertLine, /阿岚/);
assert.match(TASKS.handover_stamp.good.broadcast, /^大副/);
assert.deepEqual([TASKS.port_horn.dispatcher, TASKS.port_horn.onSite, TASKS.port_horn.verifier], ['captain', 'chiefEngineer', 'captain']);
assert.match(TASKS.port_horn.alertLine, /^船长/);
assert.match(TASKS.port_horn.good.broadcast, /^船长/);
assert.match(TASKS.lash_cargo.alertLine, /^老周/);
assert.match(TASKS.rust_paint.alertLine, /^老周/);
assert.equal(TASKS.meal_pour.good.effects.assessment, 0);
assert.equal(TASKS.wash_face.good.effects.assessment, 0);

// Best path: complete all eight actions cleanly. Work tasks give +1 each,
// life/meal tasks restore vitals but give no assessment bonus.
const good = playRun(() => 'good');
assert.equal(good.actions.length, 8);
assert.equal(good.summary.goodCount, 8);
assert.equal(good.summary.assessment, 6);
assert.equal(good.summary.salary, 7280);
assert.equal(good.summary.passed, true);
assert.equal(good.summary.seed, 'WX-0412');
assert.match(good.summary.verdict, /下趟还带你/);
assert.ok(good.summary.actions.some((a) => a.taskId === 'lash_cargo' && a.action === 'lashing'));
assert.ok(good.summary.actions.some((a) => a.taskId === 'rust_paint' && a.action === 'maintenance'));
assert.ok(good.summary.fatiguePeak >= INITIAL_STATS.fatigue);
assert.ok(good.summary.sanityMin <= INITIAL_STATS.sanity);

// Rough path: all actions are still physically completed (no bypass), but
// graded down. Assessment 0 -> soft restart with base salary only.
const rough = playRun(() => 'rough');
assert.equal(rough.actions.length, 8);
assert.equal(rough.actions.every((a) => a.quality === 'rough' && a.good === false), true);
assert.equal(rough.summary.goodCount, 0);
assert.equal(rough.summary.assessment, 0);
assert.equal(rough.summary.salary, 6200);
assert.equal(rough.summary.passed, false);
assert.match(rough.summary.assessmentLabel, /软重来/);
assert.match(rough.summary.verdict, /海只是这趟先放过了你/);
assert.ok(rough.summary.salary > 0, 'soft restart keeps positive base salary');
assert.equal(rough.summary.crew.length, 6);
assert.ok(rough.summary.crew.some((c) => c.includes('船长')) && rough.summary.crew.some((c) => c.includes('老周')) && rough.summary.crew.some((c) => c.includes('阿岚 · 值班水手')));
assert.ok(good.actions.filter((a) => a.workType === 'role').length === 6 && good.actions.filter((a) => a.workType === 'personal').length === 2);
assert.ok(good.actions.every((a) => a.department && a.authority && a.roles && a.roles.executor === 'intern'));

// Mixed quality: the first three work actions clean, the rest rough -> +3.
const mixed = playRun((task, index) => (index < 3 ? 'good' : 'rough'));
assert.equal(mixed.summary.assessment, 3);
assert.equal(mixed.summary.salary, 6200 + 3 * 180);
assert.equal(mixed.summary.passed, true);

// Unknown quality is treated conservatively as rough, never as free credit.
const odd = playRun((task, i) => (i === 0 ? 'superstar' : 'good'));
assert.equal(odd.actions[0].quality, 'rough');
assert.equal(odd.summary.assessment, 5);

// Beats that are life / maintenance stages happen in their matching rooms.
const rooms = new GameSession();
assert.equal(rooms.scene, 'bridge');
// advance to meal
let guard = 0;
while (rooms.beat.id !== 'meal' && guard++ < 400) {
  if (rooms.taskActive) { rooms.resolveTask('good'); rooms.skip(); } else rooms.tick(0.1);
}
assert.equal(rooms.beat.id, 'meal');
assert.equal(rooms.scene, 'cabin');
assert.equal(rooms.currentTask.id, 'meal_pour');
while (!rooms.taskActive) rooms.tick(0.1);
assert.ok(rooms.resolveTask('good'));
assert.equal(rooms.skip(), true);
assert.equal(rooms.beat.id, 'shift3');
assert.equal(rooms.scene, 'bridge');

// skip() before an alert only brings the alert forward; it cannot consume it.
const skip = new GameSession();
assert.equal(skip.taskActive, false);
assert.equal(skip.skip(), false);
assert.equal(skip.taskActive, true);
assert.equal(skip.beatElapsed, skip.beat.alertAt);
assert.equal(skip.broadcast, skip.currentTask.alertLine);
const frozen = skip.beatElapsed;
skip.tick(1.0);
assert.equal(skip.beatElapsed, frozen);
assert.equal(skip.skip(), false, 'still blocked while task pending');
const out = skip.resolveTask('good');
assert.equal(out.good, true);
assert.equal(skip.taskActive, false);
assert.equal(skip.skip(), true);
assert.equal(skip.beat.id, 'storm');

// Bounds are clamped for both quality paths.
for (const s of [good, rough, mixed]) {
  for (const k of ['fatigue', 'seasick', 'sanity']) assert.ok(s.stats[k] >= 0 && s.stats[k] <= 100);
}

// v1.0 work/rest schedule: every beat must place every NPC somewhere real,
// with an explicit status/brief/location/task; resting crew are never placed
// in the bridge or corridor watch scenes.
const NPC_ROLES = ['chiefEngineer', 'chiefMate', 'bosun', 'ratedSeafarer', 'captain'];
const STATUS = ['onWatch', 'working', 'resting'];
assert.equal(Object.keys(CREW_SCHEDULE).length, BEATS.length);
for (const beat of BEATS) {
  const sched = CREW_SCHEDULE[beat.id];
  assert.ok(sched, `schedule for beat ${beat.id}`);
  for (const id of NPC_ROLES) {
    const s = sched[id];
    assert.ok(s, `${beat.id}/${id} must have a schedule entry`);
    assert.ok(STATUS.includes(s.status), `${beat.id}/${id} valid status`);
    assert.ok(['bridge', 'corridor', 'engine', 'deck', 'rest'].includes(s.place), `${beat.id}/${id} valid place`);
    assert.equal(typeof s.brief, 'string'); assert.ok(s.brief.length >= 2);
    assert.equal(typeof s.location, 'string'); assert.ok(s.location.length >= 3);
    assert.equal(typeof s.task, 'string'); assert.ok(s.task.length >= 3);
    if (s.status === 'resting') { assert.equal(s.place, 'rest', `${beat.id}/${id} resting must be in rest quarters`); assert.equal(s.station, null); }
  }
}
const rolesAt = (beatId, place) => NPC_ROLES.filter((id) => CREW_SCHEDULE[beatId][id].place === place).sort();
assert.deepEqual(rolesAt('shift1', 'bridge'), ['captain', 'chiefMate']);
assert.equal(CREW_SCHEDULE.shift1.chiefEngineer.place, 'engine');
assert.equal(CREW_SCHEDULE.shift1.bosun.station, 'cargo');
assert.equal(CREW_SCHEDULE.shift1.ratedSeafarer.station, 'cargo');
assert.deepEqual(rolesAt('storm', 'bridge'), ['captain', 'chiefEngineer', 'chiefMate']);
assert.equal(CREW_SCHEDULE.storm.chiefEngineer.station, 'steering');
assert.deepEqual(rolesAt('handover', 'bridge'), ['captain', 'chiefMate', 'ratedSeafarer']);
assert.equal(CREW_SCHEDULE.handover.ratedSeafarer.station, 'handover');
assert.equal(CREW_SCHEDULE.handover.chiefMate.station, 'handover');
assert.equal(CREW_SCHEDULE.handover.captain.station, null);
for (const id of ['chiefEngineer', 'bosun']) assert.equal(CREW_SCHEDULE.handover[id].status, 'resting');
assert.equal(CREW_SCHEDULE.meal.bosun.status, 'resting');
assert.equal(CREW_SCHEDULE.meal.ratedSeafarer.status, 'resting');
assert.deepEqual(rolesAt('meal', 'bridge'), ['captain', 'chiefMate']);
assert.equal(CREW_SCHEDULE.meal.chiefEngineer.place, 'engine');
assert.deepEqual(rolesAt('shift3', 'bridge'), ['captain', 'chiefEngineer', 'chiefMate']);
assert.equal(CREW_SCHEDULE.shift3.bosun.status, 'resting');
assert.equal(CREW_SCHEDULE.shift3.ratedSeafarer.place, 'deck');
assert.equal(CREW_SCHEDULE.shift3.chiefEngineer.station, 'separator');
assert.deepEqual(rolesAt('night4', 'corridor'), ['ratedSeafarer']);
assert.equal(CREW_SCHEDULE.night4.ratedSeafarer.station, 'wash');
assert.equal(CREW_SCHEDULE.night4.bosun.status, 'resting');
assert.deepEqual(rolesAt('night4', 'bridge'), ['captain', 'chiefMate']);
assert.equal(CREW_SCHEDULE.night4.chiefEngineer.place, 'engine');
assert.deepEqual(rolesAt('dawn', 'corridor'), ['bosun', 'ratedSeafarer']);
assert.equal(CREW_SCHEDULE.dawn.bosun.station, 'maintenance');
assert.deepEqual(rolesAt('dawn', 'bridge'), ['captain', 'chiefMate']);
assert.equal(CREW_SCHEDULE.dawn.chiefEngineer.place, 'engine');
assert.deepEqual(rolesAt('port', 'rest'), []);
assert.equal(CREW_SCHEDULE.port.captain.place, 'bridge');
assert.equal(CREW_SCHEDULE.port.chiefMate.place, 'deck');
assert.equal(CREW_SCHEDULE.port.chiefEngineer.place, 'engine');
assert.ok(NPC_ROLES.every((id) => ['working', 'onWatch'].includes(CREW_SCHEDULE.port[id].status)), 'port departure: everyone on duty');
assert.equal(CREW_SCHEDULE.port.captain.station, 'horn');
assert.equal(CREW_SCHEDULE.port.chiefEngineer.station, 'horn');

// v1.8: versioned checkpoint + restore (browser persistence lives in main.js).
{
  const s = new GameSession({ dayOffset: 3 });
  s.tick(2); s.skip(); s.resolveTask('good'); s.skip();
  const snap = JSON.parse(JSON.stringify(s.serialize()));
  assert.equal(snap.v, 1);
  assert.equal(snap.dayOffset, 3);
  assert.equal(snap.actions.length, 1);
  const r = GameSession.restore(snap);
  assert.ok(r, 'valid snapshot restores');
  assert.equal(r.beatIndex, s.beatIndex);
  assert.equal(r.assessment, s.assessment);
  assert.deepEqual(r.stats, s.stats);
  assert.deepEqual(r.actions, s.actions);
  assert.equal(r.dayOffset, 3);
  assert.equal(r.finished, false);
  // A snapshot taken mid-alert must replay the alert from its start, never
  // grant a free completion: the action still has to be done with the hands.
  const mid = new GameSession();
  mid.skip();
  const midSnap = JSON.parse(JSON.stringify(mid.serialize()));
  assert.equal(midSnap.taskActive, true);
  const midR = GameSession.restore(midSnap);
  assert.equal(midR.taskActive, false);
  assert.equal(midR.taskShown, false);
  assert.equal(midR.actions.length, 0);
  assert.ok(midR.beatElapsed < midR.beat.alertAt, 'restored alert starts before its trigger');
  // Corrupt / foreign snapshots are rejected, never crash the title screen.
  assert.equal(GameSession.restore(null), null);
  assert.equal(GameSession.restore({ v: 99 }), null);
  assert.equal(GameSession.restore({ v: 1, beatIndex: 99 }), null);
  assert.equal(GameSession.restore({ v: 1, beatIndex: 1, actions: [{ taskId: 'not_a_task' }] }).actions.length, 0);
  // The 90-day contract clock advances by completed voyages, not by ticks.
  const late = new GameSession({ dayOffset: 5 });
  let guard = 0;
  while (!late.finished && guard++ < 4000) {
    if (late.taskActive) { late.resolveTask('good'); late.skip(); } else late.tick(0.2);
  }
  assert.equal(late.summary.day, 28);
  assert.equal(late.summary.daysRemaining, 62);
}

// ---------------------------------------------------------------------------
// v1.11: loadout budget, deterministic meme events, soft early end, endings,
// achievements, practice drills and checkpoint fields.
// ---------------------------------------------------------------------------
const v11Events = await import('../src/events.js');
{
  const { LOADOUT_BUDGET, LOADOUT_ITEMS, normalizeLoadout, VOYAGE_SEEDS, seedForVoyage, EVENTS, deriveEnding, deriveAchievements, applyMemeAchievements } = v11Events;
  assert.equal(LOADOUT_BUDGET, 150);
  assert.equal(LOADOUT_ITEMS.length, 12);
  // v1.16 物资盘点：每件都有价格/重量/分类；基础套装恰好 ¥150 且可一键带入。
  for (const it of LOADOUT_ITEMS) {
    assert.ok(it.cost > 0 && it.weight > 0 && ['supply', 'gear', 'emergency'].includes(it.category), `item ${it.id} inventory meta`);
    assert.ok(typeof it.basic === 'boolean' && typeof it.desc === 'string' && it.desc.length > 6);
  }
  const basicPack = LOADOUT_ITEMS.filter((i) => i.basic).map((i) => i.id);
  assert.equal(basicPack.reduce((a, id) => a + LOADOUT_ITEMS.find((i) => i.id === id).cost, 0), LOADOUT_BUDGET);
  assert.ok(basicPack.reduce((a, id) => a + LOADOUT_ITEMS.find((i) => i.id === id).weight, 0) <= v11Events.LOADOUT_CAPACITY);
  assert.equal(VOYAGE_SEEDS.length, 6);
  assert.equal(new Set(VOYAGE_SEEDS.map((s) => s.id)).size, 6);
  assert.equal(seedForVoyage(0), 'WX-0412');
  assert.equal(seedForVoyage(6), 'WX-0412');
  assert.equal(seedForVoyage(-1), 'WX-0508');
  // Budget + sanitisation: unknown / duplicate / over-budget ids are dropped.
  assert.deepEqual(normalizeLoadout(['nope']), []);
  assert.deepEqual(normalizeLoadout(['lucky_sock', 'lucky_sock']), ['lucky_sock']);
  assert.equal(normalizeLoadout(['grip_shoes', 'earplugs', 'ginger_tea', 'energy_bar']).includes('energy_bar'), false);
  const allIds = LOADOUT_ITEMS.map((i) => i.id);
  assert.ok(normalizeLoadout(allIds).reduce((a, id) => a + LOADOUT_ITEMS.find((i) => i.id === id).cost, 0) <= LOADOUT_BUDGET);
  // Every event has a punchline card shape and is not an A/B dilemma.
  for (const ev of EVENTS) {
    assert.ok(ev.id && ev.title && ev.text && ev.reply && ev.tag, `event ${ev.id} complete`);
    assert.equal(ev.options, undefined, 'events are ticker cards, never option lists');
    assert.ok(Array.isArray(ev.beats) && ev.beats.length >= 1);
  }
  // Endings are derived from assessment / meme / early end / practice.
  assert.equal(deriveEnding({ practice: true }).id, 'practice');
  assert.equal(deriveEnding({ earlyEnd: true, assessment: 6 }).id, 'early');
  assert.equal(deriveEnding({ passed: true, assessment: 6, meme: 10 }).id, 'legend');
  assert.equal(deriveEnding({ passed: true, assessment: 6, meme: 9 }).id, 'steady');
  assert.equal(deriveEnding({ passed: true, assessment: 3 }).id, 'passed');
  assert.equal(deriveEnding({ passed: false }).id, 'honest');
  const baseAch = deriveAchievements({ assessment: 6, goodCount: 8, passed: true, sanityMin: 70, spent: 0, itemUses: 0, ending: 'legend' });
  assert.deepEqual(baseAch.sort(), ['all_good', 'first_watch', 'saver', 'sea_legend'].sort());
  assert.ok(applyMemeAchievements(baseAch, 12).includes('meme_lord'));
  assert.ok(!applyMemeAchievements(baseAch, 11).includes('meme_lord'));
  assert.ok(deriveAchievements({ passed: false, sanityMin: 50, spent: 30 }).includes('soft_landing'));
  assert.ok(!deriveAchievements({ passed: false, sanityMin: 20, spent: 30 }).includes('soft_landing'));
  assert.ok(deriveAchievements({ passed: true, itemUses: 3, spent: 30 }).includes('bag_master'));
  assert.deepEqual(deriveAchievements({ practice: true, practiceDone: true }), ['practice_makes']);

  // Determinism: same seed + same choices => identical event log; bare session
  // keeps the legacy baseline stats and an empty loadout.
  const sA = new GameSession();
  const sB = new GameSession();
  assert.equal(sA.seed, 'WX-0412');
  assert.deepEqual(sA.loadout, []);
  assert.ok(sA.meme >= 0 && sA.event && sA.event.id === sB.event?.id);
  assert.deepEqual(sA.stats, INITIAL_STATS);
  let gA = 0;
  while (!sA.finished && gA++ < 4000) { if (sA.taskActive) { sA.resolveTask('good'); sA.skip(); } else sA.tick(0.1); }
  let gB = 0;
  while (!sB.finished && gB++ < 4000) { if (sB.taskActive) { sB.resolveTask('good'); sB.skip(); } else sB.tick(0.1); }
  assert.deepEqual(sA.eventLog.map((e) => e.id), sB.eventLog.map((e) => e.id), 'event log deterministic per run');
  assert.equal(sA.summary.ending, 'steady');
  assert.ok(sA.summary.eventLog.length === 8 && sA.summary.eventHighlight.length > 6);
  assert.deepEqual(sA.summary.achievements.sort(), ['all_good', 'first_watch', 'saver'].sort());
  // Different voyage seeds give different deterministic event sequences.
  const seqs = new Set();
  for (const seed of VOYAGE_SEEDS.map((s) => s.id)) {
    const s = new GameSession({ seed });
    let g = 0;
    while (!s.finished && g++ < 4000) { if (s.taskActive) { s.resolveTask('good'); s.skip(); } else s.tick(0.1); }
    assert.equal(s.seed, seed);
    assert.equal(s.summary.ending, 'steady', `seed ${seed} baseline run is stable`);
    seqs.add(s.eventLog.map((e) => e.id).join(','));
  }
  assert.ok(seqs.size >= 4, 'seeds produce distinct event sequences');

  // reactEvent is a one-tap reaction: once only, adds meme + stat effects.
  const react = new GameSession();
  const beforeMeme = react.meme;
  const evBefore = react.event;
  assert.equal(evBefore.reacted, false);
  const rr = react.reactEvent();
  assert.ok(rr && rr.id === evBefore.id && rr.memeGain === evBefore.replyMeme);
  assert.equal(react.meme, beforeMeme + evBefore.replyMeme);
  assert.equal(react.event.reacted, true);
  assert.equal(react.reactEvent(), null, 'cannot react twice to the same card');

  // Consumables: use once, decrement, refuse passive/unknown/empty.
  const bagS = new GameSession({ loadout: ['sea_patch', 'ginger_tea', 'lucky_sock'] });
  assert.equal(bagS.spent, 30 + 35 + 10);
  assert.equal(bagS.remittance, LOADOUT_BUDGET - 75);
  assert.equal(bagS.meme, 3, 'lucky sock starts with +2 meme, plus first card +1');
  assert.equal(bagS.useItem('lucky_sock').reason, 'passive');
  assert.equal(bagS.useItem('nope').reason, 'unknown');
  bagS.stats.seasick = 70; bagS.stats.fatigue = 60;
  const u1 = bagS.useItem('sea_patch');
  assert.ok(u1.ok && u1.left === 1 && bagS.stats.seasick === 56 && bagS.itemUses === 1);
  assert.ok(bagS.useItem('sea_patch').ok);
  assert.equal(bagS.useItem('sea_patch').reason, 'empty');
  const u3 = bagS.useItem('ginger_tea');
  assert.ok(u3.ok && bagS.stats.fatigue === 50 && bagS.stats.seasick === 37 && bagS.bag.ginger_tea === 1);
  // Earplugs floor sanity at 55 when a card/task would push it below.
  const plugs = new GameSession({ loadout: ['earplugs'] });
  plugs.skip();
  plugs.stats.sanity = 56;
  plugs.resolveTask('rough');
  assert.equal(plugs.stats.sanity, 55, 'earplugs keep sanity at or above 55');
  assert.equal(plugs.stats.fatigue, 42 + 12);
  // Grip shoes only soften deck work (绑扎/保养), not steering.
  const shoes = new GameSession({ loadout: ['grip_shoes'] });
  shoes.skip();
  shoes.resolveTask('good');
  assert.equal(shoes.stats.fatigue, 42 + 9 - 3, 'grip shoes reduce lashing fatigue by 3');
  const bareLash = new GameSession();
  bareLash.skip();
  bareLash.resolveTask('good');
  assert.equal(bareLash.stats.fatigue, 51);

  // Survival pressure: crossing a critical threshold after work ends the
  // voyage early as a soft "提前下船" — never death, positive pay kept.
  for (const [setup, reason] of [
    [(s) => { s.stats.fatigue = 84; }, 'fatigue'],
    [(s) => { s.stats.seasick = 86; }, 'seasick'],
    [(s) => { s.stats.sanity = 10; }, 'sanity'],
  ]) {
    const s = new GameSession();
    s.skip();
    setup(s);
    s.resolveTask('rough');
    assert.equal(s.finished, true, `early end on ${reason}`);
    assert.equal(s.summary.earlyEnd, true);
    assert.equal(s.summary.failReason, reason);
    assert.equal(s.summary.ending, 'early');
    assert.equal(s.summary.passed, false);
    assert.ok(s.summary.salary >= 6200, 'soft early end still pays base salary');
    assert.match(s.summary.assessmentLabel, /提前下船/);
    assert.match(s.summary.verdict, /海只是这趟先放过了你/);
    assert.match(s.lastOutcome?.failReason || s.summary.failReason, new RegExp(reason));
  }
  // Pressure thresholds surface as HUD warnings before the critical point.
  const warnS = new GameSession();
  assert.equal(warnS.warnings.length, 0);
  warnS.stats.fatigue = 62; warnS.stats.seasick = 82; warnS.stats.sanity = 38;
  const codes = warnS.warnings.map((w) => `${w.code}:${w.level}`).sort();
  assert.deepEqual(codes, ['fatigue:1', 'sanity:1', 'seasick:2']);

  // Gear run: lucky sock + earplugs + grip shoes unlock the hidden legend.
  const gear = new GameSession({ loadout: ['lucky_sock', 'earplugs', 'grip_shoes'] });
  let gGear = 0;
  while (!gear.finished && gGear++ < 4000) { if (gear.taskActive) { gear.resolveTask('good'); gear.skip(); } else gear.tick(0.1); }
  assert.equal(gear.summary.ending, 'legend');
  assert.equal(gear.summary.endingTitle, '风暴夜传说');
  assert.ok(gear.summary.achievements.includes('sea_legend'));
  assert.ok(!gear.summary.achievements.includes('saver'));
  assert.ok(gear.summary.meme >= 10);

  // Single-task practice drill: one beat, no contract wage, practice badge.
  const pr = new GameSession({ practiceTask: 'lash_cargo' });
  assert.equal(pr.beats.length, 1);
  assert.equal(pr.currentTask.id, 'lash_cargo');
  assert.match(pr.timeLabel, /单项加练/);
  pr.skip();
  pr.resolveTask('good');
  pr.skip();
  assert.equal(pr.finished, true);
  assert.equal(pr.summary.practice, true);
  assert.equal(pr.summary.ending, 'practice');
  assert.equal(pr.summary.salary, 0);
  assert.equal(pr.summary.passed, true);
  assert.deepEqual(pr.summary.achievements, ['practice_makes']);
  // Even a critical stat cannot force an early end during practice.
  const pr2 = new GameSession({ practiceTask: 'emergency_steer' });
  pr2.skip(); pr2.stats.fatigue = 99; pr2.resolveTask('rough'); pr2.skip();
  assert.equal(pr2.summary.earlyEnd, false);
  assert.equal(pr2.summary.practice, true);
  assert.equal(new GameSession({ practiceTask: 'wash_face' }).practiceTask, null, 'non-drill task ignored');

  // v1.11 checkpoint fields round-trip, forged bags are clamped, and legacy
  // snapshots (no v1.11 fields) still restore to the WX-0412 baseline.
  const ck = new GameSession({ dayOffset: 2, seed: 'WX-0417', loadout: ['sea_patch', 'grip_shoes'] });
  ck.reactEvent();
  ck.useItem('sea_patch');
  const ckSnap = JSON.parse(JSON.stringify(ck.serialize()));
  assert.equal(ckSnap.seed, 'WX-0417');
  assert.equal(ckSnap.loadout.length, 2);
  assert.equal(ckSnap.bag.sea_patch, 1);
  assert.equal(ckSnap.itemUses, 1);
  assert.ok(ckSnap.eventLog.length === 1 && ckSnap.seenEventIds.length === 1);
  const ckR = GameSession.restore(ckSnap);
  assert.equal(ckR.seed, 'WX-0417');
  assert.deepEqual(ckR.loadout, ['sea_patch', 'grip_shoes']);
  assert.equal(ckR.bag.sea_patch, 1);
  assert.equal(ckR.meme, ck.meme);
  assert.equal(ckR.event.reacted, true);
  assert.equal(ckR.itemUses, 1);
  assert.deepEqual(ckR.eventLog.map((e) => e.id), ck.eventLog.map((e) => e.id));
  assert.deepEqual(ckR.stats, ck.stats);
  const forged = JSON.parse(JSON.stringify(ckSnap));
  forged.bag.sea_patch = 999; forged.itemUses = -5; forged.loadout = ['nope', 'sea_patch', 'grip_shoes', 'grip_shoes'];
  const forgedR = GameSession.restore(forged);
  assert.equal(forgedR.bag.sea_patch, 9, 'bag uses are clamped');
  assert.equal(forgedR.itemUses, 0);
  assert.deepEqual(forgedR.loadout, ['sea_patch', 'grip_shoes']);
  const conjure = JSON.parse(JSON.stringify(ckSnap));
  conjure.loadout = ['grip_shoes']; conjure.bag = { energy_bar: 5 };
  const conjureR = GameSession.restore(conjure);
  assert.equal(conjureR.bag.energy_bar, undefined, 'forged bag cannot conjure unowned items');
  const legacy = JSON.parse(JSON.stringify(ckSnap));
  for (const k of ['seed', 'practiceTask', 'loadout', 'bag', 'itemUses', 'meme', 'event', 'eventLog', 'seenEventIds']) delete legacy[k];
  const legacyR = GameSession.restore(legacy);
  assert.equal(legacyR.seed, 'WX-0412');
  assert.deepEqual(legacyR.loadout, []);
  assert.equal(legacyR.meme, 0);
  assert.ok(legacyR.event && legacyR.event.reacted === false, 'legacy restore re-draws its card silently');
}

// ---------------------------------------------------------------------------
// v1.12: full ship manning roster (19 posts / 3 departments), who-tagged
// deterministic crew event cards (41 new, pool 78), baseline unchanged.
// ---------------------------------------------------------------------------
const v12Roster = await import('../src/roster.js');
{
  const { DEPARTMENTS, ROSTER, ROSTER_IDS, rankById, rosterByDept, crewNameForRank, cardsForRank, rosterStats } = v12Roster;
  const allEvents = v11Events.EVENTS;
  assert.equal(DEPARTMENTS.length, 3);
  assert.deepEqual(DEPARTMENTS.map((d) => d.id), ['deck', 'engine', 'catering']);
  assert.equal(ROSTER.length, 19);
  assert.equal(new Set(ROSTER_IDS).size, 19);
  const st = rosterStats();
  assert.equal(st.total, 19);
  assert.deepEqual(st.byDept, { deck: 10, engine: 7, catering: 2 });
  assert.equal(st.named, 6, 'six named P0 crew map onto roster posts');
  assert.equal(st.optional, 4, 'carpenter / welder / ETO / steward are ship-type optional');
  assert.equal(st.cards, 67, '67 of 78 event cards are tied to a post');
  const titles = ROSTER.map((r) => r.title).join('|');
  for (const t of ['船长', '大副', '二副', '三副', '水手长', '木工', '舵工', '值班水手', '实习水手', '焊工',
    '轮机长（老轨）', '大管', '二管', '三管', '电机员（ETO）', '值班机工', '实习机工', '大厨', '大台（服务员）']) {
    assert.ok(titles.includes(t), `roster covers ${t}`);
  }
  for (const r of ROSTER) {
    assert.ok(r.id && r.title && r.short && r.en && r.cert && r.berth && r.manning && r.quote, `${r.id} identity fields`);
    assert.ok(DEPARTMENTS.some((d) => d.id === r.dept), `${r.id} department`);
    assert.ok(Array.isArray(r.duties) && r.duties.length >= 3, `${r.id} explicit duties`);
    assert.ok(r.authority && r.authority.length > 8, `${r.id} authority boundary`);
    if (r.supervisor) assert.ok(rankById(r.supervisor), `${r.id} valid supervisor`);
    else assert.equal(r.id, 'captain', 'only captain reports outside the roster');
    if (r.roleId) { assert.ok(ROLES[r.roleId], `${r.id} maps to named ROLES`); assert.ok(crewNameForRank(r.id).length > 0); }
    else assert.equal(crewNameForRank(r.id), '');
    assert.ok(cardsForRank(r.id).length >= 1, `${r.id} has at least one person card`);
  }
  assert.equal(rosterByDept('deck').length + rosterByDept('engine').length + rosterByDept('catering').length, 19);
  for (const id of roleIds) {
    const post = ROSTER.find((r) => r.roleId === id);
    assert.ok(post, `named role ${id} has a roster post`);
    assert.ok(cardsForRank(post.id).length >= 2, `${post.id} has several cards`);
  }
  for (const ev of allEvents) if (ev.who) assert.ok(rankById(ev.who), `event ${ev.id} who=${ev.who} is a roster post`);
  assert.equal(allEvents.length, 78);
  assert.equal(allEvents.filter((e) => e.who).length, 67);
  const newCrewCards = allEvents.slice(37);
  assert.equal(newCrewCards.length, 41, '41 new v1.12 crew cards appended');
  for (const ev of newCrewCards) {
    assert.ok(ev.who && ev.tag && ev.title && ev.text && ev.reply, `crew card ${ev.id} shape`);
    assert.equal(ev.options, undefined, 'person cards are never A/B choices');
    assert.deepEqual(ev.effects, { meme: 1 }, `${ev.id} auto effect stays meme-only +1`);
    assert.ok(ev.replyEffects && ev.replyEffects.sanity >= 1 && !ev.replyEffects.assessment, `${ev.id} reply only touches sanity`);
    assert.equal(ev.replyEffects.fatigue, undefined);
  }
  // Baseline still untouched by the bigger pool: same 8 cards worth of meme,
  // steady ending and exactly the three legacy achievements.
  const base = new GameSession();
  let bg = 0;
  while (!base.finished && bg++ < 4000) { if (base.taskActive) { base.resolveTask('good'); base.skip(); } else base.tick(0.1); }
  assert.equal(base.summary.meme, 8, 'bare WX-0412 auto meme stays 8');
  assert.equal(base.summary.ending, 'steady');
  assert.deepEqual(base.summary.achievements.sort(), ['all_good', 'first_watch', 'saver'].sort());
  assert.deepEqual(base.stats, { fatigue: 56, seasick: 47, sanity: 94 });
  assert.equal(base.summary.salary, 7280);
  assert.ok(base.summary.eventLog.length === 8 && base.summary.eventLog.every((e) => 'who' in e && e.who), 'event log keeps who tag');
  // Every seed plays a deterministic sequence with several crew-tagged posts.
  for (const seed of v11Events.VOYAGE_SEEDS.map((s) => s.id)) {
    const a = new GameSession({ seed });
    let i = 0;
    while (!a.finished && i++ < 4000) { if (a.taskActive) { a.resolveTask('good'); a.skip(); } else a.tick(0.1); }
    assert.equal(a.summary.ending, 'steady', `seed ${seed} remains steady with 78-card pool`);
    assert.ok(a.summary.eventLog.filter((e) => e.who).length >= 3, `seed ${seed} surfaces crew cards`);
    assert.ok(a.summary.meme >= 8 && a.summary.meme <= 9, `seed ${seed} meme 8-9 like before`);
  }
  // Gear run still reaches legend; legend card & ending unchanged.
  const gear12 = new GameSession({ loadout: ['lucky_sock', 'earplugs', 'grip_shoes'] });
  let gg = 0;
  while (!gear12.finished && gg++ < 4000) { if (gear12.taskActive) { gear12.resolveTask('good'); gear12.skip(); } else gear12.tick(0.1); }
  assert.equal(gear12.summary.ending, 'legend');
  assert.ok(gear12.summary.achievements.includes('sea_legend'));
  assert.ok(gear12.summary.meme >= 10);
  // Practice and snapshot still carry who tags round-trip.
  const pr12 = new GameSession({ practiceTask: 'lash_cargo', seed: 'WX-0419' });
  const snap12 = JSON.parse(JSON.stringify(pr12.serialize()));
  assert.equal(snap12.eventLog[0].who !== undefined, true);
  const rest12 = GameSession.restore(snap12);
  assert.equal(rest12.event.who, pr12.event.who);
}

// ---------------------------------------------------------------------------
// v1.13: 13 non-core roster posts get 3D crew identities + cast layer while
// the six ROLES keys, five CREW_ROLE_IDS and 40-entry CREW_SCHEDULE stay put.
// ---------------------------------------------------------------------------
const v13Crew = await import('../src/crew.js');
{
  const { ROSTER } = v12Roster;
  const { ROLE_TAGS, CREW_ROLE_IDS, ROSTER_CREW_IDS, ROSTER_CAST_IDS, ROSTER_CREW_NAMES, ROSTER_CREW_TAGS, crewIdentity } = v13Crew;
  assert.equal(ROSTER_CREW_IDS.length, 13);
  assert.deepEqual([...ROSTER_CREW_IDS].sort(), ROSTER.filter((r) => !r.roleId).map((r) => r.id).sort());
  for (const id of ['secondMate', 'thirdMate', 'carpenter', 'qm', 'welder', 'secondEngineer', 'thirdEngineer', 'fourthEngineer', 'eto', 'oiler', 'cadetEngine', 'cook', 'steward']) {
    assert.ok(ROSTER_CREW_IDS.includes(id), `v1.13 roster cast includes ${id}`);
  }
  assert.equal(ROSTER_CAST_IDS.length, 14);
  assert.ok(ROSTER_CAST_IDS.includes('cadetDeck'));
  for (const id of ROSTER_CREW_IDS) {
    assert.ok(ROSTER_CREW_NAMES[id] && ROSTER_CREW_TAGS[id], `${id} has 3D name/tag`);
    const idn = crewIdentity(id);
    assert.ok(idn && idn.core === false && idn.name === ROSTER_CREW_NAMES[id] && idn.tag === ROSTER_CREW_TAGS[id] && /^#/.test(idn.color), `${id} identity resolves`);
  }
  assert.equal(new Set(ROSTER_CREW_IDS.map((id) => ROSTER_CREW_TAGS[id])).size, 13, '13 posts have distinct duty tags');
  // Six core identities are unchanged; cadetDeck mirrors the intern for deck lineup.
  for (const id of ['intern', ...CREW_ROLE_IDS]) {
    const idn = crewIdentity(id);
    assert.ok(idn && idn.core === true && idn.name === (id === 'intern' ? '你' : ROLES[id].name) && idn.tag === ROLE_TAGS[id]);
  }
  const deckMirror = crewIdentity('cadetDeck');
  assert.ok(deckMirror && deckMirror.core === false && deckMirror.name === '实习水手');
  assert.equal(crewIdentity('not-a-post'), null);
  // Red lines: ROLES keys / CREW_ROLE_IDS / CREW_SCHEDULE / roster stats unchanged.
  assert.deepEqual(Object.keys(ROLES).sort(), ['bosun', 'captain', 'chiefEngineer', 'chiefMate', 'intern', 'ratedSeafarer']);
  assert.deepEqual([...CREW_ROLE_IDS], ['captain', 'chiefEngineer', 'chiefMate', 'bosun', 'ratedSeafarer']);
  assert.equal(Object.keys(CREW_SCHEDULE).length, 8);
  for (const beatId of Object.keys(CREW_SCHEDULE)) {
    assert.deepEqual(Object.keys(CREW_SCHEDULE[beatId]).sort(), ['bosun', 'captain', 'chiefEngineer', 'chiefMate', 'ratedSeafarer']);
    assert.equal(CREW_SCHEDULE[beatId].secondMate, undefined, 'roster cast never enters CREW_SCHEDULE');
  }
  assert.deepEqual(v12Roster.rosterStats(), { total: 19, byDept: { deck: 10, engine: 7, catering: 2 }, optional: 4, named: 6, cards: 67 });
}

// v1.18 STAT_RULES: single source of truth for HUD warnings + soft early end.
assert.deepEqual(Object.keys(STAT_RULES), ['fatigue', 'seasick', 'sanity']);
for (const rule of Object.values(STAT_RULES)) {
  assert.ok(rule.affects.length >= 3 && rule.notAffects.length >= 3 && rule.relief.length > 10, `${rule.key} explains affects/notAffects/relief`);
  assert.equal(rule.start, INITIAL_STATS[rule.key], `${rule.key} start value synced`);
  assert.ok(rule.warn.every(([th, label]) => Number.isFinite(th) && label.length >= 2));
}
assert.deepEqual(STAT_RULES.fatigue.warn.map((x) => x[0]), [60, 80]);
assert.equal(STAT_RULES.fatigue.critical.value, 85);
assert.deepEqual(STAT_RULES.seasick.warn.map((x) => x[0]), [55, 80]);
assert.equal(STAT_RULES.seasick.critical.value, 90);
assert.deepEqual(STAT_RULES.sanity.warn.map((x) => x[0]), [40, 20]);
assert.equal(STAT_RULES.sanity.critical.value, 8);
assert.deepEqual(statWarnings({ fatigue: 59, seasick: 54, sanity: 41 }), []);
assert.deepEqual(statWarnings({ fatigue: 60, seasick: 55, sanity: 40 }).map((w) => [w.code, w.level, w.label]), [
  ['fatigue', 1, '眼皮打架'], ['seasick', 1, '胃里翻江倒海'], ['sanity', 1, '心里发空'],
]);
assert.deepEqual(statWarnings({ fatigue: 80, seasick: 80, sanity: 20 }).map((w) => [w.code, w.level, w.label]), [
  ['fatigue', 2, '快站不住了'], ['seasick', 2, '晕船到顶了'], ['sanity', 2, '快破防了'],
]);
assert.equal(statCriticalReason({ fatigue: 84, seasick: 89, sanity: 9 }), null);
assert.equal(statCriticalReason({ fatigue: 85, seasick: 0, sanity: 100 }), 'fatigue');
assert.equal(statCriticalReason({ fatigue: 0, seasick: 90, sanity: 100 }), 'seasick');
assert.equal(statCriticalReason({ fatigue: 0, seasick: 0, sanity: 8 }), 'sanity');
{
  const w = new GameSession();
  assert.deepEqual(w.warnings, statWarnings(w.stats), 'session warnings use STAT_RULES');
  w.stats.fatigue = 80; w.stats.seasick = 80; w.stats.sanity = 20;
  assert.deepEqual(w.warnings, statWarnings(w.stats));
  while (!w.taskActive) w.tick(0.25);
  w.stats.fatigue = 84;
  const out = w.resolveTask('good');
  assert.equal(out.earlyEnd, true, 'crossing 85 after task ends run softly');
  assert.equal(out.failReason, 'fatigue');
  assert.equal(w.finished, true);
  assert.equal(w._pressureReason(), null, 'finished session never re-triggers early end');
}
{
  const w2 = new GameSession();
  while (!w2.taskActive) w2.tick(0.25);
  w2.stats.sanity = 9;
  const out2 = w2.resolveTask('rough');
  // rough 绑扎 adds sanity -2 → 7 ≤ 8 triggers soft early end
  assert.equal(out2.earlyEnd, true);
  assert.equal(out2.failReason, 'sanity');
}
// STAT_RULES guard: room names + events still unchanged by rules (no surprise impacts).
assert.equal(INITIAL_STATS.fatigue, 42);
assert.equal(INITIAL_STATS.seasick, 38);
assert.equal(INITIAL_STATS.sanity, 72);

console.log('game tests passed:', {
  beats: BEATS.length, tasks: Object.keys(TASKS).length,
  gestureEngines: 5,
  scheduleEntries: Object.keys(CREW_SCHEDULE).length * NPC_ROLES.length,
  goodAssessment: good.summary.assessment, goodSalary: good.summary.salary,
  roughAssessment: rough.summary.assessment, roughSalary: rough.summary.salary,
  mixedAssessment: mixed.summary.assessment,
});
