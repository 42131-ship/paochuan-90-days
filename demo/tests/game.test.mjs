import assert from 'node:assert/strict';
import { GameSession, EVENTS, BEATS, INITIAL_STATS } from '../src/game.js';

function playRun(choiceForEvent) {
  const s = new GameSession();
  let guard = 0;
  while (!s.finished && guard++ < 2000) {
    if (s.eventOpen) {
      // While a card is open, time must not advance.
      const frozen = s.beatElapsed;
      s.tick(0.2);
      assert.equal(s.beatElapsed, frozen, 'timer paused while event open');
      const option = choiceForEvent(s.currentEvent);
      const before = { ...s.stats };
      const out = s.choose(option);
      assert.ok(out, 'choice must resolve');
      assert.equal(s.eventOpen, false, 'event closes after choice');
      void before;
    } else {
      s.tick(0.1);
    }
  }
  assert.ok(s.finished, 'run must finish');
  return s;
}

// Best path: every event A.
const good = playRun(() => 'A');
assert.equal(good.choices.length, BEATS.length);
assert.equal(BEATS.length, 8);
assert.equal(Object.keys(EVENTS).length, 8);
assert.equal(good.choices.length, 8);
assert.equal(good.summary.passed, true);
assert.equal(good.summary.assessment, 6);
assert.equal(good.summary.salary, 7280);
assert.ok(good.summary.salary > good.summary.baseSalary);
assert.equal(good.summary.seed, 'WX-0412');
assert.ok(good.summary.verdict.length > 3);

// Worst path: every event B; still soft, no death or zeroed career.
const rough = playRun(() => 'B');
assert.equal(rough.summary.passed, false);
assert.equal(rough.summary.assessment, -6);
assert.equal(rough.summary.salary, 5120);
assert.ok(rough.summary.salary < rough.summary.baseSalary);
assert.match(rough.summary.assessmentLabel, /软重来/);
assert.ok(rough.summary.salary > 0, 'soft restart keeps a positive voyage settlement');
assert.deepEqual(rough.summary.crew.length, 5);

// The three added decision cards fill the P0 8-10-card target and all use
// different thinking modes: truthful log, self-care at night, sharing greens.
for (const id of ['handover_log', 'night_coffee', 'fresh_vegetables']) {
  assert.ok(EVENTS[id], `missing event ${id}`);
  assert.equal(EVENTS[id].options.length, 2);
  assert.notEqual(EVENTS[id].options[0].label, EVENTS[id].options[1].label);
}
assert.equal(new Set(good.choices.map((c) => c.label)).size, 8, 'each card offers a distinct trade-off');
assert.ok(good.summary.choices.some((c) => c.label.includes('大厨')));
assert.ok(good.summary.choices.some((c) => c.label.includes('如实写下')));

// Meal window actually switches the rendered space through the choice.
const rest = new GameSession();
while (rest.beat.id !== 'meal') {
  if (rest.eventOpen) { rest.choose('A'); rest.skip(); } else rest.tick(0.1);
}
while (!rest.eventOpen) rest.tick(0.1);
rest.choose('A');
assert.equal(rest.scene, 'cabin');
rest.skip();
assert.equal(rest.beat.id, 'shift3');
assert.equal(rest.scene, 'bridge');

// Stats stay bounded 0..100, peaks track the worst direction.
const bounded = new GameSession();
while (!bounded.finished) {
  if (bounded.eventOpen) bounded.choose('B'); else bounded.tick(0.25);
}
for (const k of ['fatigue', 'seasick', 'sanity']) {
  assert.ok(bounded.stats[k] >= 0 && bounded.stats[k] <= 100);
}
assert.ok(bounded.summary.fatiguePeak >= INITIAL_STATS.fatigue);
assert.ok(bounded.summary.seasickPeak >= INITIAL_STATS.seasick);
assert.ok(bounded.summary.sanityMin <= INITIAL_STATS.sanity);

// skip() opens the pending event before skipping a beat.
const skip = new GameSession();
skip.skip();
assert.equal(skip.eventOpen, true);
skip.choose('A');
skip.skip();
assert.equal(skip.beat.id, 'storm');

console.log('game tests passed:', {
  beats: BEATS.length, events: Object.keys(EVENTS).length,
  goodAssessment: good.summary.assessment, goodSalary: good.summary.salary,
  roughAssessment: rough.summary.assessment, roughSalary: rough.summary.salary,
});
