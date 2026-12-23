// Pure rig maths shared by the renderer and the Node regression test.
// Sculta coordinates are Z-up, +Y forward. All dimensions are metres.

export const RIG = Object.freeze({
  scale: 0.92,
  hipBaseZ: 0.74,
  torsoPivotZ: 0.02,
  headPivotZ: 0.56,
  shoulderX: 0.36,
  shoulderZ: 0.45,
  upperArmLen: 0.28,
  foreArmToHand: 0.30,
  hipX: 0.155,
  thighLen: 0.28,
  shinLen: 0.27,
  ankleToSole: 0.19,
  handRadius: 0.115,
  crateLocal: Object.freeze({ x: 0, y: 0.47, z: 0.158 }),
  crateHalf: Object.freeze({ x: 0.29, y: 0.22, z: 0.19 }),
});

export const LIMITS = Object.freeze({
  hip: 0.314,                 // 18 deg
  hipPose: 0.279,             // 16 deg walk
  kneeMin: -0.454,            // 26 deg bend (negative = backward only)
  kneePose: -0.42,
  shoulderWalk: 0.244,        // 14 deg
  armSwing: 0.218,            // 12.5 deg
  elbowWalkMin: 0.10,
  elbowWalkMax: 0.40,
  elbowWalkPose: [0.16, 0.22],
  carryShoulder: 0.63,        // 36 deg forward, fixed
  carryShoulderTolerance: 0.03,
  carryElbow: 0.72,           // 41.3 deg
  carryElbowTolerance: 0.03,
  elbowGeneralMax: 0.733,
  abductMin: 0.04,
  abductMax: 0.11,
  abductPose: 0.08,
  headMax: 0.105,             // 6 deg
  headYawMax: 0.30,           // 17 deg: turning the head toward a panel or a shipmate
  torsoMax: 0.052,            // 3 deg
  torsoYawMax: 0.10,          // 6 deg: slight upper-body turn that follows the head
  strideRate: 7.8,
  carryStrideRate: 7.2,
});

const TAU = Math.PI * 2;

function idlePose(t) {
  return {
    mode: 'idle',
    hipsBob: 0.003 + 0.003 * Math.sin(t * 1.7),
    torsoX: -0.008 + 0.006 * Math.sin(t * 1.7),
    torsoZ: 0.018 * Math.sin(t * 0.7),
    headX: 0.012 * Math.sin(t * 0.55),
    headZ: 0.034 * Math.sin(t * 0.85),
    // Yaw channels stay at zero in the base poses; post micro-motions add to
    // them through composePose(), which clamps the total to the limits above.
    headY: 0, torsoY: 0,
    hipL: 0, hipR: 0,
    kneeL: 0, kneeR: 0,
    ankleL: 0, ankleR: 0,
    shoulderL: 0.018 * Math.sin(t * 1.7),
    shoulderR: -0.018 * Math.sin(t * 1.7),
    elbowL: 0.16, elbowR: 0.16,
    abductL: 0.08, abductR: 0.08,
  };
}

function stridePose(phase, carry) {
  const sp = Math.sin(phase);
  const cp = Math.cos(phase);
  const hipL = LIMITS.hipPose * sp;
  const hipR = -hipL;
  const kneeL = -Math.max(0, cp) * 0.42;
  const kneeR = -Math.max(0, -cp) * 0.42;
  // Ankle counter-rotation keeps the chunky boots almost level through the
  // stride, so toe/heel never digs into the floor and the walk reads as a
  // small controlled shuffle instead of a floppy kick.
  const ankleL = Math.max(-0.30, Math.min(0.34, -0.9 * (hipL + kneeL)));
  const ankleR = Math.max(-0.30, Math.min(0.34, -0.9 * (hipR + kneeR)));
  // A tiny lift while legs are spread prevents the stance heel/toe from
  // scraping the floor during the contact extremes.
  const hipsBob = 0.004 * (sp * sp);
  if (carry) {
    const micro = 0.012 * Math.sin(2 * phase);
    return {
      mode: 'carry',
      hipsBob,
      torsoX: -0.03 + 0.004 * Math.sin(2 * phase),
      torsoZ: 0.022 * sp,
      headX: 0.01,
      headZ: -0.022 * sp,
      headY: 0, torsoY: 0,
      hipL, hipR, kneeL, kneeR, ankleL, ankleR,
      shoulderL: LIMITS.carryShoulder + micro,
      shoulderR: LIMITS.carryShoulder + micro,
      elbowL: LIMITS.carryElbow + micro,
      elbowR: LIMITS.carryElbow + micro,
      abductL: 0.08, abductR: 0.08,
    };
  }
  return {
    mode: 'walk',
    hipsBob,
    torsoX: -0.03 + 0.006 * Math.sin(2 * phase),
    torsoZ: 0.034 * sp,
    headX: 0.008,
    headZ: -0.024 * sp,
    headY: 0, torsoY: 0,
    hipL, hipR, kneeL, kneeR, ankleL, ankleR,
    shoulderL: -LIMITS.armSwing * sp,
    shoulderR: LIMITS.armSwing * sp,
    elbowL: 0.16 + 0.06 * Math.max(0, sp),
    elbowR: 0.16 + 0.06 * Math.max(0, -sp),
    abductL: 0.08, abductR: 0.08,
  };
}

/** Sample a pose deterministically. `phase` is radians for walk/carry. */
export function samplePose(mode, phase = 0, t = 0) {
  if (mode === 'walk') return stridePose(phase, false);
  if (mode === 'carry') return stridePose(phase, true);
  return idlePose(t);
}

function clampTo(value, max) {
  return Math.max(-max, Math.min(max, value));
}

/**
 * Additive micro-motion on top of a sampled pose (head/torso yaw + pitch).
 * Same idea as three.js `AnimationUtils.makeClipAdditive`: the offset is
 * relative to a reference pose, never a replacement for it. Totals are clamped
 * to the published limits, so a micro-motion can never open a joint wider than
 * the base animation is allowed to. Unknown keys are ignored on purpose.
 */
export function composePose(pose, additive) {
  if (!additive) return pose;
  const out = { ...pose };
  if (additive.headX) out.headX = clampTo(pose.headX + additive.headX, LIMITS.headMax);
  if (additive.headZ) out.headZ = clampTo(pose.headZ + additive.headZ, LIMITS.headMax);
  if (additive.headY) out.headY = clampTo((pose.headY || 0) + additive.headY, LIMITS.headYawMax);
  if (additive.torsoX) out.torsoX = clampTo(pose.torsoX + additive.torsoX, LIMITS.torsoMax);
  if (additive.torsoZ) out.torsoZ = clampTo(pose.torsoZ + additive.torsoZ, LIMITS.torsoMax);
  if (additive.torsoY) out.torsoY = clampTo((pose.torsoY || 0) + additive.torsoY, LIMITS.torsoYawMax);
  return out;
}

export function poseAngleBounds(pose) {
  const names = ['hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'shoulderL', 'shoulderR',
    'elbowL', 'elbowR', 'abductL', 'abductR', 'headX', 'headY', 'headZ', 'torsoX', 'torsoY', 'torsoZ'];
  return Object.fromEntries(names.map((name) => [name, Math.abs(pose[name] || 0)]));
}

function rotX(y, z, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { y: y * c - z * s, z: y * s + z * c };
}

function footLowPoints(side) {
  // Local points on the Sculta boot mesh relative to the ankle pivot.
  // Box bottom corners + toe ellipsoid bottom samples (conservative).
  const x = side * 0.107;
  return [
    { x, y: -0.095, z: -0.19 },
    { x, y: 0.205, z: -0.19 },
    { x, y: 0.16, z: -0.195 },
    { x: side * 0.105, y: 0.10, z: -0.19 },
  ];
}

/** Forward kinematics for QA: sole heights, hand positions, torso-clearance info. */
export function evaluatePose(pose) {
  const scale = RIG.scale;
  const hipsZ = RIG.hipBaseZ + pose.hipsBob;
  const torsoZ = hipsZ + RIG.torsoPivotZ;
  const legs = {};
  for (const sideKey of ['L', 'R']) {
    const side = sideKey === 'L' ? -1 : 1;
    const hip = sideKey === 'L' ? pose.hipL : pose.hipR;
    const knee = sideKey === 'L' ? pose.kneeL : pose.kneeR;
    const ankleRot = sideKey === 'L' ? pose.ankleL : pose.ankleR;
    const pKnee = rotX(0, -RIG.thighLen, hip);
    const ankleFromKnee = rotX(0, -RIG.shinLen, hip + knee);
    const ankleY = pKnee.y + ankleFromKnee.y;
    const ankleZ = hipsZ + pKnee.z + ankleFromKnee.z;
    let minZ = Infinity, maxZ = -Infinity;
    for (const point of footLowPoints(side)) {
      const rel = rotX(point.y, point.z, hip + knee + ankleRot);
      const z = (ankleZ + rel.z) * scale;
      const y = (ankleY + rel.y) * scale;
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
      void y;
    }
    legs[sideKey] = {
      hip, knee, ankleZ: ankleZ * scale, minSoleZ: minZ, maxSoleZ: maxZ,
      lift: maxZ - minZ,
    };
  }

  const hands = {};
  for (const sideKey of ['L', 'R']) {
    const side = sideKey === 'L' ? -1 : 1;
    const sh = sideKey === 'L' ? pose.shoulderL : pose.shoulderR;
    const el = sideKey === 'L' ? pose.elbowL : pose.elbowR;
    const ab = sideKey === 'L' ? pose.abductL : pose.abductR;
    const total = RIG.upperArmLen + RIG.foreArmToHand;
    const localY = RIG.upperArmLen * Math.sin(sh) + RIG.foreArmToHand * Math.sin(sh + el);
    const localZ = RIG.shoulderZ - (RIG.upperArmLen * Math.cos(sh) + RIG.foreArmToHand * Math.cos(sh + el)) * Math.cos(ab);
    const localX = side * (RIG.shoulderX + total * Math.sin(ab));
    hands[sideKey] = {
      x: localX * scale,
      y: localY * scale,
      z: (torsoZ + localZ) * scale,
    };
  }
  const scaledCrate = {
    x: RIG.crateLocal.x * scale,
    y: RIG.crateLocal.y * scale,
    z: (torsoZ + RIG.crateLocal.z) * scale,
    half: {
      x: RIG.crateHalf.x * scale,
      y: RIG.crateHalf.y * scale,
      z: RIG.crateHalf.z * scale,
    },
  };
  return {
    scale, hipsZ: hipsZ * scale, torsoZ: torsoZ * scale,
    legs, hands, crate: scaledCrate,
    footMinZ: Math.min(legs.L.minSoleZ, legs.R.minSoleZ),
    footMaxZ: Math.max(legs.L.maxSoleZ, legs.R.maxSoleZ),
  };
}

export function lerpAngle(a, b, t) {
  return a + (b - a) * t;
}

export function normalizePhase(phase) {
  const m = phase % TAU;
  return m < 0 ? m + TAU : m;
}
