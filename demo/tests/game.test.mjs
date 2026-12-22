import assert from 'node:assert/strict';
import { GameSession, TASKS, BEATS, INITIAL_STATS } from '../src/game.js';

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
assert.equal(Object.values(TASKS).filter((t) => t.renderer === '3d').length, 4);
assert.equal(Object.values(TASKS).filter((t) => t.renderer !== '3d').length, 4);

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
assert.equal(rough.summary.crew.length, 5);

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

console.log('game tests passed:', {
  beats: BEATS.length, tasks: Object.keys(TASKS).length,
  gestureEngines: 5,
  goodAssessment: good.summary.assessment, goodSalary: good.summary.salary,
  roughAssessment: rough.summary.assessment, roughSalary: rough.summary.salary,
  mixedAssessment: mixed.summary.assessment,
});
