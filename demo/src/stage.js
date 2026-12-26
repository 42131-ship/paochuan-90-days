import * as THREE from '../vendor/three.module.min.js';
import { createModel } from './assets.js';
import { CharacterRig } from './character.js';
import { CrewActor, crewMaterials, CREW_ROLE_IDS, ROLE_TAGS, ROSTER_CAST_IDS, crewIdentity } from './crew.js';
import { ROLES, CREW_SCHEDULE } from './game.js';
import { SkyDome, Ocean, Rain, moodColors } from './environment.js';
import { RIG } from './rigMath.js';

// World coordinates are Y-up. Sculta assets keep their native Z-up frames
// under `worldRoot`, which is rotated -90° about X.
const toWorld = (x, y, z) => new THREE.Vector3(x, z, -y);

// 无 GPU 的软件光栅（SwiftShader / llvmpipe）跳过逐像素 IBL，避免拖垮帧率。
function detectSoftRenderer(renderer) {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const name = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return /swiftshader|llvmpipe|software|basic render/i.test(String(name || ''));
  } catch (e) {
    return false;
  }
}

// On-site crew placement in Sculta local coordinates (X right, Y depth, Z up).
// Names + roles are projected to DOM tags by main.js: name first, then role.
const CREW_SLOTS = {
  bridge: {
    // All three stand on the bridge floor in front/beside the helm console —
    // no waist-deep clipping through the desk. Port watch: engineer + mate;
    // master stands to starboard of the wheel, turned toward the watch team.
    // v1.16 第一人称不尴尬：船员面向各自仪表/海窗/同事，而不是集体正面盯镜头。
    chiefEngineer: { x: -3.05, y: 1.05, z: 0, yaw: 1.18, scale: 0.68, micro: { kind: 'look', yaw: 0.20, pitch: 0.03, period: 5.2 } },
    // 阿岚 is on the bridge only at 08:00 handover (engineer is off watch then),
    // so she uses the port log/handover position.
    ratedSeafarer: { x: -3.05, y: 1.05, z: 0, yaw: 1.05, scale: 0.68, micro: { kind: 'look', yaw: -0.18, pitch: 0.02, period: 4.6 } },
    chiefMate: { x: -1.85, y: 0.65, z: 0, yaw: 0.28, scale: 0.68, micro: { kind: 'scan', yaw: 0.20, pitch: 0.02, period: 5.6 } },
    // ...master stands to starboard of the console — clear of the four dials
    // and the engine-order levers, looking out over the bow.
    captain: { x: 1.42, y: 0.70, z: 0, yaw: -0.42, scale: 0.70, micro: { kind: 'nod', yaw: -0.12, pitch: 0.02, period: 6.0 } },
  },
  corridor: {
    bosun: { x: -0.42, y: 0.15, z: 0, yaw: 0.38, scale: 0.72, micro: { kind: 'scan', yaw: 0.24, period: 4.8 } },
    ratedSeafarer: { x: 0.42, y: 1.45, z: 0, yaw: -0.32, scale: 0.72, micro: { kind: 'look', yaw: 0.18, pitch: 0.02, period: 4.2 } },
  },
};
// Gallery character tab: all five NPCs behind the player intern avatar.
const CREW_GALLERY = [
  { role: 'chiefEngineer', x: -3.25, y: 1.55, z: 0.85, yaw: Math.PI + 0.12, scale: 0.80 },
  { role: 'chiefMate', x: -2.45, y: 1.95, z: 0.85, yaw: Math.PI + 0.06, scale: 0.80 },
  { role: 'captain', x: 0.0, y: 1.95, z: 0.85, yaw: Math.PI, scale: 0.82 },
  { role: 'bosun', x: 1.73, y: 1.75, z: 0.85, yaw: Math.PI - 0.06, scale: 0.80 },
  { role: 'ratedSeafarer', x: 3.05, y: 1.55, z: 0.85, yaw: Math.PI - 0.12, scale: 0.80 },
];

// v1.13 roster lineup stations: a shallow group-photo arc so every actor has
// a unique screen X (no front-row occlusion), computed from the role order.
// Core watch positions above are untouched; these only apply while the
// gallery filter is a department.
const ROSTER_LINEUP = Object.freeze({
  deck: {
    roles: ['carpenter', 'qm', 'thirdMate', 'secondMate', 'bosun', 'chiefMate', 'captain', 'ratedSeafarer', 'cadetDeck', 'welder'],
    half: 4.6, frontY: 1.22, liftY: 1.35, scale: 0.72,
  },
  engine: {
    roles: ['cadetEngine', 'oiler', 'fourthEngineer', 'thirdEngineer', 'secondEngineer', 'chiefEngineer', 'eto'],
    half: 3.6, frontY: 1.25, liftY: 1.2, scale: 0.78,
  },
  catering: {
    roles: ['cook', 'steward'],
    half: 2.1, frontY: 1.62, liftY: 0.3, scale: 0.92,
  },
});
// Centered group-photo camera per lineup size (Sculta local cam/look).
const ROSTER_CAMERA = Object.freeze({
  deck: { cam: [0, -5.1, 2.15], look: [0, 1.5, 1.72], fov: 44 },
  engine: { cam: [0, -4.7, 2.1], look: [0, 1.5, 1.66], fov: 43 },
  catering: { cam: [0, -4.3, 2.1], look: [0, 1.62, 1.8], fov: 42 },
});
const ROSTER_MICRO = Object.freeze({
  // Core watch crew also get a look/scan in the roster lineup (play-beat
  // slots keep their own CREW_SLOTS micro configs).
  captain: { kind: 'nod', yaw: -0.10, pitch: 0.02, period: 6.0 },
  chiefMate: { kind: 'scan', yaw: 0.20, pitch: 0.02, period: 5.6 },
  bosun: { kind: 'scan', yaw: 0.24, period: 4.8 },
  ratedSeafarer: { kind: 'look', yaw: 0.18, pitch: 0.02, period: 4.2 },
  chiefEngineer: { kind: 'look', yaw: 0.20, pitch: 0.03, period: 5.0 },
  secondMate: { kind: 'look', yaw: -0.20, pitch: 0.03, period: 5.2 },
  thirdMate: { kind: 'scan', yaw: 0.22, pitch: 0.02, period: 4.8 },
  carpenter: { kind: 'nod', yaw: 0.14, pitch: 0.03, period: 5.6 },
  qm: { kind: 'look', yaw: 0.20, pitch: 0.02, period: 4.4 },
  welder: { kind: 'attend', yaw: -0.16, pitch: 0.04, period: 5.0 },
  secondEngineer: { kind: 'scan', yaw: 0.20, pitch: 0.02, period: 5.8 },
  thirdEngineer: { kind: 'look', yaw: -0.18, pitch: 0.03, period: 4.6 },
  fourthEngineer: { kind: 'nod', yaw: 0.12, pitch: 0.03, period: 5.2 },
  eto: { kind: 'look', yaw: 0.22, pitch: 0.04, period: 4.0 },
  oiler: { kind: 'scan', yaw: 0.24, pitch: 0.02, period: 5.4 },
  cadetEngine: { kind: 'attend', yaw: 0.16, pitch: 0.03, period: 4.8 },
  cook: { kind: 'nod', yaw: 0.12, pitch: 0.02, period: 5.6 },
  steward: { kind: 'scan', yaw: 0.20, pitch: 0.02, period: 4.6 },
  cadetDeck: { kind: 'look', yaw: -0.16, pitch: 0.02, period: 4.4 },
});
const ROSTER_SCALE = Object.freeze({ deck: 0.72, engine: 0.76, catering: 0.84 });

const VIEWS = {
  title: {
    groups: ['ship'], mood: 'sunny', oceanY: 0, rain: false, fov: 56,
    cam: [176, 112, -218], look: [0, 11, 8], rig: false, roll: 0,
    wide: { fov: 44, cam: [126, 74, -154], look: [-11, 13, -7] },
  },
  ship: {
    // v1.17 第一人称离泊：站在驾驶台侧翼（右舷）望向船首与码头，不再是远景沙盘绕船。
    groups: ['ship', 'port'], mood: 'warm', oceanY: 0, rain: false, fov: 64,
    cam: [15.8, 27.4, 46.2], look: [1.5, 12.5, -26], rig: false, roll: 0, orbit: false,
    wide: { fov: 60, cam: [15.8, 27.4, 46.2], look: [1.5, 12.5, -26] },
  },
  bridge: {
    groups: ['bridge'], mood: 'storm', oceanY: -4.2, rain: true, fov: 78,
    camLocal: [0, -2.25, 1.66], lookLocal: [0, 2.5, 1.25], rig: false, roll: 0.019,
    wide: { fov: 60, camLocal: [0, -2.15, 1.64], lookLocal: [0, 2.55, 1.25] },
  },
  'bridge-fixed': {
    groups: ['bridge'], mood: 'storm', oceanY: -4.2, rain: true, fov: 78,
    camLocal: [0, -2.25, 1.66], lookLocal: [0, 2.5, 1.25], rig: false, roll: 0,
    wide: { fov: 60, camLocal: [0, -2.15, 1.64], lookLocal: [0, 2.55, 1.25] },
  },
  'bridge-photo': {
    groups: ['bridge'], mood: 'storm', oceanY: -4.2, rain: true, fov: 74,
    camLocal: [0, -2.15, 1.84], lookLocal: [0, 2.35, 1.2], rig: false, roll: 0,
    wide: { fov: 56, camLocal: [0, -2.35, 1.82], lookLocal: [0, 2.4, 1.18] },
  },
  'bridge-third': {
    groups: ['bridge'], mood: 'storm', oceanY: -4.2, rain: true, fov: 66,
    rig: true, follow: true, roll: 0,
    followCam: [0.95, -2.45, 2.14], followLook: [0.12, 0.35, 0.98],
    wide: { fov: 58, followCam: [1.08, -2.55, 2.16], followLook: [0.18, 0.36, 1.16] },
  },
  corridor: {
    groups: ['corridor'], mood: 'storm', oceanY: -5.0, rain: true, fov: 68,
    camLocal: [0, -3.05, 1.56], lookLocal: [0, 3.0, 1.32], rig: false, roll: 0,
    wide: { fov: 58, camLocal: [0, -3.15, 1.56], lookLocal: [0, 3.0, 1.32] },
  },
  cabin: {
    groups: ['cabin'], mood: 'storm', oceanY: -5.0, rain: true, fov: 74,
    camLocal: [-1.72, -1.72, 1.7], lookLocal: [0.28, 1.52, 1.08], rig: false, roll: 0,
    interiorLamp: [0.1, 1.2, 0.9, 10],
    wide: { fov: 58, camLocal: [-1.82, -1.78, 1.68], lookLocal: [0.22, 1.48, 1.08] },
  },
  // v1.16 第一人称开局：站在自己宿舍门口（眼高 1.55m），看得到床、书桌、圆窗和豆芽盆。
  'cabin-first': {
    groups: ['cabin'], mood: 'storm', oceanY: -5.0, rain: true, fov: 71, rig: false, roll: 0,
    camLocal: [-1.02, -1.62, 1.55], lookLocal: [0.26, 1.78, 1.06],
    interiorLamp: [0.1, 1.2, 0.9, 10],
    wide: { fov: 66, camLocal: [-1.06, -1.66, 1.55], lookLocal: [0.24, 1.74, 1.06] },
  },
  engine: {
    groups: ['engine'], mood: 'warm', oceanY: -2.3, rain: false, fov: 55,
    camLocal: [15.5, 23, 13], lookLocal: [0, 0.2, 2.35], rig: false, roll: 0,
    wide: { fov: 44, camLocal: [14.5, 21, 11.5], lookLocal: [0.2, 0, 2.45] },
  },
  stage: {
    groups: ['stage'], mood: 'warm', oceanY: -1.1, rain: false, fov: 64,
    camLocal: [1.2, -4.8, 2.02], lookLocal: [0, 0.0, 1.03], rig: true, roll: 0,
    stageFloor: true,
    wide: { fov: 43, camLocal: [1.35, -5.55, 2.1], lookLocal: [-0.3, 0.02, 1.45] },
  },
};

const DIAL_X = [-0.78, -0.26, 0.26, 0.78];

export class Stage {
  constructor(canvas, lib, materials) {
    this.canvas = canvas;
    this.lib = lib;
    this.materials = materials;
    this.w = 1; this.h = 1;
    this.isLandscape = false;
    this.mobileTier = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // v1.18 略拟真：Neutral 色调映射保留暖色，但曝光回落到 1.02，避免过曝塑料感。
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x2f7f96, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xcdeeea, 0.003);
    // 程序化天空-地面渐变环境贴图（核心 Three 的 PMREM 即可），给所有标准材质
    // 一层柔和的「软渐变」天光反射，暗部不再发死。软件光栅（SwiftShader /
    // llvmpipe，无 GPU 的兜底渲染）逐像素采样 IBL 太慢，会拖垮帧率，自动跳过并
    // 由半球光/补光承担同等明暗；真机 GPU 不受影响。
    this.softGL = detectSoftRenderer(this.renderer);
    if (!this.softGL) {
      this.scene.environment = this._buildEnvMap();
      this.scene.environmentIntensity = 0.58;
    }
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.045, 1300);
    this.scene.add(this.camera);

    this.worldRoot = new THREE.Group();
    this.worldRoot.rotation.x = -Math.PI / 2;
    this.scene.add(this.worldRoot);

    this.sky = new SkyDome();
    this.scene.add(this.sky);
    this.ocean = new Ocean(380, 64);
    this.scene.add(this.ocean);
    this.rain = new Rain(440);
    this.rain.visible = false;
    this.scene.add(this.rain);

    this.hemi = new THREE.HemisphereLight(0xdfe9ef, 0x6b5f50, 1.35);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0dc, 2.15);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(this.mobileTier ? 1024 : 2048, this.mobileTier ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.015;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.fill = new THREE.DirectionalLight(0x9fc3cc, 0.55);
    this.scene.add(this.fill);
    this.roomLamp = new THREE.PointLight(0xffdfae, 11, 10, 2);
    this.roomLamp.visible = false;
    this.scene.add(this.roomLamp);

    // Load every Sculta model into its logical group.
    this.groups = {};
    for (const groupName of ['ship', 'port', 'bridge', 'corridor', 'cabin', 'engine', 'stage']) {
      this.groups[groupName] = new THREE.Group();
      this.groups[groupName].name = groupName;
      this.worldRoot.add(this.groups[groupName]);
    }
    for (const entry of lib.entries) {
      if (entry.group === 'work3d') continue; // owned by Work3DStation, not the main stage
      if (entry.group === 'character') {
        if (entry.id === 'char_stage_floor' || entry.id === 'char_stage_stripe') {
          this.mount('stage', entry.id);
        }
        continue;
      }
      if (entry.group === 'bridge' && (entry.id === 'bridge_needle' || entry.id === 'bridge_wheel')) continue;
      this.mount(entry.group, entry.id, entry.group === 'port' ? { castShadow: false } : undefined);
    }
    this.ship = this.groups.ship;
    this.port = this.groups.port;
    this.bridge = this.groups.bridge;
    this.corridor = this.groups.corridor;
    this.cabin = this.groups.cabin;
    this.engine = this.groups.engine;
    this.stageGroup = this.groups.stage;

    // Dynamic parts of the bridge, all cloned from Sculta-built geometry.
    this.wheel = createModel(lib, 'bridge_wheel', materials, { castShadow: false, receiveShadow: true });
    this.wheel.rotation.x = Math.PI / 2;
    this.wheel.position.set(-1.38, 1.39, 1.03);
    this.bridge.add(this.wheel);

    this.needles = [];
    this.needleTargets = [-0.55, 0.25, 0.15, -0.35];
    this.needleCurrent = [-0.55, 0.25, 0.15, -0.35];
    DIAL_X.forEach((x, i) => {
      const needle = createModel(lib, 'bridge_needle', materials, { castShadow: false });
      needle.position.set(x, 1.941, 1.14);
      needle.rotation.y = this.needleTargets[i];
      this.bridge.add(needle);
      this.needles.push(needle);
    });

    // v1.16 实时驾驶台：右舷控制台上挂一块程序化雷达/ECDIS 屏幕（CanvasTexture，非几何），
    // 扫描线、回波、航速/水深/横摇读数都按帧时钟与当前海况实时刷新。
    this.radarCanvas = document.createElement('canvas');
    this.radarCanvas.width = 512; this.radarCanvas.height = 256;
    this.radarCtx = this.radarCanvas.getContext('2d');
    this.radarTex = new THREE.CanvasTexture(this.radarCanvas);
    this.radarTex.colorSpace = THREE.SRGBColorSpace;
    this.radarTex.minFilter = THREE.LinearFilter;
    this.radarMat = new THREE.MeshBasicMaterial({ map: this.radarTex, toneMapped: false });
    this.radarScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 0.73), this.radarMat);
    this.radarScreen.position.set(2.02, 1.65, 1.49);
    this.radarScreen.rotation.x = Math.PI / 2;
    this.radarScreen.name = 'bridge-live-radar';
    this.bridge.add(this.radarScreen);
    this._radarAcc = 1;
    this._radarKey = '';

    // Character rig lives under worldRoot so its local frame is also Z-up.
    // Third-person avatar is YOU (intern): orange cap + cream shirt + teal overalls.
    // 阿岚 (rated seafarer) is a separate crew actor below with the original palette.
    this.rig = new CharacterRig(lib, crewMaterials(materials, 'intern'));
    this.worldRoot.add(this.rig.root);
    this.playerLabelAnchor = new THREE.Object3D();
    this.playerLabelAnchor.position.set(0, 0, 2.18);
    this.rig.root.add(this.playerLabelAnchor);
    this.npcs = new Map();
    this.crewBeat = null;
    for (const roleId of CREW_ROLE_IDS) {
      const actor = new CrewActor(lib, materials, roleId);
      actor.root.visible = false;
      this.worldRoot.add(actor.root);
      this.npcs.set(roleId, actor);
    }
    // v1.13: roster cast (13 extra posts + cadetDeck mirror) lives in its own
    // layer so `npcs` keeps the five core watch actors for play-beat checks.
    this.rosterNpcs = new Map();
    for (const roleId of ROSTER_CAST_IDS) {
      const actor = new CrewActor(lib, materials, roleId);
      actor.root.visible = false;
      this.worldRoot.add(actor.root);
      this.rosterNpcs.set(roleId, actor);
    }
    this.galleryCrew = 'core';
    this.rigMode = 'idle';
    this.charY = -0.25;
    // v1.14 third-person feel: lateral strafe offset + clamped camera orbit
    // (right-thumb drag) and walking head-bob consumed in updateCamera.
    this.charX = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.lookTargetYaw = 0;
    this.lookTargetPitch = 0;

    this.view = 'title';
    this.viewOpts = {};
    this.fpView = false;
    this.fpPose = { x: 0, fwd: 0, yaw: 0, pitch: 0, speed: 0, bob: 0 };
    this.sceneTime = 0;
    this.flash = 0;
    this.shipBaseYaw = 0.04;
    this.stageBaseZ = 0.85;
    this.tmpLook = new THREE.Vector3();
    this.setView('title');
  }

  // v1.15: tiny procedural equirect (sky -> warm horizon -> sea-sage bounce)
  // turned into a PMREM env map for soft, hue-shifted fills on every PBR part.
  _buildEnvMap() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 32;
    const g = c.getContext('2d');
    if (!g) return null;
    const grad = g.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, '#bff0ff');
    grad.addColorStop(0.42, '#e8f7f4');
    grad.addColorStop(0.52, '#fff0d2');
    grad.addColorStop(0.62, '#ffd9a8');
    grad.addColorStop(1, '#7fb2b0');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const rt = pmrem.fromEquirectangular(tex);
      pmrem.dispose();
      tex.dispose();
      return rt.texture;
    } catch (e) {
      return null;
    }
  }

  mount(groupName, id, opts = {}) {
    const mesh = createModel(this.lib, id, this.materials, { castShadow: opts.castShadow !== false, receiveShadow: true });
    this.groups[groupName].add(mesh);
    return mesh;
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.isLandscape = this.w / this.h >= 1.15;
    const dprCap = this.mobileTier ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }

  setView(name, opts = {}) {
    if (!VIEWS[name]) throw new Error('Unknown stage view: ' + name);
    this.view = name;
    this.viewOpts = opts;
    this.fpView = !!opts.firstPerson;
    this.fpPose = { x: 0, fwd: 0, yaw: 0, pitch: 0, speed: 0, bob: 0 };
    const base = VIEWS[name];
    this.viewDef = { ...base, ...(this.isLandscape && base.wide ? base.wide : {}) };
    // 图鉴的「整船」页仍用远景沙盘展示；只有游玩时的 ship 视图是第一人称侧翼。
    if (name === 'ship' && !opts.firstPerson) {
      this.viewDef = { ...this.viewDef, cam: [168, 102, -205], look: [0, 12, 8], fov: 56, orbit: true };
    }
    const v = this.viewDef;
    for (const [groupName, group] of Object.entries(this.groups)) {
      group.visible = v.groups.includes(groupName);
    }
    this.ship.visible = v.groups.includes('ship');
    this.sky.setMood(v.mood);
    this.ocean.setMood(v.mood);
    this.ocean.position.y = v.oceanY;
    this.rain.visible = !!v.rain;
    const mc = moodColors(v.mood);
    this.scene.fog.color.set(mc.fog);
    this.scene.fog.density = v.mood === 'storm' ? 0.0028 : 0.0012;
    if (!this.softGL) this.scene.environmentIntensity = v.mood === 'storm' ? 0.52 : 0.62;
    this.roomLamp.visible = false;
    this.rig.root.visible = false;
    this._followInit = false;
    this._lookSmooth = undefined;
    this.rigMode = 'idle';
    this.charX = 0;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.lookTargetYaw = 0;
    this.lookTargetPitch = 0;
    this.bridge.rotation.y = 0;
    this.bridge.position.set(0, 0, 0);
    this.camera.fov = v.fov;
    this.camera.updateProjectionMatrix();
    this.shipBaseYaw = 0.04;
    this.stageBaseZ = 0.85;
    this.ship.position.set(0, 0, 2.2);
    this.ship.rotation.set(0, 0, this.shipBaseYaw);
    this.stageGroup.position.set(0, 0, this.stageBaseZ);
    this.corridor.position.set(0, 0, 0);
    this.cabin.position.set(0, 0, 0);
    this.engine.position.set(0, 0, 0);

    if (v.groups.includes('ship')) {
      this.configureOutsideLight(v.mood);
    } else if (v.groups.includes('engine')) {
      this.configureGalleryLight();
    } else if (v.groups.includes('stage')) {
      this.configureStageLight();
    } else {
      this.configureInteriorLight(name, v);
    }

    if (v.rig) {
      this.rig.root.visible = true;
      this.rig.setMode('idle');
      this.rig.reset('idle');
      if (name === 'bridge-third') {
        this.charY = opts.charY ?? this.charY ?? -0.25;
        this.setCharacterY(this.charY);
        this.rigMode = opts.rigMode || 'idle';
      } else if (name === 'stage') {
        this.rig.root.position.set(-1.1, 0, this.stageBaseZ);
        this.rig.root.rotation.set(0, 0, -Math.PI / 2);
        this.rigMode = opts.rigMode || 'idle';
      }
    }
    this._layoutCrew(name);

    if (v.cam) {
      this.camera.position.set(...v.cam);
      this.tmpLook.set(...v.look);
      this.camera.lookAt(this.tmpLook);
      if (Array.isArray(opts.pan)) this._panView(opts.pan);
    } else if (v.camLocal) {
      const c = toWorld(...v.camLocal);
      this.camera.position.copy(c);
      this.camera.lookAt(this.tmpLook.copy(toWorld(...v.lookLocal)));
    }
  }

  // Slide the look target inside the image plane without moving the camera.
  // pan = [fx, fy] in fractions of the half-frame; +fx slides the scene left,
  // +fy slides it down. Lets fixed HUD cards sit beside (not on top of) the
  // ship/port showcase.
  _panView([fx, fy]) {
    const dir = this.tmpLook.clone().sub(this.camera.position);
    const dist = dir.length();
    if (dist < 1e-6) return;
    dir.divideScalar(dist);
    const right = new THREE.Vector3().crossVectors(dir, this.camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, dir).normalize();
    const halfH = Math.tan((this.camera.fov * Math.PI) / 360) * dist;
    this.tmpLook.addScaledVector(right, fx * halfH * this.camera.aspect).addScaledVector(up, fy * halfH);
    this.camera.lookAt(this.tmpLook);
  }

  _layoutCrew(viewName) {
    for (const actor of this.npcs.values()) actor.setVisible(false);
    for (const actor of this.rosterNpcs.values()) actor.setVisible(false);
    const place = (role, slot, actorOverride) => {
      const actor = actorOverride || this.npcs.get(role); if (!actor) return;
      actor.root.position.set(slot.x, slot.y, slot.z);
      actor.root.rotation.set(0, 0, slot.yaw);
      actor.root.scale.setScalar(slot.scale);
      actor.setVisible(true);
      actor.rig.reset('idle');
      actor.rig.setMode('idle');
      // Post micro-motion for this room, plus the short turn-in / tag fade that
      // makes a beat or view change read as someone taking the post.
      actor.setMicro(slot.micro || null);
      actor.playEnter();
    };
    if (viewName === 'stage') {
      if (this.galleryCrew === 'core' || !ROSTER_LINEUP[this.galleryCrew]) {
        for (const slot of CREW_GALLERY) place(slot.role, slot);
        return;
      }
      const cfg = ROSTER_LINEUP[this.galleryCrew];
      const n = cfg.roles.length;
      const step = n > 1 ? (cfg.half * 2) / (n - 1) : 0;
      cfg.roles.forEach((role, i) => {
        const actor = this.npcs.get(role) || this.rosterNpcs.get(role); if (!actor) return;
        const x = -cfg.half + i * step;
        const y = cfg.frontY + cfg.liftY * Math.pow(x / cfg.half, 2);
        const yaw = Math.PI + Math.max(-0.20, Math.min(0.20, -x * 0.05));
        place(role, { x, y, z: 0.85, yaw, scale: cfg.scale, micro: ROSTER_MICRO[role] || null }, actor);
      });
      const rc = ROSTER_CAMERA[this.galleryCrew];
      if (rc) {
        this.camera.fov = rc.fov;
        this.camera.position.copy(toWorld(...rc.cam));
        this.camera.lookAt(this.tmpLook.copy(toWorld(...rc.look)));
        this.camera.updateProjectionMatrix();
      }
      return;
    }
    const zone = viewName.startsWith('bridge') ? 'bridge' : viewName;
    const slots = CREW_SLOTS[zone]; if (!slots) return;
    const schedule = this.crewBeat ? CREW_SCHEDULE[this.crewBeat] : null;
    const used = new Set();
    for (const [role, slot] of Object.entries(slots)) {
      // Without a beat (title/gallery) keep the fixed watch roster; in play only
      // people whose schedule places them in this room appear here.
      const onSite = schedule ? !!schedule[role] && schedule[role].place === zone : true;
      if (!onSite) continue;
      if (!schedule) {
        // 老轨 and 阿岚 share the port watch spot in different beats; without a
        // schedule (gallery) only the first occupant stands there, never both.
        const key = `${slot.x}|${slot.y}`;
        if (used.has(key)) continue;
        used.add(key);
      }
      place(role, slot);
    }
  }

  // Called by main every play frame; no-op unless the beat changed. This makes
  // NPC presence follow the work/rest roster (on watch → working → resting).
  setCrewBeat(beatId) {
    const next = beatId || null;
    if (next === this.crewBeat) return;
    this.crewBeat = next;
    if (this.view) this._layoutCrew(this.view);
  }

  // v1.13: gallery character-tab roster filter: 'core' (default watch lineup)
  // or a department id ('deck' / 'engine' / 'catering') from ROSTER_LINEUP.
  setGalleryCrew(filter) {
    this.galleryCrew = ['core', 'deck', 'engine', 'catering'].includes(filter) ? filter : 'core';
    if (this.view === 'stage') {
      if (this.galleryCrew === 'core') this.setView('stage', { rigMode: 'walk' });
      else this._layoutCrew('stage');
    }
    return this.galleryCrew;
  }

  // Project visible crew head anchors + player third-person anchor to normalized
  // screen coordinates. main.js turns these into "名字 + 职位" DOM tags. Future
  // multiplayer avatars can append {roleId, displayName, anchor} to this list.
  getCrewLabelData() {
    const out = [];
    const push = (roleId, anchor, displayName, fade = 1) => {
      const idn = crewIdentity(roleId); if (!idn) return;
      const world = new THREE.Vector3();
      anchor.getWorldPosition(world);
      const ndc = world.clone().project(this.camera);
      out.push({
        roleId, name: displayName || idn.name, tag: idn.tag,
        nx: ndc.x * 0.5 + 0.5, ny: -ndc.y * 0.5 + 0.5,
        visible: ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 1.12 && Math.abs(ndc.y) < 1.16,
        fade,
      });
    };
    for (const actor of this.npcs.values()) {
      if (actor.root.visible) push(actor.roleId, actor.labelAnchor, undefined, actor.micro?.fade ?? 1);
    }
    for (const actor of this.rosterNpcs.values()) {
      if (actor.root.visible) push(actor.roleId, actor.labelAnchor, undefined, actor.micro?.fade ?? 1);
    }
    if (this.rig.root.visible && (this.view === 'bridge-third' || this.view === 'stage')) {
      push('intern', this.playerLabelAnchor, ROLES.intern.name);
    }
    return out;
  }

  configureOutsideLight(mood) {
    this.hemi.color.set(0xd8f4ff);
    this.hemi.groundColor.set(mood === 'warm' ? 0xffd9a8 : 0xffe0b8);
    this.hemi.intensity = 2.1;
    this.sun.color.set(mood === 'warm' ? 0xffd9a8 : 0xfff1d6);
    this.sun.intensity = 2.7;
    this._baseSunIntensity = 2.7;
    this.sun.position.set(120, 170, 90);
    this.sun.target.position.set(0, 12, 0);
    this.fill.color.set(0xa6e6ee);
    this.fill.intensity = 1.0;
    this.fill.position.set(-100, 50, -120);
    this.fill.target.position.set(0, 10, 0);
    this.sun.shadow.camera.left = -135;
    this.sun.shadow.camera.right = 135;
    this.sun.shadow.camera.top = 135;
    this.sun.shadow.camera.bottom = -135;
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 460;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.roomLamp.visible = false;
  }

  configureInteriorLight(name, v) {
    // v1.15 暖绘本室内：暖奶油主光 + 薄荷冷补光 + 抬亮的薰衣草/暖沙半球光。
    this.hemi.color.set(0xcfdcff);
    this.hemi.groundColor.set(0x9a8672);
    this.hemi.intensity = 1.7;
    this.sun.color.set(0xfff0d2);
    this.sun.intensity = 2.35;
    this._baseSunIntensity = 2.35;
    // Interior key light sits just inside the front window, below the ceiling,
    // so the room roof never blocks the shadow-casting directional light.
    this.sun.position.set(4.5, 2.55, -2.65);
    this.sun.target.position.set(0, 0.65, 1.35);
    this.fill.color.set(0x9fe0d8);
    this.fill.intensity = 1.35;
    this.fill.position.set(-3.4, 2.25, 0.8);
    this.fill.target.position.set(0, 0.9, -1.0);
    this.sun.shadow.camera.left = -7.5;
    this.sun.shadow.camera.right = 7.5;
    this.sun.shadow.camera.top = 7.5;
    this.sun.shadow.camera.bottom = -7.5;
    this.sun.shadow.camera.near = 0.5;
    this.sun.shadow.camera.far = 40;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.roomLamp.visible = true;
    // Keep the warm interior lamp subtle; the directional key + hemisphere do
    // most of the work so a character standing near the ceiling light never
    // blows out or changes colour as they walk beneath it.
    const l = v.interiorLamp || (name === 'corridor' ? [0, 0.3, 2.2, 5] : [0, 0.25, 2.3, 5]);
    this.roomLamp.color.set(0xffd9a0);
    this.roomLamp.intensity = l[3] * 1.4;
    this.roomLamp.distance = 11;
    this.roomLamp.position.copy(toWorld(l[0], l[1], l[2]));
  }

  configureGalleryLight() {
    this.hemi.color.set(0xe6f7ff);
    this.hemi.groundColor.set(0xf0cfa4);
    this.hemi.intensity = 2.15;
    this.sun.color.set(0xfff0cf);
    this.sun.intensity = 2.55;
    this._baseSunIntensity = 2.55;
    this.sun.position.set(32, 48, 35);
    this.sun.target.position.set(0, 1.5, 0);
    this.fill.color.set(0xa9e8ee);
    this.fill.intensity = 1.25;
    this.fill.position.set(-26, 24, -28);
    this.fill.target.position.set(0, 1.5, 0);
    this.sun.shadow.camera.left = -20;
    this.sun.shadow.camera.right = 20;
    this.sun.shadow.camera.top = 20;
    this.sun.shadow.camera.bottom = -20;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 110;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.roomLamp.visible = true;
    this.roomLamp.color.set(0xffe6bb);
    this.roomLamp.intensity = 48;
    this.roomLamp.distance = 30;
    this.roomLamp.position.set(3, 7, 5);
  }

  configureStageLight() {
    this.hemi.color.set(0xe4f8ff);
    this.hemi.groundColor.set(0x9bd8c2);
    this.hemi.intensity = 2.05;
    this.sun.color.set(0xfff0cc);
    this.sun.intensity = 2.55;
    this._baseSunIntensity = 2.55;
    this.sun.position.set(8, 12, 8);
    this.sun.target.position.set(0, 1.0, 0);
    this.fill.color.set(0xa8e9e0);
    this.fill.intensity = 1.15;
    this.fill.position.set(-6, 5, -8);
    this.fill.target.position.set(0, 1.0, 0);
    this.sun.shadow.camera.left = -6;
    this.sun.shadow.camera.right = 6;
    this.sun.shadow.camera.top = 5;
    this.sun.shadow.camera.bottom = -3;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 35;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.roomLamp.visible = true;
    this.roomLamp.color.set(0xffe8c4);
    this.roomLamp.intensity = 16;
    this.roomLamp.distance = 14;
    this.roomLamp.position.set(2, 4, 3);
  }

  // v1.17 第一人称：x 横向、fwd 前向（米）、yaw/pitch 环视、speed/bob 用于步伐镜头晃动。
  setFirstPersonPose(pose = {}) {
    const f = this.fpPose;
    // v1.18 舱内可走动范围放大到真实房间尺度（碰撞由 nav.js 按家具/墙体/人物判定）；
    // ship 侧翼等场景仍在 main.js 里按 fpBounds 收窄。
    f.x = Math.max(-3.2, Math.min(3.2, Number(pose.x) || 0));
    f.fwd = Math.max(-3.6, Math.min(4.4, Number(pose.fwd) || 0));
    f.yaw = Math.max(-0.85, Math.min(0.85, Number(pose.yaw) || 0));
    f.pitch = Math.max(-0.32, Math.min(0.34, Number(pose.pitch) || 0));
    f.speed = Math.max(0, Math.min(2, Number(pose.speed) || 0));
    f.bob = Number(pose.bob) || 0;
  }

  // v1.18 当前第一人称机位在 Sculta 房间局部坐标中的位置（供碰撞、互动与测试读取）。
  firstPersonLocalPoint(pose = this.fpPose) {
    const v = this.viewDef;
    if (!v || !v.camLocal || !v.lookLocal) return null;
    const cx = v.camLocal[0], cy = v.camLocal[1];
    let dx = v.lookLocal[0] - cx, dy = v.lookLocal[1] - cy;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const ox = Number(pose?.x) || 0, of = Number(pose?.fwd) || 0;
    return { x: cx + dy * ox + dx * of, y: cy - dx * ox + dy * of, z: v.camLocal[2] };
  }

  setCharacterY(y, yaw = 0, x = 0) {
    this.charY = y;
    this.charX = x || 0;
    this.rig.root.position.set(this.charX, y, 0);
    this.rig.root.rotation.set(0, 0, yaw);
  }

  // v1.14 right-thumb camera orbit offset (radians). Values are clamped by the
  // caller; Stage smooths to the target every frame in updateCamera.
  setLookOffset(yaw = 0, pitch = 0) {
    this.lookTargetYaw = Math.max(-0.62, Math.min(0.62, yaw || 0));
    this.lookTargetPitch = Math.max(-0.22, Math.min(0.26, pitch || 0));
  }

  setDialTargets(targets) {
    if (!Array.isArray(targets)) return;
    for (let i = 0; i < Math.min(4, targets.length); i++) this.needleTargets[i] = targets[i];
  }

  update(dt, time, params = {}) {
    this.sceneTime = time;
    this.ocean.update(time);
    // deterministic soft lightning in the storm
    const stormy = this.viewDef.mood === 'storm';
    let flash = 0;
    if (stormy) {
      const tt = (time + 1.15) % 6.8;
      if (tt < 0.09) flash = 0.55 * (1 - tt / 0.09);
      else if (tt > 0.18 && tt < 0.24) flash = 0.3 * (1 - (tt - 0.18) / 0.06);
    }
    this.flash = flash;
    this.sky.update(time, flash);
    if (this.rain.visible) this.rain.update(dt);
    this.sun.intensity = (this._baseSunIntensity ?? 2.2) + flash * 0.65;

    const v = this.viewDef;
    if (v.groups.includes('ship') && !(this.view === 'ship' && this.fpView)) {
      const t = time;
      if (v.orbit) {
        this.ship.rotation.z = this.shipBaseYaw + Math.sin(t * 0.22) * 0.55;
        this.ship.position.z = 2.2 + Math.sin(t * 0.55) * 0.24;
        this.ship.rotation.x = Math.sin(t * 0.7) * 0.012;
      } else {
        this.ship.rotation.z = this.shipBaseYaw + Math.sin(t * 0.34) * 0.035;
        this.ship.position.z = 2.2 + Math.sin(t * 0.62) * 0.22;
        this.ship.rotation.x = Math.sin(t * 0.55) * 0.018;
        this.ship.rotation.y = Math.sin(t * 0.43) * 0.012;
      }
    }

    // First-person bridge sways as a world-space A-layer, while the DOM HUD
    // (B-layer) never moves.
    if (this.viewDef.roll && !this.viewDef.rig) {
      const r = this.viewDef.roll;
      this.bridge.rotation.y = Math.sin(time * 1.45) * r + Math.sin(time * 0.63) * r * 0.35;
      this.bridge.position.z = Math.sin(time * 0.72) * 0.008;
    } else if (this.view === 'bridge' || this.view === 'bridge-fixed' || this.view === 'bridge-photo') {
      this.bridge.rotation.y = 0;
      this.bridge.position.z = 0;
    }

    if (this.rig.root.visible) {
      let mode = this.rigMode;
      if (this.view === 'stage') {
        mode = params.stageRigMode || this.rigMode;
      }
      if (this.view === 'bridge-third') {
        mode = params.pointerMoving ? 'walk' : 'idle';
        this.rigMode = mode;
      }
      this.rig.update(dt, mode);
    }
    for (const actor of this.npcs.values()) {
      if (actor.root.visible) actor.update(dt, 'idle');
    }
    for (const actor of this.rosterNpcs.values()) {
      if (actor.root.visible) actor.update(dt, 'idle');
    }

    // Dials: ease to the live targets + a small continuous sea-state wobble so
    // the console always reads as a working, real-time instrument panel.
    const bridgeVisible = !!this.viewDef?.groups?.includes('bridge');
    const wobSev = 1 + Math.min(1.4, (params.alert ?? 1) * 0.28);
    for (let i = 0; i < 4; i++) {
      const a = 1 - Math.exp(-Math.min(dt, 0.05) * 5.5);
      this.needleCurrent[i] += (this.needleTargets[i] - this.needleCurrent[i]) * a;
      let wob = 0;
      if (bridgeVisible) {
        wob = (Math.sin(time * (2.1 + i * 0.23) + i * 1.7) * 0.042 + Math.sin(time * (6.8 + i * 0.5) + i) * 0.016) * wobSev;
      }
      this.needles[i].rotation.y = this.needleCurrent[i] + wob;
    }
    if (bridgeVisible) {
      this._radarAcc += dt;
      if (this._radarAcc >= 0.085) {
        this._radarAcc = 0;
        this._drawRadar(time, params || {});
      }
    }
    const lamp = this.materials.lamp_orange;
    if (lamp) {
      const alert = params.alert ?? 1;
      lamp.emissiveIntensity = alert >= 2 ? 1.4 + 1.4 * (0.5 + 0.5 * Math.sin(time * 7.5)) : 1.2;
    }

    this.updateCamera(dt, time, params);
    this.renderer.render(this.scene, this.camera);
  }

  _drawRadar(time, params) {
    const g = this.radarCtx; if (!g) return;
    const W = 512, H = 256;
    g.clearRect(0, 0, W, H);
    // bezel
    g.fillStyle = '#122b3c';
    this._rr(g, 2, 2, W - 4, H - 4, 22); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#f7d795';
    this._rr(g, 5, 5, W - 10, H - 10, 20); g.stroke();
    // radar scope
    const cx = 126, cy = 132, R = 96;
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#0d2534'; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    // sweep wedge
    const ang = (time * 1.15) % (Math.PI * 2);
    for (let k = 0; k < 22; k++) {
      const a = ang - k * 0.055;
      g.fillStyle = `rgba(157, 229, 209, ${0.22 * (1 - k / 22)})`;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a - 0.06, a + 0.02); g.closePath(); g.fill();
    }
    g.strokeStyle = 'rgba(157, 229, 209, .38)'; g.lineWidth = 1.5;
    for (const rr of [R * 0.33, R * 0.66, R]) { g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    // sweep line
    g.strokeStyle = '#ffd46b'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); g.stroke();
    // echo blips: own ship + three moving contacts (same three lookout targets)
    const contacts = [
      { a: -1.15 + Math.sin(time * 0.35) * 0.08, r: R * 0.55, c: '#ffd46b' },
      { a: 0.42 + Math.sin(time * 0.27 + 1.2) * 0.10, r: R * 0.72, c: '#f58c52' },
      { a: 1.35 + Math.sin(time * 0.31 + 2.4) * 0.07, r: R * 0.66, c: '#9de5d1' },
    ];
    for (let i = 0; i < contacts.length; i++) {
      const k = contacts[i];
      const px = cx + Math.cos(k.a) * k.r, py = cy + Math.sin(k.a) * k.r;
      const diff = ((ang - k.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const glow = Math.max(0.35, 1 - diff / 1.6) * (0.7 + 0.3 * Math.sin(time * 3 + i));
      g.fillStyle = k.c; g.globalAlpha = glow;
      g.beginPath(); g.arc(px, py, 5.5, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
    g.fillStyle = '#fff3da';
    g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 5, cy + 5); g.lineTo(cx - 5, cy + 5); g.closePath(); g.fill();
    g.restore();
    // scope ring
    g.strokeStyle = '#f7d795'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();

    // right-hand readout panel
    const x0 = 244;
    g.fillStyle = '#ffd46b'; g.font = '900 17px "Microsoft YaHei", "Segoe UI", sans-serif'; g.textBaseline = 'top';
    g.fillText('雷达 · ECDIS 实时', x0, 22);
    g.fillStyle = '#9de5d1'; g.font = '800 12.5px "Microsoft YaHei", "Segoe UI", sans-serif';
    const sea = params.seaLabel ? String(params.seaLabel).slice(0, 12) : '雾夜风暴';
    g.fillText(`海况 ${sea}`, x0, 48);
    const roll = 8.5 + Math.sin(time * 1.45) * 3.8 + Math.sin(time * 0.63) * 1.6;
    const speed = 8.1 + Math.sin(time * 0.42) * 0.35;
    const depth = 24.6 + Math.sin(time * 0.31) * 0.8;
    const heading = Math.round(38 + Math.sin(time * 0.22) * 1.6) % 360;
    g.fillStyle = '#fff3da'; g.font = '900 14px "Microsoft YaHei", "Segoe UI", sans-serif';
    const rows = [
      ['航向', `${String(heading).padStart(3, '0')}°`],
      ['航速', `${speed.toFixed(1)} kn`],
      ['水深', `${depth.toFixed(1)} m`],
      ['横摇', `${roll.toFixed(1)}°`],
    ];
    rows.forEach(([k, v], i) => {
      const y = 78 + i * 30;
      g.fillStyle = '#8fb6c0'; g.font = '800 12px "Microsoft YaHei", sans-serif'; g.fillText(k, x0, y);
      g.fillStyle = i === 3 && Math.abs(roll) > 11 ? '#ffb07a' : '#fff3da';
      g.font = '900 17px "Microsoft YaHei", sans-serif'; g.fillText(v, x0 + 52, y - 3);
    });
    // blink status dot
    if (Math.sin(time * 5) > 0) { g.fillStyle = '#ff8a5c'; g.beginPath(); g.arc(486, 28, 5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#8fb6c0'; g.font = '700 10.5px "Microsoft YaHei", sans-serif';
    g.fillText('LIVE · 1.5 nm · 北向上', x0, 214);
    this.radarTex.needsUpdate = true;
  }

  _rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  updateCamera(dt, time, params) {
    const v = this.viewDef;
    if (this.fpView && (v.camLocal || v.cam)) {
      // v1.17 第一人称相机：眼高机位 + 房内位移 + 环视 + 呼吸/步伐轻晃。
      const baseCam = v.camLocal ? toWorld(...v.camLocal) : new THREE.Vector3(...v.cam);
      const baseLook = v.camLocal ? toWorld(...v.lookLocal) : new THREE.Vector3(...v.look);
      const fwd = baseLook.clone().sub(baseCam).normalize();
      const horizontal = new THREE.Vector3(fwd.x, 0, fwd.z);
      if (horizontal.lengthSq() < 1e-5) horizontal.set(0, 0, -1);
      horizontal.normalize();
      const right = new THREE.Vector3().crossVectors(horizontal, new THREE.Vector3(0, 1, 0)).normalize();
      const f = this.fpPose;
      const pos = baseCam.clone().addScaledVector(right, f.x).addScaledVector(horizontal, f.fwd);
      const idleSway = (this.view === 'cabin-first' || this.view === 'bridge' || this.view === 'ship') ? 1 : 0.55;
      pos.y += Math.sin(time * 0.9) * 0.008 * idleSway;
      pos.x += Math.sin(time * 0.62) * 0.006 * idleSway;
      if (f.speed > 0.05) {
        const amp = Math.min(1.3, f.speed) * 0.022;
        pos.y += Math.sin(f.bob * 2) * amp;
        pos.x += Math.sin(f.bob) * amp * 0.45;
      }
      const dir = fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -f.yaw);
      dir.y = dir.y * Math.cos(f.pitch) + Math.sin(f.pitch);
      dir.normalize();
      this.camera.position.copy(pos);
      this.camera.lookAt(pos.clone().add(dir));
      return;
    }
    if (v.follow) {
      const y = this.charY;
      const cx = this.charX || 0;
      const fc = v.followCam || [0.95, -2.45, 2.14];
      const fl = v.followLook || [0.12, 0.35, 0.98];
      const sdt = Math.min(dt, 0.05);
      // Smooth camera orbit toward the look target (right-thumb drag).
      const lookK = 1 - Math.exp(-sdt * 11);
      this.lookYaw += (this.lookTargetYaw - this.lookYaw) * lookK;
      this.lookPitch += (this.lookTargetPitch - this.lookPitch) * lookK;
      const baseLook = toWorld(fl[0] + cx, y + fl[1], fl[2]);
      const baseCam = toWorld(fc[0] + cx, y + fc[1], fc[2]);
      const off = baseCam.clone().sub(baseLook);
      // Orbit horizontally around world Y, then tilt vertically while keeping
      // the same orbit radius so the player stays framed.
      const cy = Math.cos(this.lookYaw), sy = Math.sin(this.lookYaw);
      const ox = off.x * cy + off.z * sy;
      const oz = -off.x * sy + off.z * cy;
      const horiz = Math.hypot(ox, oz);
      const len = Math.hypot(horiz, off.y);
      const baseAng = Math.atan2(off.y, horiz);
      const ang = Math.max(0.08, Math.min(0.85, baseAng - this.lookPitch));
      const hh = Math.cos(ang) * len;
      const scale = horiz > 1e-5 ? hh / horiz : 1;
      const targetLook = baseLook;
      const targetCam = new THREE.Vector3(targetLook.x + ox * scale, targetLook.y + Math.sin(ang) * len, targetLook.z + oz * scale);
      // Walking head-bob (phase driven by the controller; subtle so it never
      // fights the storm roll or the fixed HUD).
      const bob = params.camBob || 0, ph = params.camPhase || 0;
      if (bob > 0.001) {
        targetCam.y += Math.sin(ph * 2) * 0.016 * bob;
        targetCam.x += Math.sin(ph) * 0.011 * bob;
      }
      // Keep the follow camera inside the bridge shell.
      targetCam.x = Math.max(-2.6, Math.min(2.6, targetCam.x));
      targetCam.y = Math.max(1.25, Math.min(2.75, targetCam.y));
      targetCam.z = Math.max(0.35, Math.min(3.4, targetCam.z));
      if (!this._followInit) { this._followInit = true; this.camera.position.copy(targetCam); }
      this.camera.position.lerp(targetCam, 1 - Math.exp(-sdt * 7));
      this._lookSmooth = this._lookSmooth || targetLook.clone();
      this._lookSmooth.lerp(targetLook, 1 - Math.exp(-sdt * 8));
      this.camera.lookAt(this._lookSmooth);
      return;
    }
    this._followInit = false;
    if (v.camLocal) {
      if (this.view === 'bridge') {
        const bobX = Math.sin(time * 0.72) * 0.035;
        const bobY = Math.sin(time * 1.1) * 0.015;
        this.camera.position.set(v.camLocal[0] + bobX, v.camLocal[2] + bobY, -v.camLocal[1]);
        this.camera.lookAt(this.tmpLook.copy(toWorld(...v.lookLocal)));
      } else if (this.view === 'cabin-first') {
        // 第一人称宿舍：轻微呼吸/船摇镜头，不改变 DOM HUD 位置。
        const swayX = Math.sin(time * 0.62) * 0.012;
        const swayY = Math.sin(time * 0.93) * 0.007;
        const lookSway = Math.sin(time * 0.47) * 0.012;
        this.camera.position.set(v.camLocal[0] + swayX, v.camLocal[2] + swayY, -v.camLocal[1]);
        const look = toWorld(v.lookLocal[0] + lookSway, v.lookLocal[1], v.lookLocal[2]);
        this.camera.lookAt(this.tmpLook.copy(look));
      }
    }
  }
}
