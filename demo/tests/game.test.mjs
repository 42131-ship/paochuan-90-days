import assert from 'node:assert/strict';
import { GameSession, TASKS, BEATS, INITIAL_STATS, ROLES, CREW_SCHEDULE } from '../src/game.js';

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

console.log('game tests passed:', {
  beats: BEATS.length, tasks: Object.keys(TASKS).length,
  gestureEngines: 5,
  scheduleEntries: Object.keys(CREW_SCHEDULE).length * NPC_ROLES.length,
  goodAssessment: good.summary.assessment, goodSalary: good.summary.salary,
  roughAssessment: rough.summary.assessment, roughSalary: rough.summary.salary,
  mixedAssessment: mixed.summary.assessment,
});
