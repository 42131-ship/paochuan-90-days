import * as THREE from '../vendor/three.module.min.js';
import { createModel } from './assets.js';
import { RIG, LIMITS, samplePose, composePose, lerpAngle, normalizePhase } from './rigMath.js';

const POSE_KEYS = ['hipsBob', 'torsoX', 'torsoY', 'torsoZ', 'headX', 'headY', 'headZ',
  'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'shoulderL', 'shoulderR',
  'elbowL', 'elbowR', 'abductL', 'abductR'];

/**
 * Rigid segmented skeletal rig for 阿岚.
 * Every mesh was authored by Sculta Rattle around its joint pivot; parts are
 * parented rigidly. No vertex weights exist, so no skinned-mesh collapse,
 * spinner weights or stretching can occur. Every joint is explicitly clamped
 * in rigMath.js and regression-tested in tests/rig.test.mjs.
 */
export class CharacterRig {
  constructor(lib, materials) {
    this.root = new THREE.Group();
    this.root.name = 'character-rig';
    this.root.scale.setScalar(RIG.scale);

    this.parts = {};
    const part = (id, parent, { cast = true, receive = true } = {}) => {
      const mesh = createModel(lib, id, materials, { castShadow: cast, receiveShadow: receive });
      parent.add(mesh);
      this.parts[id] = mesh;
      return mesh;
    };

    this.hips = new THREE.Group();
    this.hips.position.set(0, 0, RIG.hipBaseZ);
    this.root.add(this.hips);

    this.torso = new THREE.Group();
    this.torso.position.set(0, 0, RIG.torsoPivotZ);
    this.hips.add(this.torso);

    for (const id of ['char_torso', 'char_shirt', 'char_bib', 'char_torso_detail', 'char_collar', 'char_neck']) {
      part(id, this.torso);
    }

    this.head = new THREE.Group();
    this.head.position.set(0, 0, RIG.headPivotZ);
    this.torso.add(this.head);
    for (const id of ['char_head_skin', 'char_head_hair', 'char_head_eye_white', 'char_head_eye_ink',
      'char_head_eye_glint', 'char_head_blush', 'char_cap', 'char_cap_band']) {
      part(id, this.head);
    }

    this.arms = {};
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? -1 : 1;
      const arm = new THREE.Group();
      arm.position.set(s * RIG.shoulderX, 0, RIG.shoulderZ);
      this.torso.add(arm);
      part('char_upperarm', arm);
      const elbow = new THREE.Group();
      elbow.position.set(0, 0, -RIG.upperArmLen);
      arm.add(elbow);
      part('char_forearm', elbow);
      this.arms[side] = { arm, elbow };
    }

    this.legs = {};
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? -1 : 1;
      const hip = new THREE.Group();
      hip.position.set(s * RIG.hipX, 0, 0);
      this.hips.add(hip);
      part('char_thigh', hip);
      const knee = new THREE.Group();
      knee.position.set(0, 0, -RIG.thighLen);
      hip.add(knee);
      part('char_shin', knee);
      const ankle = new THREE.Group();
      ankle.position.set(0, 0, -RIG.shinLen);
      knee.add(ankle);
      part('char_boot', ankle);
      part('char_boot_cuff', ankle, { cast: false });
      this.legs[side] = { hip, knee, ankle };
    }

    // The carry crate is rigidly attached to the torso pivot so both hands keep
    // their grip while the idle/walk transition blends.
    this.crate = new THREE.Group();
    this.crate.position.set(RIG.crateLocal.x, RIG.crateLocal.y, RIG.crateLocal.z);
    this.torso.add(this.crate);
    part('prop_cargo_crate', this.crate);
    part('prop_cargo_tape', this.crate, { cast: false });
    this.crate.visible = false;

    this.mode = 'idle';
    this.phase = 0;
    this.time = 0;
    // Additive micro-motion offsets (head/torso yaw + pitch). They are added on
    // top of the sampled pose and clamped by composePose(), so post micro-motions
    // (looking at a panel, nodding) can never exceed the published joint limits.
    this.additive = { headX: 0, headY: 0, headZ: 0, torsoX: 0, torsoY: 0, torsoZ: 0 };
    this.current = samplePose('idle', 0, 0);
    this._target = this.current;
    this.applyPose(this.current);
    this.root.visible = false;
  }

  /** Merge additive offsets (radians). Missing keys keep their current value. */
  setAdditive(offsets) {
    if (!offsets) return;
    for (const key of Object.keys(this.additive)) {
      if (typeof offsets[key] === 'number' && Number.isFinite(offsets[key])) this.additive[key] = offsets[key];
    }
  }

  setMode(mode) {
    if (!['idle', 'walk', 'carry'].includes(mode)) mode = 'idle';
    const previous = this.mode;
    this.mode = mode;
    if (mode === 'idle') this.phase = 0;
    if (previous === 'carry' || mode === 'carry') {
      // Crate attachment is rigid; snap the arm/crate pairing to avoid any
      // transition frame where the hands slide through the crate.
      this.current = samplePose(mode, this.phase, this.time);
      this.applyPose(composePose(this.current, this.additive));
    }
  }

  reset(mode = 'idle') {
    this.mode = mode;
    this.phase = 0;
    this.time = 0;
    for (const key of Object.keys(this.additive)) this.additive[key] = 0;
    this.current = samplePose(mode, 0, 0);
    this.applyPose(this.current);
  }

  update(dt, mode = this.mode) {
    if (mode !== this.mode) this.setMode(mode);
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    this.time += safeDt;
    if (this.mode === 'walk' || this.mode === 'carry') {
      const rate = this.mode === 'carry' ? LIMITS.carryStrideRate : LIMITS.strideRate;
      this.phase = normalizePhase(this.phase + safeDt * rate);
    }
    const target = samplePose(this.mode, this.phase, this.time);
    const alpha = 1 - Math.exp(-safeDt * 14);
    for (const key of POSE_KEYS) {
      this.current[key] = lerpAngle(this.current[key], target[key], alpha);
    }
    this.current.mode = this.mode;
    this.applyPose(composePose(this.current, this.additive));
    this.crate.visible = this.mode === 'carry';
  }

  applyPose(p) {
    this.hips.position.set(0, 0, RIG.hipBaseZ + p.hipsBob);
    this.torso.rotation.set(p.torsoX, p.torsoY || 0, p.torsoZ);
    this.head.rotation.set(p.headX, p.headY || 0, p.headZ);
    this.arms.L.arm.rotation.set(p.shoulderL, p.abductL, 0);
    this.arms.R.arm.rotation.set(p.shoulderR, -p.abductR, 0);
    this.arms.L.elbow.rotation.set(p.elbowL, 0, 0);
    this.arms.R.elbow.rotation.set(p.elbowR, 0, 0);
    this.legs.L.hip.rotation.set(p.hipL, 0, 0);
    this.legs.R.hip.rotation.set(p.hipR, 0, 0);
    this.legs.L.knee.rotation.set(p.kneeL, 0, 0);
    this.legs.R.knee.rotation.set(p.kneeR, 0, 0);
    this.legs.L.ankle.rotation.set(p.ankleL, 0, 0);
    this.legs.R.ankle.rotation.set(p.ankleR, 0, 0);
  }
}
