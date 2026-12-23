import assert from 'node:assert/strict';
import { RIG, LIMITS, samplePose, composePose, evaluatePose, normalizePhase } from '../src/rigMath.js';

const TAU = Math.PI * 2;
const EPS = 1e-6;
const SAMPLES = 720;
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// 1. All three states stay inside the published joint limits for 360 deg.
for (let i = 0; i < SAMPLES; i++) {
  const p0 = (i / SAMPLES) * TAU;
  const phase = normalizePhase(p0);
  for (const mode of ['idle', 'walk', 'carry']) {
    const pose = samplePose(mode, phase, i / 60);
    const tag = `${mode}@${p0.toFixed(3)}`;
    ok(Math.abs(pose.hipL) <= LIMITS.hip + EPS, `${tag} hipL ${pose.hipL}`);
    ok(Math.abs(pose.hipR) <= LIMITS.hip + EPS, `${tag} hipR ${pose.hipR}`);
    ok(pose.kneeL <= EPS && pose.kneeL >= LIMITS.kneeMin - EPS, `${tag} kneeL ${pose.kneeL}`);
    ok(pose.kneeR <= EPS && pose.kneeR >= LIMITS.kneeMin - EPS, `${tag} kneeR ${pose.kneeR}`);
    ok(pose.elbowL >= LIMITS.elbowWalkMin && pose.elbowL <= LIMITS.elbowGeneralMax, `${tag} elbowL runaway`);
    ok(pose.elbowR >= LIMITS.elbowWalkMin && pose.elbowR <= LIMITS.elbowGeneralMax, `${tag} elbowR runaway`);
    ok(pose.ankleL >= -0.31 && pose.ankleL <= 0.35, `${tag} ankleL ${pose.ankleL}`);
    ok(pose.ankleR >= -0.31 && pose.ankleR <= 0.35, `${tag} ankleR ${pose.ankleR}`);
    ok(Math.abs(pose.headX) <= LIMITS.headMax + EPS, `${tag} headX ${pose.headX}`);
    ok(Math.abs(pose.headZ) <= LIMITS.headMax + EPS, `${tag} headZ ${pose.headZ}`);
    ok(Math.abs(pose.headY || 0) <= LIMITS.headYawMax + EPS, `${tag} headY ${pose.headY}`);
    ok(Math.abs(pose.torsoY || 0) <= LIMITS.torsoYawMax + EPS, `${tag} torsoY ${pose.torsoY}`);
    ok(Math.abs(pose.torsoX) <= LIMITS.torsoMax + EPS, `${tag} torsoX ${pose.torsoX}`);
    ok(Math.abs(pose.torsoZ) <= LIMITS.torsoMax + EPS, `${tag} torsoZ ${pose.torsoZ}`);
    ok(pose.abductL >= LIMITS.abductMin - EPS && pose.abductL <= LIMITS.abductMax + EPS, `${tag} abductL`);
    ok(pose.abductR >= LIMITS.abductMin - EPS && pose.abductR <= LIMITS.abductMax + EPS, `${tag} abductR`);
    if (mode === 'idle') {
      ok(Math.abs(pose.hipL) < EPS && Math.abs(pose.hipR) < EPS, `${tag} idle hips stay at zero`);
      ok(Math.abs(pose.kneeL) < EPS && Math.abs(pose.kneeR) < EPS, `${tag} idle knees stay straight`);
      ok(Math.abs(pose.shoulderL) <= 0.02 && Math.abs(pose.shoulderR) <= 0.02, `${tag} idle arms small breathing`);
    } else if (mode === 'walk') {
      ok(Math.abs(pose.shoulderL) <= LIMITS.shoulderWalk + EPS, `${tag} shoulderL ${pose.shoulderL}`);
      ok(Math.abs(pose.shoulderR) <= LIMITS.shoulderWalk + EPS, `${tag} shoulderR ${pose.shoulderR}`);
      ok(pose.elbowL >= LIMITS.elbowWalkPose[0] - EPS && pose.elbowL <= LIMITS.elbowWalkPose[1] + EPS, `${tag} elbowL walk`);
      ok(pose.elbowR >= LIMITS.elbowWalkPose[0] - EPS && pose.elbowR <= LIMITS.elbowWalkPose[1] + EPS, `${tag} elbowR walk`);
    } else {
      ok(Math.abs(pose.shoulderL - LIMITS.carryShoulder) <= LIMITS.carryShoulderTolerance + EPS, `${tag} carry shoulderL`);
      ok(Math.abs(pose.shoulderR - LIMITS.carryShoulder) <= LIMITS.carryShoulderTolerance + EPS, `${tag} carry shoulderR`);
      ok(Math.abs(pose.elbowL - LIMITS.carryElbow) <= LIMITS.carryElbowTolerance + EPS, `${tag} carry elbowL`);
      ok(Math.abs(pose.elbowR - LIMITS.carryElbow) <= LIMITS.carryElbowTolerance + EPS, `${tag} carry elbowR`);
    }
  }
}

// 2. Foot plant checks across each full cycle.
const footStats = {};
for (const mode of ['idle', 'walk', 'carry']) {
  let minSole = Infinity, maxLowest = -Infinity, maxLift = 0, maxPenetration = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const pose = samplePose(mode, (i / SAMPLES) * TAU, i / 60);
    const fk = evaluatePose(pose);
    minSole = Math.min(minSole, fk.footMinZ);
    maxPenetration = Math.max(maxPenetration, -fk.footMinZ);
    maxLowest = Math.max(maxLowest, Math.min(fk.legs.L.minSoleZ, fk.legs.R.minSoleZ));
    for (const side of ['L', 'R']) {
      const leg = fk.legs[side];
      const soleSpan = Math.max(leg.maxSoleZ - leg.minSoleZ, 0);
      maxLift = Math.max(maxLift, soleSpan);
    }
  }
  footStats[mode] = { minSole, maxLowest, maxLift, maxPenetration };
  ok(maxPenetration <= 0.012, `${mode} sole penetrates floor by ${maxPenetration.toFixed(4)} m (>1.2cm)`);
  ok(maxLift <= 0.10, `${mode} boot tilt/rotation exaggerates (>10cm), got ${maxLift.toFixed(4)}`);
  if (mode !== 'idle') {
    ok(maxLowest <= 0.028, `${mode} both feet float too high: ${maxLowest.toFixed(4)} m`);
  }
}

// 3. Carry grip and torso clearance.
let maxGripX = 0, maxGripY = 0, maxGripZ = 0, minTorsoSkinGap = Infinity;
const torsoHalfWidth = 0.29 * 0.99 * RIG.scale;
const handR = RIG.handRadius * RIG.scale;
for (let i = 0; i < SAMPLES; i++) {
  const pose = samplePose('carry', (i / SAMPLES) * TAU);
  const fk = evaluatePose(pose);
  for (const side of ['L', 'R']) {
    const h = fk.hands[side];
    maxGripX = Math.max(maxGripX, Math.abs(Math.abs(h.x) - fk.crate.half.x - handR));
    maxGripY = Math.max(maxGripY, Math.abs(h.y - fk.crate.y));
    maxGripZ = Math.max(maxGripZ, Math.abs(h.z - fk.crate.z));
    minTorsoSkinGap = Math.min(minTorsoSkinGap, Math.abs(h.x) - handR - torsoHalfWidth);
  }
}
ok(maxGripX <= 0.012, `carry hands gap from crate sides: ${maxGripX.toFixed(4)} m`);
ok(maxGripY <= 0.03, `carry hands drift off crate in Y: ${maxGripY.toFixed(4)} m`);
ok(maxGripZ <= 0.015, `carry hands drift off crate in Z: ${maxGripZ.toFixed(4)} m`);
ok(minTorsoSkinGap >= -0.015, `hand/torso interpenetration: ${minTorsoSkinGap.toFixed(4)} m`);

// 4. Arm swing is opposite to the same-side leg (no zombie same-side gait).
for (let i = 0; i < 36; i++) {
  const phase = (i / 36) * TAU;
  const pose = samplePose('walk', phase);
  if (Math.abs(Math.sin(phase)) > 0.2) {
    ok(Math.sign(pose.hipL) === -Math.sign(pose.shoulderL), `left arm must counter-swing left leg at ${phase}`);
    ok(Math.sign(pose.hipR) === -Math.sign(pose.shoulderR), `right arm must counter-swing right leg at ${phase}`);
  }
}

// 5. Phase normalization and finite numbers.
for (const phase of [-100, -1, 0, 1, 100]) {
  const n = normalizePhase(phase);
  ok(n >= 0 && n < TAU, `normalized phase ${phase} -> ${n}`);
  const fk = evaluatePose(samplePose('walk', n));
  for (const v of [fk.footMinZ, fk.hipsZ, fk.hands.L.x, fk.hands.L.y, fk.hands.L.z]) {
    ok(Number.isFinite(v), 'rig math must be finite');
  }
}

// 6. Additive micro-motion (v1.10 post actions): offsets are added on top of the
//    base pose and the totals stay inside the published limits, even when the
//    caller asks for absurd offsets. Limbs are never touched.
for (let i = 0; i < 360; i++) {
  const pose = samplePose('idle', 0, i / 60);
  for (const add of [
    { headY: 0.2, torsoY: 0.07, headX: 0.03 },
    { headY: -0.2, torsoY: -0.07, headX: -0.03 },
    { headY: 5, torsoY: -5, headX: 5, headZ: -5, torsoX: 5, torsoZ: 5 },
    { headY: 0.12 },
    {},
  ]) {
    const out = composePose(pose, add);
    ok(Math.abs(out.headY) <= LIMITS.headYawMax + EPS, `additive headY ${out.headY}`);
    ok(Math.abs(out.torsoY) <= LIMITS.torsoYawMax + EPS, `additive torsoY ${out.torsoY}`);
    ok(Math.abs(out.headX) <= LIMITS.headMax + EPS, `additive headX ${out.headX}`);
    ok(Math.abs(out.headZ) <= LIMITS.headMax + EPS, `additive headZ ${out.headZ}`);
    ok(Math.abs(out.torsoX) <= LIMITS.torsoMax + EPS, `additive torsoX ${out.torsoX}`);
    ok(Math.abs(out.torsoZ) <= LIMITS.torsoMax + EPS, `additive torsoZ ${out.torsoZ}`);
    ok(out.hipL === pose.hipL && out.kneeL === pose.kneeL && out.shoulderL === pose.shoulderL
      && out.elbowL === pose.elbowL && out.abductL === pose.abductL, 'additive must not touch limbs');
  }
  ok(composePose(pose, null) === pose, 'no additive returns the same pose');
}

console.log(`rig tests passed: ${checks} assertions`);
console.log('foot stats (scaled metres):', JSON.stringify(footStats, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v));
console.log('carry margins:', { maxGripX: +maxGripX.toFixed(4), maxGripY: +maxGripY.toFixed(4), maxGripZ: +maxGripZ.toFixed(4), minTorsoSkinGap: +minTorsoSkinGap.toFixed(4) });
