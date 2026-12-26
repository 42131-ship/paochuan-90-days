// 3D hands-on workstations (Three.js): lashing cargo and rust→paint maintenance.
// All geometry comes from Sculta Rattle OBJ assets (group "work3d") and the
// existing Sculta kit palette. Three.js only lights/poses them, computes ray /
// plane intersections, and maps real pointer strokes onto a dynamic texture.
// See docs/RESEARCH_LOG.md (2026-12-22 late night) for the reference survey.
import * as THREE from '../vendor/three.module.min.js';
import { createModel } from './assets.js';
import { CrewActor, ROLE_TAGS } from './crew.js';
import { ROLES, CREW_SCHEDULE } from './game.js';

const W = 960;
const H = 540;
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// Panel texture resolution (2:1 for the 6.35 × 3.15 m board).
const PW = 1024;
const PH = 512;
const PANEL = { x: -3.175, zMin: 0.575, zMax: 3.725, width: 6.35, height: 3.15, frontY: 0.49 };

// v1.2 handover desk: the logbook sits on a sloped reading board tilted toward
// the camera so the filled page and the red seal read clearly on phones.
const HAND = {
  deskTopZ: 1.25,
  tilt: 0.72,                                  // radians; page rises toward the far side
  home: { x: 1.62, y: -0.28 },                 // stamp resting spot on the desk (Sculta x,y)
  grabR: 0.62,                                 // pickup radius on the desk plane (m)
  hitR: 0.36,                                  // landing radius around the signature line centre
  stampLift: 0.16,                             // hover height above the page plane while dragging
  stampScale: 1.14,
  pageW: 1024,
  pageH: 448,
  targetPx: { x: 760, y: 286 },                // seal centre in page texture pixels
};

// v1.3 meal-pour desk (personal rest): hold the kettle handle and pour for
// 2.1 s; releasing early stops the pour and counts a break.
const MEAL = {
  tableTopZ: 1.00,
  kettleHome: { x: -0.05, y: 0.00 },
  kettlePour: { x: -0.22, y: -0.02, lift: 0.34, tilt: 0.34 },
  cup: { x: 0.62, y: -0.05 },
  handleLocal: { x: -0.40, z: 0.46 },
  duration: 2.1,
};

// v1.4 cold-water wash bay (night corridor, personal state): hold the red cold
// water valve for 1.6 s; releasing early stops the stream and counts a break.
const WASH = {
  wheel: { x: 1.55, y: 1.48, z: 1.42 },        // valve handwheel centre on the wall
  wheelSpan: 0.26,                             // wheel ring radius (for projected hit radius)
  spout: { x: -0.35, y: 1.16, z: 1.345 },      // faucet aerator mouth
  streamBase: { x: -0.35, y: 1.16, z: 1.00 },   // bottom of the falling stream
  ripple: { x: -0.35, y: 1.16, z: 1.012 },
  water: { x: -0.35, y: 1.28, z: 1.005 },
  mirror: { x: -0.35, y: 1.60, z: 2.62, w: 1.76, h: 0.94, pw: 640, ph: 342 },
  duration: 1.6,
};

// v1.5 departure horn (bridge wing, captain order / chief engineer witness):
// hold the orange pull ring for 1.5 s; releasing early stops the blast and
// counts a break.
const HORN = {
  hornPos: { x: 0.22, y: 1.42, z: 2.28 },      // throat centre of the brass horn
  bell: { x: -0.47, y: 1.42, z: 2.28 },        // bell mouth (steam / wave origin)
  ringHome: { x: 1.35, y: 1.36, z: 1.38 },     // pull ring centre at rest
  ringSpan: 0.27,
  ringPull: 0.22,                              // how far the ring drops while held
  cordY: 1.42,
  cordTop: 1.80,
  gauge: { x: 0.22, y: 1.34, z: 1.84 },
  needleRest: -2.35, needleFull: 0.95,
  duration: 1.5,
};

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
}

export class Work3DStation {
  constructor(canvas, lib, materials, { onComplete, onSound } = {}) {
    this.canvas = canvas;
    this.lib = lib;
    this.materials = materials;
    this.onComplete = onComplete || (() => {});
    this.onSound = onSound || (() => {});
    this.task = null;
    this.state = null;
    this.open = false;
    this.completed = false;
    this.quality = 'good';
    this.clock = 0;
    this.doneAt = 0;
    this.pointer = { id: null, x: -100, y: -100, down: false };
    this.raycaster = new THREE.Raycaster();
    this.vec2 = new THREE.Vector2();
    this.vec3 = new THREE.Vector3();

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // v1.15 与主场景一致的暖绘本色调：Neutral 映射 + 柔和环境光（PMREM 渐变）。
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(W, H, false);

    this.scene = new THREE.Scene();
    // 软件光栅（无 GPU 的兜底渲染）跳过 PMREM 环境光，避免逐像素 IBL 拖慢帧率。
    let softGL = false;
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rname = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      softGL = /swiftshader|llvmpipe|software|basic render/i.test(String(rname || ''));
    } catch (e) { softGL = false; }
    if (!softGL) {
      this.scene.environment = this._buildEnvMap();
      this.scene.environmentIntensity = 0.6;
    }
    this.camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 60);
    this.world = new THREE.Group();
    this.world.rotation.x = -Math.PI / 2; // Sculta Z-up → Three Y-up
    this.scene.add(this.world);

    this.hemi = new THREE.HemisphereLight(0xe4f4ff, 0x9a8672, 2.05);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 3.05);
    this.sun.position.set(-4.2, 8.2, 7.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -4, near: 1, far: 26 });
    this.sun.shadow.bias = -0.00045;
    this.scene.add(this.sun);
    this.fill = new THREE.DirectionalLight(0xa6e6ee, 1.35);
    this.fill.position.set(6, 3.5, 4);
    this.scene.add(this.fill);

    this.cargoRoot = new THREE.Group();
    this.maintRoot = new THREE.Group();
    this.steerRoot = new THREE.Group();
    this.sepRoot = new THREE.Group();
    this.handRoot = new THREE.Group();
    this.mealRoot = new THREE.Group();
    this.washRoot = new THREE.Group();
    this.hornRoot = new THREE.Group();
    this.world.add(this.cargoRoot, this.maintRoot, this.steerRoot, this.sepRoot, this.handRoot, this.mealRoot, this.washRoot, this.hornRoot);
    this.cargoRoot.visible = false;
    this.maintRoot.visible = false;
    this.steerRoot.visible = false;
    this.sepRoot.visible = false;
    this.handRoot.visible = false;
    this.mealRoot.visible = false;
    this.washRoot.visible = false;
    this.hornRoot.visible = false;
    this._buildCargo();
    this._buildMaintenance();
    this._buildWheels();
    this._buildHandover();
    this._buildMeal();
    this._buildWash();
    this._buildHorn();
    // On-site crew for every 3D job, straight from the work/rest roster.
    // Each actor is parented to its own scenery root and shown only when that
    // task is open AND the beat schedule assigns the role to this station:
    //   cargo: bosun(带班) + ratedSeafarer(搭手)
    //   steering/separator: chiefEngineer(授权旁站)
    //   maintenance: bosun(带班)
    this.workCrew = [];
    for (const cfg of [
      { roleId: 'bosun', rootName: 'cargo', station: 'cargo', tag: '水手长 · 带班', x: -3.30, y: 1.05, yaw: 0.28, scale: 0.70, micro: { kind: 'attend', yaw: 0.16, pitch: 0.05, period: 4.0 } },
      { roleId: 'ratedSeafarer', rootName: 'cargo', station: 'cargo', tag: '值班水手 · 搭手', x: 2.05, y: 0.95, yaw: -0.26, scale: 0.66, micro: { kind: 'look', yaw: -0.18, pitch: 0.02, period: 4.6 } },
      { roleId: 'chiefEngineer', rootName: 'steer', station: 'steering', tag: '轮机长 · 授权旁站', x: 1.22, y: 0.05, yaw: 0.55, scale: 0.68, micro: { kind: 'look', yaw: -0.20, pitch: 0.03, period: 4.4 } },
      { roleId: 'chiefEngineer', rootName: 'sep', station: 'separator', tag: '轮机长 · 授权旁站', x: -1.15, y: 0.05, yaw: -0.42, scale: 0.68, micro: { kind: 'look', yaw: -0.18, pitch: 0.02, period: 4.8 } },
      { roleId: 'bosun', rootName: 'maint', station: 'maintenance', tag: '水手长 · 带班', x: 2.40, y: -0.10, yaw: 0.45, scale: 0.68, micro: { kind: 'attend', yaw: -0.14, pitch: 0.05, period: 3.8 } },
      // v1.2 handover desk: 阿岚 fills the log, 大副 reviews; both stay clear of the page/stamp hot zone.
      { roleId: 'ratedSeafarer', rootName: 'hand', station: 'handover', tag: '值班水手 · 填写交接', x: 2.20, y: 0.42, yaw: 0.42, scale: 0.72, micro: { kind: 'attend', yaw: 0.10, pitch: 0.06, period: 4.2 } },
      { roleId: 'chiefMate', rootName: 'hand', station: 'handover', tag: '甲板部 · 复核', x: -1.15, y: 0.36, yaw: -0.36, scale: 0.72, micro: { kind: 'nod', yaw: 0.12, pitch: 0.02, period: 5.0 } },
      // v1.4 wash bay: night-watch 阿岚 patrols past the basin while the intern washes up.
      { roleId: 'ratedSeafarer', rootName: 'wash', station: 'wash', tag: '值班水手 · 巡夜', x: 1.42, y: 0.58, yaw: 0.38, scale: 0.66, micro: { kind: 'scan', yaw: 0.22, period: 4.6 } },
      // v1.5 departure horn wing: captain orders & inspects, chief engineer witnesses.
      { roleId: 'captain', rootName: 'horn', station: 'horn', tag: '船长 · 下令验收', x: -1.05, y: 0.22, yaw: 0.36, scale: 0.70, micro: { kind: 'nod', yaw: 0.14, pitch: 0.02, period: 5.2 } },
      { roleId: 'chiefEngineer', rootName: 'horn', station: 'horn', tag: '轮机长 · 见证', x: 1.80, y: 0.34, yaw: -0.42, scale: 0.68, micro: { kind: 'look', yaw: -0.18, pitch: 0.02, period: 4.6 } },
    ]) {
      const actor = new CrewActor(lib, materials, cfg.roleId);
      actor.root.position.set(cfg.x, cfg.y, 0);
      actor.root.rotation.set(0, 0, cfg.yaw);
      actor.root.scale.setScalar(cfg.scale);
      actor.setVisible(false);
      ({ cargo: this.cargoRoot, maint: this.maintRoot, steer: this.steerRoot, sep: this.sepRoot, hand: this.handRoot, wash: this.washRoot, horn: this.hornRoot })[cfg.rootName].add(actor.root);
      this.workCrew.push({ actor, ...cfg });
    }
    this._bind();
    this.renderer.render(this.scene, this.camera);
  }

  _buildEnvMap() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 32;
    const g = c.getContext('2d');
    if (!g) return null;
    const grad = g.createLinearGradient(0, 0, 0, 32);
    grad.addColorStop(0, '#c8f1ff');
    grad.addColorStop(0.45, '#fff3d8');
    grad.addColorStop(0.6, '#ffe0b4');
    grad.addColorStop(1, '#93c2b8');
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

  _model(id, opts = {}) { return createModel(this.lib, id, this.materials, opts); }
  _sound(name, detail = {}) { try { this.onSound(name, detail); } catch { /* audio must never break input */ } }

  // ---------------------------------------------------------------- geometry
  _buildCargo() {
    const root = this.cargoRoot;
    const stage = new THREE.Group(); stage.name = 'cargo-static'; root.add(stage);
    const deck = this._model('work_cargo_deck', { castShadow: false, receiveShadow: true }); stage.add(deck);
    stage.add(this._model('work_bg_containers_teal', { receiveShadow: true }));
    stage.add(this._model('work_bg_containers_coral', { receiveShadow: true }));
    stage.add(this._model('work_bg_teal_ribs', { receiveShadow: true }));
    stage.add(this._model('work_bg_teal_bars'));
    stage.add(this._model('work_bg_coral_ribs', { receiveShadow: true }));
    stage.add(this._model('work_bg_coral_bars'));
    const spool = this._model('work_rig_spool'); spool.position.set(-3.25, -1.16, 0); stage.add(spool);
    stage.add(this._model('work_rig_ratchet_body'));
    this.cargoRig = new THREE.Group(); root.add(this.cargoRig);
    this.cargoRig.add(this._model('work_cargo_crate', { receiveShadow: true }));
    this.cargoRig.add(this._model('work_cargo_guards'));
    this.cargoRig.add(this._model('work_cargo_label'));
    this.cargoRig.add(this._model('work_cargo_ribs'));       // corrugated side/roof ribs
    this.cargoRig.add(this._model('work_cargo_hazard'));     // reflective stripe + corner reflectors
    // Realistic deck furniture: lashing eyes along the front edge, double bitts
    // at the corners, and a fire box on the lee container.
    for (const [x, y, z] of [[-4.05, -2.28, 0], [-2.35, -2.28, 0], [1.95, -2.28, 0], [4.05, -2.28, 0]]) {
      const eye = this._model('work_cargo_eye'); eye.position.set(x, y, z); stage.add(eye);
    }
    for (const [x, y, z] of [[-4.18, 1.22, 0], [4.18, 1.18, 0]]) {
      const bitt = this._model('work_cargo_bollard', { receiveShadow: true }); bitt.position.set(x, y, z); stage.add(bitt);
    }
    const firebox = this._model('work_cargo_firebox'); firebox.position.set(3.55, 1.34, 1.45); stage.add(firebox);
    // Two physical Sculta guide rings.
    this.guideRings = [];
    for (const p of [{ x: -1.58, z: 2.12 }, { x: 1.58, z: 2.10 }]) {
      const mat = this.materials.container_yellow.clone();
      mat.emissive = new THREE.Color(0xffa62b); mat.emissiveIntensity = 0.25;
      const mesh = new THREE.Mesh(this.lib.byId.work_rig_ring.geometry, mat);
      mesh.castShadow = true; mesh.position.set(p.x, -1.16, p.z);
      root.add(mesh); this.guideRings.push({ mesh, mat });
    }
    this.cargoLever = this._model('work_rig_lever'); root.add(this.cargoLever);
    // Sculta-modeled strap links arranged along the live rigging curve.
    this.linkPool = [];
    for (let i = 0; i < 72; i++) {
      const m = this._model('work_strap_link'); m.visible = false; root.add(m); this.linkPool.push(m);
    }
    // Pulsing target beacon uses the Sculta guide-ring geometry.
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthTest: false });
    this.cargoBeacon = new THREE.Mesh(this.lib.byId.work_rig_ring.geometry, beaconMat);
    this.cargoBeacon.renderOrder = 6; root.add(this.cargoBeacon);
  }

  _buildMaintenance() {
    const root = this.maintRoot;
    root.add(this._model('work_maint_wall', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_maint_frame', { receiveShadow: true }));
    // The panel geometry comes from Sculta; we add only planar UVs for the
    // runtime-painted rust/paint texture.
    const baseGeo = this.lib.byId.work_maint_panel.geometry;
    if (!baseGeo.getAttribute('uv')) {
      const pos = baseGeo.getAttribute('position');
      const bb = baseGeo.boundingBox;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = (pos.getX(i) - bb.min.x) / Math.max(1e-6, bb.max.x - bb.min.x);
        uv[i * 2 + 1] = (pos.getZ(i) - bb.min.z) / Math.max(1e-6, bb.max.z - bb.min.z);
      }
      baseGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    this.baseCanvas = document.createElement('canvas'); this.baseCanvas.width = PW; this.baseCanvas.height = PH;
    this.rustCanvas = document.createElement('canvas'); this.rustCanvas.width = PW; this.rustCanvas.height = PH;
    this.paintLayerCanvas = document.createElement('canvas'); this.paintLayerCanvas.width = PW; this.paintLayerCanvas.height = PH;
    this.displayCanvas = document.createElement('canvas'); this.displayCanvas.width = PW; this.displayCanvas.height = PH;
    this.rustCtx = this.rustCanvas.getContext('2d');
    this.paintCtx = this.paintLayerCanvas.getContext('2d');
    this.displayCtx = this.displayCanvas.getContext('2d');
    this._drawSteelBase();
    this.panelTexture = new THREE.CanvasTexture(this.displayCanvas);
    this.panelTexture.colorSpace = THREE.SRGBColorSpace;
    this.panelTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.panelMat = new THREE.MeshStandardMaterial({ map: this.panelTexture, roughness: 0.58, metalness: 0.16 });
    this.panelMesh = new THREE.Mesh(baseGeo, this.panelMat);
    this.panelMesh.castShadow = true; this.panelMesh.receiveShadow = true;
    root.add(this.panelMesh);
    // v0.9 maintenance bay dressing: grounded floor, support stand, hazard mat,
    // wall pipes with valve, tool cart, open paint can on the tray.
    root.add(this._model('work_maint_floor', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_maint_stand', { receiveShadow: true }));
    root.add(this._model('work_maint_mat', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_maint_pipes', { receiveShadow: true }));
    const mvalve = this._model('work_maint_valve'); mvalve.position.set(-4.16, 0.73, 1.62); root.add(mvalve);
    root.add(this._model('work_maint_toolcart', { receiveShadow: true }));
    root.add(this._model('work_maint_cart_tray'));
    const paintCan = this._model('work_maint_paint_can'); paintCan.position.set(3.26, -0.42, 0.92); root.add(paintCan);
    const paintTop = this._model('work_maint_paint_top'); paintTop.position.copy(paintCan.position); root.add(paintTop);
    this.wireTool = new THREE.Group();
    this.wireTool.add(this._model('work_tool_wire_head'), this._model('work_tool_wire_handle'));
    root.add(this.wireTool);
    this.paintTool = new THREE.Group();
    this.paintTool.add(this._model('work_tool_paint_handle'), this._model('work_tool_paint_ferrule'), this._model('work_tool_paint_bristles'));
    root.add(this.paintTool);
  }

  _buildWheels() {
    // ---- emergency steering console (work_steer_* + work_wheel_orange) ----
    const sr = this.steerRoot;
    sr.add(this._model('work_steer_wall', { castShadow: false, receiveShadow: true }));
    sr.add(this._model('work_steer_floor', { castShadow: false, receiveShadow: true }));
    sr.add(this._model('work_steer_console', { castShadow: false, receiveShadow: true }));
    sr.add(this._model('work_steer_panel', { receiveShadow: true }));
    sr.add(this._model('work_steer_label'));
    // v0.9 bridge console equipment: engine-order telegraph + brass lever,
    // VHF radio with handset/display, six-switch bank, lower grab rail.
    const telegraph = this._model('work_steer_telegraph'); telegraph.position.set(-2.02, -0.09, 0.92); sr.add(telegraph);
    const tLever = this._model('work_steer_telegraph_lever'); tLever.position.set(-2.02, -0.20, 0.98); tLever.rotation.y = 0.38; sr.add(tLever);
    const vhf = this._model('work_steer_vhf'); vhf.position.set(2.02, -0.06, 1.02); sr.add(vhf);
    const vhfDisp = this._model('work_steer_vhf_display'); vhfDisp.position.copy(vhf.position); sr.add(vhfDisp);
    sr.add(this._model('work_steer_switches'));
    sr.add(this._model('work_steer_grabrail', { receiveShadow: true }));
    this.steerWheel = this._model('work_wheel_orange', { receiveShadow: true });
    this.steerWheel.position.set(0, -0.30, 1.82);
    sr.add(this.steerWheel);
    this.steerGauge = new THREE.Group();
    this.steerGauge.position.set(-1.86, -0.02, 2.66);
    const face = this._model('work_gauge_face', { castShadow: false });
    const trim = this._model('work_gauge_trim', { castShadow: false });
    trim.position.y = -0.045;
    this.steerNeedle = this._model('work_gauge_needle', { castShadow: false });
    this.steerNeedle.position.y = -0.10;
    this.steerGauge.add(face, trim, this.steerNeedle);
    sr.add(this.steerGauge);
    this.steerLamps = [];
    for (const [x, z, scale] of [[1.58, 2.70, 1.0], [2.08, 2.70, 0.78]]) {
      const mat = this.materials.lamp_orange.clone();
      const mesh = new THREE.Mesh(this.lib.byId.work_status_lamp.geometry, mat);
      mesh.position.set(x, -0.075, z); mesh.scale.setScalar(scale); sr.add(mesh);
      this.steerLamps.push(mat);
    }

    // ---- oil separator cabinet (work_sep_* + work_wheel_red + screen texture) ----
    const pr = this.sepRoot;
    // v0.9 engine-room bay: backdrop wall + grate floor + connected pipework,
    // bypass valve, vent louvres and a sludge bucket under the drain spout.
    pr.add(this._model('work_sep_wall', { castShadow: false, receiveShadow: true }));
    pr.add(this._model('work_sep_floor', { castShadow: false, receiveShadow: true }));
    pr.add(this._model('work_sep_pipes', { receiveShadow: true }));
    const sepValve = this._model('work_sep_valve'); sepValve.position.set(-2.72, 0.34, 2.36); pr.add(sepValve);
    const sepVent = this._model('work_sep_vent'); sepVent.position.set(-1.48, -0.155, 1.40); pr.add(sepVent);
    const sepBucket = this._model('work_sep_bucket', { receiveShadow: true }); sepBucket.position.set(1.28, -0.84, 0); pr.add(sepBucket);
    const sepOil = this._model('work_sep_oil'); sepOil.position.copy(sepBucket.position); pr.add(sepOil);
    pr.add(this._model('work_sep_cabinet', { castShadow: false, receiveShadow: true }));
    pr.add(this._model('work_sep_panel', { receiveShadow: true }));
    pr.add(this._model('work_sep_stripe'));
    this.sepWheel = this._model('work_wheel_red', { receiveShadow: true });
    this.sepWheel.position.set(1.28, -0.28, 1.62);
    pr.add(this.sepWheel);
    this.sepGauge = new THREE.Group();
    this.sepGauge.position.set(1.50, -0.09, 2.82);
    this.sepGauge.scale.setScalar(0.76);
    const sface = this._model('work_gauge_face', { castShadow: false });
    const strim = this._model('work_gauge_trim', { castShadow: false });
    strim.position.y = -0.045;
    this.sepNeedle = this._model('work_gauge_needle', { castShadow: false });
    this.sepNeedle.position.y = -0.10;
    this.sepGauge.add(sface, strim, this.sepNeedle);
    pr.add(this.sepGauge);
    const sepLampMat = this.materials.lamp_orange.clone();
    this.sepLamp = new THREE.Mesh(this.lib.byId.work_status_lamp.geometry, sepLampMat);
    this.sepLamp.position.set(2.06, -0.135, 3.12); this.sepLamp.scale.setScalar(0.82);
    pr.add(this.sepLamp); this.sepLampMat = sepLampMat;
    this.sepScreenCanvas = document.createElement('canvas');
    this.sepScreenCanvas.width = 512; this.sepScreenCanvas.height = 332;
    this.sepScreenCtx = this.sepScreenCanvas.getContext('2d');
    this.sepScreenTexture = new THREE.CanvasTexture(this.sepScreenCanvas);
    this.sepScreenTexture.colorSpace = THREE.SRGBColorSpace;
    const seg = this.lib.byId.work_sep_screen.geometry;
    if (!seg.getAttribute('uv')) {
      const pos = seg.getAttribute('position'), bb = seg.boundingBox;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = (pos.getX(i) - bb.min.x) / Math.max(1e-6, bb.max.x - bb.min.x);
        uv[i * 2 + 1] = (pos.getZ(i) - bb.min.z) / Math.max(1e-6, bb.max.z - bb.min.z);
      }
      seg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    const screenMat = new THREE.MeshBasicMaterial({ map: this.sepScreenTexture, toneMapped: false });
    this.sepScreenMesh = new THREE.Mesh(seg, screenMat);
    // Vertices of this Sculta OBJ are already authored at the screen location.
    pr.add(this.sepScreenMesh);
    this._drawSepScreen(0);
  }

  _drawSepScreen(progress) {
    const c = this.sepScreenCtx; if (!c) return;
    const ppm = Math.max(5, Math.round(15 - 10 * progress));
    const bypass = Math.max(0, Math.round((1 - progress) * 100));
    const g = c.createLinearGradient(0, 0, 0, 332);
    g.addColorStop(0, '#2b5f73'); g.addColorStop(1, '#1c4055');
    c.fillStyle = g; c.fillRect(0, 0, 512, 332);
    c.strokeStyle = 'rgba(118,224,212,.55)'; c.lineWidth = 4; rr(c, 10, 10, 492, 312, 26); c.stroke();
    c.fillStyle = '#ffb84d'; c.beginPath(); c.arc(42, 48, 9, 0, 134); c.fill();
    c.fillStyle = '#ffe7b8'; c.font = '700 25px "Microsoft YaHei", "Segoe UI", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText('油水分离器 · OIL SEPARATOR', 62, 49);
    c.fillStyle = ppm <= 5 ? '#6ef0c1' : '#ffd166'; c.font = '900 116px "Microsoft YaHei", "Segoe UI", sans-serif';
    c.fillText(`${String(ppm).padStart(2, ' ')}`, 40, 158);
    c.fillStyle = ppm <= 5 ? '#6ef0c1' : '#ffd166'; c.font = '800 42px "Segoe UI", sans-serif'; c.fillText('ppm', 190, 186);
    c.fillStyle = 'rgba(255,255,255,.14)'; rr(c, 46, 246, 420, 18, 9); c.fill();
    c.fillStyle = ppm <= 5 ? '#45d9ae' : (ppm <= 9 ? '#ffd166' : '#ff7b54');
    rr(c, 46, 246, Math.max(24, 420 * clamp(progress, 0, 1)), 18, 9); c.fill();
    c.fillStyle = '#b7e8e2'; c.font = '700 23px "Microsoft YaHei", "Segoe UI", sans-serif';
    c.fillText(ppm <= 5 ? '排油正常 · 可继续值班' : `排油旁通 ${bypass}% · 需要排污`, 46, 296);
    c.fillStyle = ppm <= 5 ? '#67e8ba' : '#ff8a65'; c.beginPath(); c.arc(446, 296, 10, 0, TAU); c.fill();
    if (this.sepScreenTexture) this.sepScreenTexture.needsUpdate = true;
  }

  // ------------------------------------------- handover desk (v1.2, 3D stamp)
  _buildHandover() {
    const root = this.handRoot;
    root.add(this._model('work_hand_wall', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_hand_floor', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_hand_window'));
    root.add(this._model('work_hand_window_frame'));
    root.add(this._model('work_hand_desk', { receiveShadow: true }));
    root.add(this._model('work_hand_desk_top', { receiveShadow: true }));
    root.add(this._model('work_hand_blotter', { castShadow: false, receiveShadow: true }));
    // Logbook cover + pages sit on a sloped reading board (pivot on the desk
    // top front edge); rotation.x = tilt raises the far edge toward the wall.
    const pages = this._model('work_hand_book_pages', { receiveShadow: true });
    const geo = pages.geometry;
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const pos = geo.getAttribute('position');
    if (!geo.getAttribute('uv')) {
      const uv = new Float32Array(pos.count * 2);
      const sx = Math.max(1e-6, bb.max.x - bb.min.x), sy = Math.max(1e-6, bb.max.y - bb.min.y);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = (pos.getX(i) - bb.min.x) / sx;
        uv[i * 2 + 1] = (pos.getY(i) - bb.min.y) / sy;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    this.pageCanvas = document.createElement('canvas');
    this.pageCanvas.width = HAND.pageW; this.pageCanvas.height = HAND.pageH;
    this.pageCtx = this.pageCanvas.getContext('2d');
    this.pageTexture = new THREE.CanvasTexture(this.pageCanvas);
    this.pageTexture.colorSpace = THREE.SRGBColorSpace;
    this.pageTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    pages.material = new THREE.MeshStandardMaterial({ map: this.pageTexture, roughness: 0.84, metalness: 0.0 });
    const pivot = { x: (bb.min.x + bb.max.x) / 2, y: bb.min.y, z: HAND.deskTopZ };
    this.handBook = new THREE.Group();
    this.handBook.position.set(pivot.x, pivot.y, pivot.z);
    this.handBook.rotation.x = HAND.tilt;
    const cover = this._model('work_hand_book_cover', { receiveShadow: true });
    cover.position.set(-pivot.x, -pivot.y, -pivot.z);
    pages.position.set(-pivot.x, -pivot.y, -pivot.z);
    this.handBook.add(cover, pages);
    root.add(this.handBook);
    // Tilted page plane (Sculta/root coordinates): P = C + u*X + v*Up + off*N.
    const a = HAND.tilt, ca = Math.cos(a), sa = Math.sin(a);
    const dyC = (bb.min.y + bb.max.y) / 2 - pivot.y, dzC = bb.max.z - pivot.z;
    this.pageFrame = {
      cx: pivot.x, cy: pivot.y + dyC * ca - dzC * sa, cz: pivot.z + dyC * sa + dzC * ca,
      halfW: (bb.max.x - bb.min.x) / 2, halfD: (bb.max.y - bb.min.y) / 2, ca, sa,
    };
    this.handTarget = {
      u: (HAND.targetPx.x / HAND.pageW - 0.5) * this.pageFrame.halfW * 2,
      v: (0.5 - HAND.targetPx.y / HAND.pageH) * this.pageFrame.halfD * 2,
    };
    root.add(this._model('work_hand_inkpad', { receiveShadow: true }));
    root.add(this._model('work_hand_inkpad_ink', { castShadow: false, receiveShadow: true }));
    this.handStamp = new THREE.Group();
    this.handStamp.add(
      this._model('work_hand_stamp_brass', { castShadow: true, receiveShadow: true }),
      this._model('work_hand_stamp_handle', { castShadow: true }),
    );
    this.handStamp.scale.setScalar(HAND.stampScale);
    root.add(this.handStamp);
    // The pen is authored around its own origin (like the stamp), so it has to
    // be placed on the desk beside the inkpad — otherwise it sits on the floor
    // at the room origin, in plain view below the desk.
    this.handPen = this._model('work_hand_pen', { castShadow: true, receiveShadow: true });
    this.handPen.position.set(0.34, -0.60, 1.255);
    this.handPen.rotation.z = 0.14;
    root.add(this.handPen);
    this.handLamp = this._model('work_hand_lamp');
    this.handLamp.position.set(-2.08, 0.34, HAND.deskTopZ);
    root.add(this.handLamp);
    this.handShade = this._model('work_hand_lamp_shade');
    this.handShade.position.copy(this.handLamp.position);
    root.add(this.handShade);
  }

  _pagePoint(u, v, off = 0) {
    const f = this.pageFrame;
    return {
      x: f.cx + u,
      y: f.cy + v * f.ca - off * f.sa,
      z: f.cz + v * f.sa + off * f.ca,
    };
  }

  // Pointer in logical canvas pixels -> page-plane coordinates {u,v} (metres
  // around the page centre). Returns null when the ray misses the plane.
  _pageHit(lx, ly) {
    const f = this.pageFrame; if (!f) return null;
    this.vec2.set((lx / W) * 2 - 1, -((ly / H) * 2 - 1));
    this.raycaster.setFromCamera(this.vec2, this.camera);
    const n = new THREE.Vector3(0, f.ca, f.sa); // Sculta N=(0,-sa,ca) -> Three (x,z,-y)
    const o = new THREE.Vector3(f.cx, f.cz, -f.cy);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, o);
    const hit = this.raycaster.ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit) return null;
    const dx = hit.x - f.cx, dy = -hit.z - f.cy, dz = hit.y - f.cz;
    return { u: dx, v: dy * f.ca + dz * f.sa };
  }

  // Pointer in logical canvas pixels -> flat desk-plane coordinates {x,y}
  // (Sculta x/y at height planeZ). Used to pick the stamp up off the desk.
  _planeHitY(lx, ly, planeZ) {
    this.vec2.set((lx / W) * 2 - 1, -((ly / H) * 2 - 1));
    this.raycaster.setFromCamera(this.vec2, this.camera);
    const ray = this.raycaster.ray;
    if (Math.abs(ray.direction.y) < 1e-6) return null;
    const t = (planeZ - ray.origin.y) / ray.direction.y;
    if (t <= 0) return null;
    return { x: ray.origin.x + ray.direction.x * t, y: -(ray.origin.z + ray.direction.z * t) };
  }

  _projectHandover() {
    const s = this.state;
    if (!s || s.kind !== 'handover' || !this.pageFrame) return;
    this.camera.updateMatrixWorld(true); this.camera.updateProjectionMatrix();
    s.homeScreen = this._projectLocal(s.home.x, s.home.y, HAND.deskTopZ);
    const q = this._pagePoint(s.target.u, s.target.v, 0);
    s.targetScreen = this._projectLocal(q.x, q.y, q.z);
  }

  _drawHandoverPage() {
    const s = this.state; if (!s || s.kind !== 'handover') return;
    const c = this.pageCtx, w = HAND.pageW, h = HAND.pageH;
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff8e8'); g.addColorStop(0.55, '#f9eed6'); g.addColorStop(1, '#efdfc0');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const rng = rnd(7331);
    for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(120,92,52,${0.02 + rng() * 0.035})`; c.fillRect(rng() * w, rng() * h, 30 + rng() * 130, 1 + rng() * 1.5); }
    const gutter = c.createLinearGradient(480, 0, 544, 0);
    gutter.addColorStop(0, 'rgba(110,80,40,0)'); gutter.addColorStop(0.5, 'rgba(110,80,40,.20)'); gutter.addColorStop(1, 'rgba(110,80,40,0)');
    c.fillStyle = gutter; c.fillRect(480, 0, 64, h);
    c.strokeStyle = 'rgba(40,89,96,.30)'; c.lineWidth = 3; c.strokeRect(24, 22, w - 48, h - 44);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#103b4a'; c.font = '800 36px "Microsoft YaHei", "Segoe UI", sans-serif';
    c.fillText('航海日志 · 值班交接记录', w / 2, 58);
    c.fillStyle = '#2f6f7c'; c.font = '600 18px "Microsoft YaHei", "Segoe UI", sans-serif';
    c.fillText('我的跑船躺平人生 · 风暴夜值班 · 04:00–08:00 班次', w / 2, 94);
    c.strokeStyle = 'rgba(23,83,98,.26)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(56, 118); c.lineTo(w - 56, 118); c.stroke();
    // ---- left page: filled handover record (阿岚) ----
    c.textAlign = 'left';
    c.fillStyle = '#1d6b78'; c.font = '700 23px "Microsoft YaHei", "Segoe UI", sans-serif';
    c.fillText('交班记录', 64, 146);
    c.fillStyle = '#6d7f7f'; c.font = '600 15px "Microsoft YaHei", sans-serif';
    c.fillText('值班水手 阿岚 填写', 176, 148);
    const lines = [
      '1. 2 号货箱系固带复紧，张力正常。',
      '2. 应急舵机油压回稳，压力表在绿区。',
      '3. 油水分离器排污完成，15ppm 报警已消。',
      '4. 护栏底板除锈刷漆完成，待大副验收。',
      '5. 未尽事项：无，海况转好。',
    ];
    c.fillStyle = '#213b44'; c.font = '500 20px "Microsoft YaHei", sans-serif';
    for (let i = 0; i < lines.length; i++) c.fillText(lines[i], 64, 184 + i * 34);
    c.fillStyle = '#173b4b'; c.font = '700 21px "Microsoft YaHei", sans-serif';
    c.fillText('交班人：阿岚', 64, 388);
    c.strokeStyle = 'rgba(23,59,75,.42)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(188, 398); c.lineTo(436, 398); c.stroke();
    // ---- right page: 大副复核 + seal target on the signature line ----
    c.fillStyle = '#1d6b78'; c.font = '700 23px "Microsoft YaHei", "Segoe UI", sans-serif';
    c.fillText('大副复核', 556, 146);
    c.fillStyle = '#213b44'; c.font = '500 20px "Microsoft YaHei", sans-serif';
    c.fillText('记录核对无误，交接事项清楚。', 556, 184);
    c.fillText('复核人：大副', 556, 220);
    c.strokeStyle = 'rgba(23,59,75,.42)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(668, 230); c.lineTo(900, 230); c.stroke();
    const tx = HAND.targetPx.x, ty = HAND.targetPx.y;
    c.save();
    c.strokeStyle = 'rgba(235,96,68,.50)'; c.lineWidth = 3; c.setLineDash([8, 7]);
    c.beginPath(); c.arc(tx, ty, 66, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(186,72,50,.72)'; c.font = '600 16px "Microsoft YaHei", sans-serif'; c.textAlign = 'center';
    c.fillText('值班交接章 · 盖印处', tx, ty + 88);
    c.fillStyle = '#173b4b'; c.font = '700 19px "Microsoft YaHei", sans-serif';
    c.fillText('接班人签收：卡带（代盖值班交接章）', tx, 418);
    c.restore();
    // ---- fresh red seal (drawn only after the real stamp action) ----
    if (s.ink > 0) {
      const ink = clamp(s.ink, 0, 1);
      c.save(); c.globalAlpha = ink;
      c.translate(tx, ty); c.rotate(-0.10);
      const red = '#cf3f2b';
      c.strokeStyle = red; c.fillStyle = red;
      c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 58, 0, TAU); c.stroke();
      c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, 46, 0, TAU); c.stroke();
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr0 = i % 2 ? 5 : 11, a = -Math.PI / 2 + i * Math.PI / 5;
        const px = Math.cos(a) * rr0, py = -30 + Math.sin(a) * rr0;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.fill();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 21px "Microsoft YaHei", "Segoe UI", sans-serif';
      c.fillText('值班交接', 0, 4);
      c.font = '700 17px "Microsoft YaHei", sans-serif';
      c.fillText('章', 0, 27);
      c.restore();
    }
    if (this.pageTexture) this.pageTexture.needsUpdate = true;
    s.dirty = false;
  }

  // -------------------------------------------- meal pour desk (v1.3)
  _buildMeal() {
    const root = this.mealRoot;
    root.add(this._model('work_meal_wall', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_meal_wall_trim', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_meal_floor', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_meal_window'));
    root.add(this._model('work_meal_window_frame'));
    root.add(this._model('work_meal_table', { receiveShadow: true }));
    root.add(this._model('work_meal_table_top', { receiveShadow: true }));
    root.add(this._model('work_meal_mat', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_meal_shelf', { receiveShadow: true }));
    root.add(this._model('work_meal_bowls', { receiveShadow: true }));
    root.add(this._model('work_meal_flask', { receiveShadow: true }));
    root.add(this._model('work_meal_cup', { receiveShadow: true }));
    root.add(this._model('work_meal_cup_band', { receiveShadow: true }));
    this.mealNoodle = this._model('work_meal_noodle', { castShadow: false, receiveShadow: true });
    root.add(this.mealNoodle);
    this.mealKettle = new THREE.Group();
    this.mealKettle.add(
      this._model('work_meal_kettle', { castShadow: true, receiveShadow: true }),
      this._model('work_meal_kettle_trim', { castShadow: true }),
    );
    root.add(this.mealKettle);
    this.mealBroth = this._model('work_meal_broth', { castShadow: false });
    root.add(this.mealBroth);
    this.mealStream = this._model('work_meal_stream', { castShadow: false });
    this.mealStream.material = this.mealStream.material.clone();
    Object.assign(this.mealStream.material, { transparent: true, opacity: 0.72, depthWrite: false });
    this.mealStream.renderOrder = 4;
    root.add(this.mealStream);
    this.mealSteam = this._model('work_meal_steam', { castShadow: false });
    this.mealSteam.material = this.mealSteam.material.clone();
    Object.assign(this.mealSteam.material, { transparent: true, opacity: 0.35, depthWrite: false });
    this.mealSteam.renderOrder = 5;
    root.add(this.mealSteam);
  }

  _projectMeal() {
    const s = this.state;
    if (!s || s.kind !== 'pour') return;
    this.camera.updateMatrixWorld(true); this.camera.updateProjectionMatrix();
    const k = this.mealKettle.position;
    const hx = k.x + MEAL.handleLocal.x, hy = k.y, hz = k.z + MEAL.handleLocal.z;
    s.handleScreen = this._projectLocal(hx, hy, hz);
    const pL = this._projectLocal(hx - 0.22, hy, hz), pR = this._projectLocal(hx + 0.22, hy, hz);
    const pT = this._projectLocal(hx, hy, hz + 0.22), pB = this._projectLocal(hx, hy, hz - 0.22);
    s.handleRadiusPx = Math.max(28, (dist2(pL.sx, pL.sy, pR.sx, pR.sy) + dist2(pT.sx, pT.sy, pB.sx, pB.sy)) / 4);
  }

  _updateMealVisuals(dt) {
    const s = this.state; if (!s || s.kind !== 'pour') return;
    const targetK = s.holding && s.progress < 1 ? 1 : 0;
    s.kettleK = damp(s.kettleK, targetK, 13, dt);
    const k = clamp(s.kettleK, 0, 1);
    const ke = k * k * (3 - 2 * k);
    this.mealKettle.position.set(
      lerp(MEAL.kettleHome.x, MEAL.kettlePour.x, ke),
      lerp(MEAL.kettleHome.y, MEAL.kettlePour.y, ke),
      MEAL.tableTopZ + MEAL.kettlePour.lift * ke,
    );
    this.mealKettle.rotation.y = MEAL.kettlePour.tilt * ke;
    const pouring = s.holding && s.progress < 1;
    this.mealStream.visible = pouring;
    if (pouring) {
      this.mealStream.material.opacity = 0.62 + 0.16 * Math.sin(this.clock * 26);
      this.mealStream.scale.set(1 + 0.16 * Math.sin(this.clock * 31), 1, 1 + 0.12 * Math.cos(this.clock * 27));
    }
    const p = clamp(s.progress, 0, 1);
    this.mealBroth.visible = p > 0.015;
    this.mealBroth.position.set(MEAL.cup.x, MEAL.cup.y, lerp(1.59, 1.695, p));
    this.mealBroth.scale.setScalar(lerp(0.92, 1.0, p));
    this.mealNoodle.visible = p < 0.5;
    const showSteam = p > 0.08 || this.completed;
    this.mealSteam.visible = showSteam;
    if (showSteam) {
      const t = this.clock;
      this.mealSteam.position.set(MEAL.cup.x + 0.05 * Math.sin(t * 2.1), MEAL.cup.y, 1.80 + 0.10 * p + 0.05 * Math.sin(t * 2.6));
      const ss = 0.78 + 0.22 * p + 0.06 * Math.sin(t * 3.4);
      this.mealSteam.scale.set(ss, ss, ss);
      this.mealSteam.rotation.z = t * 0.35;
      this.mealSteam.material.opacity = 0.22 + 0.28 * p + 0.05 * Math.sin(t * 3.7);
    }
  }

  // -------------------------------------------- cold-water wash bay (v1.4)
  _buildWash() {
    const root = this.washRoot;
    root.add(this._model('work_wash_wall', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_wash_wall_trim', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_wash_tile', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_wash_tile_accent', { castShadow: false }));
    root.add(this._model('work_wash_floor', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_wash_mat', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_wash_drain', { receiveShadow: true }));
    root.add(this._model('work_wash_mirror_frame', { receiveShadow: true }));
    root.add(this._model('work_wash_shelf', { receiveShadow: true }));
    root.add(this._model('work_wash_cup', { receiveShadow: true }));
    root.add(this._model('work_wash_soap', { receiveShadow: true }));
    root.add(this._model('work_wash_towel_rail', { receiveShadow: true }));
    root.add(this._model('work_wash_towel', { receiveShadow: true }));
    root.add(this._model('work_wash_towel_stripe'));
    root.add(this._model('work_wash_basin', { receiveShadow: true }));
    root.add(this._model('work_wash_basin_brackets', { receiveShadow: true }));
    root.add(this._model('work_wash_faucet', { receiveShadow: true }));
    root.add(this._model('work_wash_faucet_band'));
    root.add(this._model('work_wash_valve_body', { receiveShadow: true }));
    root.add(this._model('work_wash_pipes', { receiveShadow: true }));
    root.add(this._model('work_wash_lamp'));
    // Mirror plate: static gold frame + CanvasTexture "reflection + condensation"
    // plane facing the camera (no planar reflector pass: see RESEARCH_LOG v1.4).
    this.washMirrorCanvas = document.createElement('canvas');
    this.washMirrorCanvas.width = WASH.mirror.pw; this.washMirrorCanvas.height = WASH.mirror.ph;
    this.washMirrorCtx = this.washMirrorCanvas.getContext('2d');
    this.washMirrorTexture = new THREE.CanvasTexture(this.washMirrorCanvas);
    this.washMirrorTexture.colorSpace = THREE.SRGBColorSpace;
    this.washMirrorTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    const mirrorMat = new THREE.MeshStandardMaterial({ map: this.washMirrorTexture, roughness: 0.16, metalness: 0.25 });
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(WASH.mirror.w, WASH.mirror.h), mirrorMat);
    mirror.rotation.x = Math.PI / 2; // Sculta XZ plane, normal toward -Y (camera side)
    mirror.position.set(WASH.mirror.x, WASH.mirror.y, WASH.mirror.z);
    root.add(mirror);
    this.washMirror = mirror;
    // Valve handwheel group: spins around the wall normal (Sculta Y).
    this.washWheel = new THREE.Group();
    this.washWheel.position.set(WASH.wheel.x, WASH.wheel.y, WASH.wheel.z);
    this.washWheel.add(
      this._model('work_wash_valve_wheel', { castShadow: true, receiveShadow: true }),
      this._model('work_wash_valve_cap'),
    );
    root.add(this.washWheel);
    // Dynamic water: basin surface plate, falling stream, ripple rings.
    this.washWater = this._model('work_wash_water', { castShadow: false, receiveShadow: true });
    this.washWater.position.set(WASH.water.x, WASH.water.y, WASH.water.z);
    this.washWater.visible = false;
    root.add(this.washWater);
    this.washStream = this._model('work_wash_stream', { castShadow: false });
    this.washStream.material = this.washStream.material.clone();
    Object.assign(this.washStream.material, { transparent: true, opacity: 0.72, depthWrite: false });
    this.washStream.renderOrder = 4;
    this.washStream.position.set(WASH.streamBase.x, WASH.streamBase.y, WASH.streamBase.z);
    this.washStream.visible = false;
    root.add(this.washStream);
    this.washRipple = this._model('work_wash_ripple', { castShadow: false });
    this.washRipple.material = this.washRipple.material.clone();
    Object.assign(this.washRipple.material, { transparent: true, opacity: 0.55, depthWrite: false });
    this.washRipple.renderOrder = 5;
    this.washRipple.position.set(WASH.ripple.x, WASH.ripple.y, WASH.ripple.z);
    this.washRipple.visible = false;
    root.add(this.washRipple);
  }

  _projectWash() {
    const s = this.state;
    if (!s || s.kind !== 'wash') return;
    this.camera.updateMatrixWorld(true); this.camera.updateProjectionMatrix();
    s.wheelScreen = this._projectLocal(WASH.wheel.x, WASH.wheel.y, WASH.wheel.z);
    const pL = this._projectLocal(WASH.wheel.x - WASH.wheelSpan, WASH.wheel.y, WASH.wheel.z);
    const pR = this._projectLocal(WASH.wheel.x + WASH.wheelSpan, WASH.wheel.y, WASH.wheel.z);
    const pT = this._projectLocal(WASH.wheel.x, WASH.wheel.y, WASH.wheel.z + WASH.wheelSpan);
    const pB = this._projectLocal(WASH.wheel.x, WASH.wheel.y, WASH.wheel.z - WASH.wheelSpan);
    s.wheelRadiusPx = Math.max(28, (dist2(pL.sx, pL.sy, pR.sx, pR.sy) + dist2(pT.sx, pT.sy, pB.sx, pB.sy)) / 4);
  }

  _drawWashMirror(clear) {
    const c = this.washMirrorCtx, w = WASH.mirror.pw, h = WASH.mirror.ph;
    if (!c) return;
    const p = clamp(clear, 0, 1);
    // Shiny metal mirror backing: cool teal reflection with window-light streaks.
    const g = c.createLinearGradient(0, 0, w * 0.35, h);
    g.addColorStop(0, '#8fc4cf'); g.addColorStop(0.46, '#6ba6b8'); g.addColorStop(1, '#4b8499');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const gl = c.createLinearGradient(w * 0.50, 0, w * 0.88, h);
    gl.addColorStop(0, 'rgba(230,252,255,0)'); gl.addColorStop(0.45, 'rgba(220,248,255,.24)'); gl.addColorStop(1, 'rgba(230,252,255,0)');
    c.fillStyle = gl; c.fillRect(w * 0.44, 0, w * 0.46, h);
    // Faint reflected porthole glow on the right.
    const px = w * 0.71, py = h * 0.34, pr = h * 0.26;
    const pg = c.createRadialGradient(px, py, pr * 0.2, px, py, pr);
    pg.addColorStop(0, 'rgba(255,238,186,.35)'); pg.addColorStop(1, 'rgba(255,238,186,0)');
    c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, TAU); c.fill();
    // Reflection of the basin + faucet silhouette (keeps the plate readable).
    c.fillStyle = 'rgba(8,34,44,.40)';
    rr(c, w * 0.10, h * 0.74, w * 0.60, h * 0.09, 12); c.fill();
    c.strokeStyle = 'rgba(255,220,150,.42)'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(w * 0.38, h * 0.74); c.lineTo(w * 0.38, h * 0.60); c.quadraticCurveTo(w * 0.38, h * 0.53, w * 0.47, h * 0.53); c.stroke();
    // Condensation: thick steam fog outside the growing clear spot around the stream.
    const cx = w * 0.53, cy = h * 0.58;
    if (p <= 0.004) {
      c.fillStyle = 'rgba(224,244,248,.72)'; c.fillRect(0, 0, w, h);
    } else {
      const R = 26 + p * w * 0.60;
      const fogA = 0.72 * (1 - p * 0.62);
      const fg = c.createRadialGradient(cx, cy, R * 0.42, cx, cy, R);
      fg.addColorStop(0, 'rgba(224,244,248,0)');
      fg.addColorStop(0.62, `rgba(224,244,248,${fogA * 0.55})`);
      fg.addColorStop(1, `rgba(228,247,250,${fogA})`);
      c.fillStyle = fg; c.fillRect(0, 0, w, h);
    }
    if (p < 0.97) {
      const R0 = 26 + p * w * 0.60;
      const rng = rnd(90210);
      for (let i = 0; i < 170; i++) {
        const dx = rng() * w, dy = rng() * h;
        if (dist2(dx, dy, cx, cy) < R0 * 0.9) continue;
        const r = 1.2 + rng() * 3.2;
        c.fillStyle = `rgba(236,252,255,${0.10 + rng() * 0.16})`;
        c.beginPath(); c.ellipse(dx, dy, r, r * (1.3 + rng() * 1.2), 0, 0, TAU); c.fill();
      }
    }
    if (p >= 0.985) {
      c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = 5; c.lineCap = 'round';
      for (const [sx, sy, dx, dy] of [[0.30, 0.24, 26, -18], [0.74, 0.30, -22, 20], [0.80, 0.76, -26, -16], [0.24, 0.80, 22, 14]]) {
        c.beginPath(); c.moveTo(w * sx, h * sy); c.lineTo(w * sx + dx, h * sy + dy); c.stroke();
      }
    }
    if (this.washMirrorTexture) this.washMirrorTexture.needsUpdate = true;
  }

  _updateWashVisuals(dt) {
    const s = this.state; if (!s || s.kind !== 'wash') return;
    const p = clamp(s.progress, 0, 1);
    const flowing = s.holding && s.progress < 1;
    s.spinK = damp(s.spinK || 0, flowing ? 1 : 0, 10, dt);
    s.wheelAngle = (s.wheelAngle || 0) + dt * 5.4 * s.spinK;
    this.washWheel.rotation.y = s.wheelAngle;
    this.washStream.visible = flowing;
    if (flowing) {
      this.washStream.material.opacity = 0.62 + 0.16 * Math.sin(this.clock * 27);
      this.washStream.scale.set(1 + 0.18 * Math.sin(this.clock * 31), 1, 1 + 0.10 * Math.cos(this.clock * 24));
    }
    this.washWater.visible = p > 0.012;
    if (p > 0.012) {
      const k = 0.74 + 0.26 * p;
      this.washWater.scale.set(k, k, 1);
    }
    const showRipple = flowing || p > 0.012;
    this.washRipple.visible = showRipple;
    if (showRipple) {
      const ph = (this.clock * 1.9) % 1;
      const rs = lerp(0.62, 1.5, ph);
      this.washRipple.scale.set(rs, rs, 1);
      this.washRipple.material.opacity = (1 - ph) * (flowing ? 0.66 : 0.28);
    }
    const mKey = Math.round(p * 250);
    if (mKey !== s.mirrorKey) { s.mirrorKey = mKey; this._drawWashMirror(p); }
  }

  // -------------------------------------------- departure horn wing (v1.5)
  _buildHorn() {
    const root = this.hornRoot;
    root.add(this._model('work_horn_deck', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_horn_deck_line', { castShadow: false }));
    root.add(this._model('work_horn_bulwark', { castShadow: false, receiveShadow: true }));
    root.add(this._model('work_horn_bulwark_inset', { castShadow: false }));
    root.add(this._model('work_horn_caprail', { castShadow: true, receiveShadow: true }));
    root.add(this._model('work_horn_railing', { receiveShadow: true }));
    root.add(this._model('work_horn_mast', { castShadow: true, receiveShadow: true }));
    root.add(this._model('work_horn_mount', { receiveShadow: true }));
    root.add(this._model('work_horn_airpipe', { receiveShadow: true }));
    root.add(this._model('work_horn_box', { castShadow: true, receiveShadow: true }));
    root.add(this._model('work_horn_plate'));
    root.add(this._model('work_horn_gauge_face'));
    root.add(this._model('work_horn_gauge_trim'));
    root.add(this._model('work_horn_arm', { castShadow: true, receiveShadow: true }));
    root.add(this._model('work_horn_pulley', { receiveShadow: true }));
    root.add(this._model('work_horn_cord_run'));
    root.add(this._model('work_horn_lifebuoy', { receiveShadow: true }));
    root.add(this._model('work_horn_lifebuoy_band'));
    // Brass horn group (trumpet + dark mouth), aligned to the mast throat.
    this.hornBell = new THREE.Group();
    this.hornBell.position.set(HORN.hornPos.x, HORN.hornPos.y, HORN.hornPos.z);
    this.hornBell.add(
      this._model('work_horn_trumpet', { castShadow: true, receiveShadow: true }),
      this._model('work_horn_mouth', { castShadow: false }),
    );
    root.add(this.hornBell);
    // Gauge needle: group at dial centre, mesh authored along +z from pivot.
    this.hornNeedle = new THREE.Group();
    this.hornNeedle.position.set(HORN.gauge.x, HORN.gauge.y, HORN.gauge.z);
    this.hornNeedle.add(this._model('work_horn_needle'));
    this.hornNeedle.rotation.y = HORN.needleRest;
    root.add(this.hornNeedle);
    // Pull ring + variable-length cord (cord authored from z=0 down to z=-1).
    this.hornRing = new THREE.Group();
    this.hornRing.position.set(HORN.ringHome.x, HORN.ringHome.y, HORN.ringHome.z);
    this.hornRing.add(this._model('work_horn_ring', { castShadow: true, receiveShadow: true }));
    root.add(this.hornRing);
    this.hornCord = this._model('work_horn_cord');
    this.hornCord.position.set(HORN.ringHome.x, HORN.cordY, HORN.cordTop);
    root.add(this.hornCord);
    // Expanding sound-wave rings (clones of the Sculta torus).
    this.hornWaves = [];
    for (let i = 0; i < 3; i++) {
      const wv = this._model('work_horn_wave', { castShadow: false });
      wv.material = wv.material.clone();
      Object.assign(wv.material, { transparent: true, opacity: 0.5, depthWrite: false });
      wv.renderOrder = 5; wv.visible = false;
      root.add(wv); this.hornWaves.push(wv);
    }
    // Steam puffs: billboard sprites from a procedural radial CanvasTexture
    // (no extra geometry; see RESEARCH_LOG v1.5 for Sprite assessment).
    const sc = document.createElement('canvas'); sc.width = 96; sc.height = 96;
    const sg = sc.getContext('2d');
    const rg = sg.createRadialGradient(48, 48, 4, 48, 48, 46);
    rg.addColorStop(0, 'rgba(255,249,236,.95)'); rg.addColorStop(0.45, 'rgba(255,246,229,.55)'); rg.addColorStop(1, 'rgba(255,244,226,0)');
    sg.fillStyle = rg; sg.fillRect(0, 0, 96, 96);
    const steamTex = new THREE.CanvasTexture(sc);
    this.hornSteam = [];
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false, color: 0xfff4e2 });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(0.3, 0.3, 1); sp.visible = false; sp.renderOrder = 6;
      root.add(sp); this.hornSteam.push(sp);
    }
    // Dawn harbor backdrop: one static CanvasTexture plane behind the bulwark.
    this.hornBackdropCanvas = document.createElement('canvas');
    this.hornBackdropCanvas.width = 1024; this.hornBackdropCanvas.height = 512;
    this.hornBackdropCtx = this.hornBackdropCanvas.getContext('2d');
    this.hornBackdropTexture = new THREE.CanvasTexture(this.hornBackdropCanvas);
    this.hornBackdropTexture.colorSpace = THREE.SRGBColorSpace;
    this.hornBackdropTexture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this._drawHornBackdrop();
    const bgMat = new THREE.MeshBasicMaterial({ map: this.hornBackdropTexture, toneMapped: false });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), bgMat);
    bg.rotation.x = Math.PI / 2; // upright in Sculta XZ, facing -Y (camera side)
    bg.position.set(0, 2.45, 1.45);
    root.add(bg);
  }

  _drawHornBackdrop() {
    const c = this.hornBackdropCtx, w = 1024, h = 512;
    if (!c) return;
    const horizon = 194;
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#7fd0ef'); sky.addColorStop(0.42, '#ffe7bd'); sky.addColorStop(0.78, '#ffe0a6'); sky.addColorStop(1, '#a7e4da');
    c.fillStyle = sky; c.fillRect(0, 0, w, horizon);
    // Low sunrise: glow + disc.
    const sunX = 300, sunY = 150;
    const glow = c.createRadialGradient(sunX, sunY, 20, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,238,184,.95)'); glow.addColorStop(0.35, 'rgba(255,216,146,.55)'); glow.addColorStop(1, 'rgba(255,216,146,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(sunX, sunY, 190, 0, TAU); c.fill();
    c.fillStyle = '#ffe3aa'; c.beginPath(); c.arc(sunX, sunY, 48, 0, TAU); c.fill();
    // Soft cloud bands.
    const rng = rnd(4411);
    for (let i = 0; i < 9; i++) {
      const cx = rng() * w, cy = 20 + rng() * 110, cw = 90 + rng() * 160, ch = 10 + rng() * 16;
      c.fillStyle = `rgba(255,240,214,${0.10 + rng() * 0.16})`;
      c.beginPath(); c.ellipse(cx, cy, cw, ch, 0, 0, TAU); c.fill();
    }
    // Harbor silhouettes: warehouses left, gantry cranes right, breakwater + light mid-left.
    c.fillStyle = 'rgba(20,68,82,.62)';
    for (const [x, ww, hh] of [[40, 70, 34], [118, 44, 52], [170, 86, 28], [640, 60, 44], [710, 74, 30], [792, 52, 58], [852, 70, 36]]) c.fillRect(x, horizon - hh, ww, hh);
    c.strokeStyle = 'rgba(20,68,82,.70)'; c.lineWidth = 4;
    for (const bx of [648, 742]) {
      c.beginPath();
      c.moveTo(bx, horizon - 62); c.lineTo(bx, horizon);
      c.moveTo(bx + 28, horizon - 62); c.lineTo(bx + 28, horizon);
      c.moveTo(bx - 34, horizon - 62); c.lineTo(bx + 74, horizon - 62);
      c.moveTo(bx - 34, horizon - 62); c.lineTo(bx - 58, horizon - 40);
      c.moveTo(bx + 74, horizon - 62); c.lineTo(bx + 52, horizon - 76);
      c.stroke();
      c.fillStyle = 'rgba(20,68,82,.70)'; c.fillRect(bx + 48, horizon - 82, 16, 12);
    }
    c.fillStyle = 'rgba(20,68,82,.66)';
    c.fillRect(470, horizon - 16, 120, 16); c.fillRect(506, horizon - 46, 14, 30); c.fillRect(502, horizon - 52, 22, 8);
    // Sea band + sun reflection column + wave strokes.
    const sea = c.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#66c2d2'); sea.addColorStop(0.35, '#48a3ba'); sea.addColorStop(1, '#2e7b98');
    c.fillStyle = sea; c.fillRect(0, horizon, w, h - horizon);
    const refl = c.createLinearGradient(sunX - 90, 0, sunX + 90, 0);
    refl.addColorStop(0, 'rgba(255,224,160,0)'); refl.addColorStop(0.5, 'rgba(255,224,160,.42)'); refl.addColorStop(1, 'rgba(255,224,160,0)');
    c.fillStyle = refl; c.fillRect(sunX - 90, horizon, 180, 160);
    c.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const yy = horizon + 8 + i * 9;
      c.strokeStyle = i % 2 ? 'rgba(180,235,228,.20)' : 'rgba(9,45,58,.28)';
      c.beginPath();
      for (let x = -20; x <= w + 20; x += 22) {
        const y2 = yy + Math.sin(x * 0.022 + i * 1.3) * (2 + i * 0.25);
        if (x === -20) c.moveTo(x, y2); else c.lineTo(x, y2);
      }
      c.stroke();
    }
    if (this.hornBackdropTexture) this.hornBackdropTexture.needsUpdate = true;
  }

  _projectHorn() {
    const s = this.state;
    if (!s || s.kind !== 'horn') return;
    this.camera.updateMatrixWorld(true); this.camera.updateProjectionMatrix();
    s.ringScreen = this._projectLocal(HORN.ringHome.x, HORN.ringHome.y, HORN.ringHome.z);
    const pL = this._projectLocal(HORN.ringHome.x - HORN.ringSpan, HORN.ringHome.y, HORN.ringHome.z);
    const pR = this._projectLocal(HORN.ringHome.x + HORN.ringSpan, HORN.ringHome.y, HORN.ringHome.z);
    const pT = this._projectLocal(HORN.ringHome.x, HORN.ringHome.y, HORN.ringHome.z + HORN.ringSpan);
    const pB = this._projectLocal(HORN.ringHome.x, HORN.ringHome.y, HORN.ringHome.z - HORN.ringSpan);
    s.ringRadiusPx = Math.max(28, (dist2(pL.sx, pL.sy, pR.sx, pR.sy) + dist2(pT.sx, pT.sy, pB.sx, pB.sy)) / 4);
  }

  _updateHornVisuals(dt) {
    const s = this.state; if (!s || s.kind !== 'horn') return;
    const p = clamp(s.progress, 0, 1);
    const blowing = s.holding && s.progress < 1;
    s.pullK = damp(s.pullK || 0, blowing ? 1 : 0, 12, dt);
    const jitter = blowing ? Math.sin(this.clock * 46) * 0.004 : 0;
    const rz = HORN.ringHome.z - HORN.ringPull * s.pullK + jitter;
    this.hornRing.position.set(HORN.ringHome.x, HORN.ringHome.y, rz);
    this.hornCord.scale.z = Math.max(0.04, HORN.cordTop - (rz + 0.30));
    // Pressure needle: rises with pull progress, eases back when released.
    s.pressure = damp(s.pressure || 0, blowing ? (0.22 + 0.78 * p) : 0, 7, dt);
    this.hornNeedle.rotation.y = lerp(HORN.needleRest, HORN.needleFull, s.pressure);
    // Sound-wave rings leave the bell along -X.
    for (let i = 0; i < this.hornWaves.length; i++) {
      const wv = this.hornWaves[i];
      wv.visible = blowing;
      if (!blowing) continue;
      const ph = (this.clock * 1.15 + i / this.hornWaves.length) % 1;
      wv.position.set(HORN.bell.x - 0.04 - ph * 1.35, HORN.bell.y, HORN.bell.z);
      const ws = 0.85 + ph * 1.15;
      wv.scale.set(1, ws, ws);
      wv.material.opacity = (1 - ph) * 0.62;
    }
    // Steam puffs drift left/up from the bell mouth.
    for (let i = 0; i < this.hornSteam.length; i++) {
      const sp = this.hornSteam[i];
      sp.visible = blowing;
      if (!blowing) continue;
      const ph = (this.clock * 0.82 + i / this.hornSteam.length) % 1;
      const wob = Math.sin(this.clock * 3.1 + i * 1.7) * 0.05;
      sp.position.set(HORN.bell.x - 0.05 - ph * 1.15, HORN.bell.y + wob, HORN.bell.z + ph * 0.42 + wob * 0.5);
      const ss = 0.24 + ph * 0.92;
      sp.scale.set(ss, ss, 1);
      sp.material.opacity = (1 - ph) * 0.62 * (0.45 + 0.55 * s.pullK);
    }
  }

  _setLamp(mats, done, clock) {
    for (const m of mats) {
      if (done) { m.color.set(0x46d9a0); m.emissive.set(0x2fca8f); m.emissiveIntensity = 1.7; }
      else { m.color.set(0xff6b47); m.emissive.set(0xff4d2e); m.emissiveIntensity = 1.35 + 0.45 * Math.sin(clock * 6.5); }
    }
  }

  _drawSteelBase() {
    const c = this.baseCanvas.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, PH);
    g.addColorStop(0, '#e4eff0'); g.addColorStop(.42, '#c2d8db'); g.addColorStop(1, '#9dbcc3');
    c.fillStyle = g; c.fillRect(0, 0, PW, PH);
    const rng = rnd(112);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(238,250,248,${0.025 + rng() * 0.07})`; c.fillRect(20 + rng() * (PW - 160), 18 + rng() * (PH - 36), 40 + rng() * 170, 1.5 + rng() * 2); }
    c.strokeStyle = 'rgba(16,58,72,.22)'; c.lineWidth = 5; rr(c, 14, 14, PW - 28, PH - 28, 36); c.stroke();
    for (const [x, y] of [[38, 38], [PW - 38, 38], [38, PH - 38], [PW - 38, PH - 38]]) { c.fillStyle = '#54737c'; c.beginPath(); c.arc(x, y, 9, 0, TAU); c.fill(); c.fillStyle = '#d6e6e4'; c.beginPath(); c.arc(x - 2, y - 2, 4, 0, TAU); c.fill(); }
  }

  // ------------------------------------------------------------------- input
  _bind() {
    const toLogical = (e) => {
      const r = this.canvas.getBoundingClientRect();
      // v1.17 full-bleed canvas uses CSS object-fit: cover; invert the cover crop.
      const scale = Math.max(r.width / W, r.height / H) || 1;
      const offX = (r.width - W * scale) / 2, offY = (r.height - H * scale) / 2;
      return { x: (e.clientX - r.left - offX) / scale, y: (e.clientY - r.top - offY) / scale };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.open || this.completed || this.pointer.id !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      const p = toLogical(e);
      Object.assign(this.pointer, p, { id: e.pointerId, down: true });
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this._onDown(p.x, p.y);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.pointer.id !== null && e.pointerId !== this.pointer.id) return;
      const p = toLogical(e);
      this.pointer.x = p.x; this.pointer.y = p.y;
      if (this.open && !this.completed) this._onMove(p.x, p.y, this.pointer.down);
    });
    const end = (e) => {
      if (this.pointer.id !== null && e.pointerId !== this.pointer.id) return;
      if (!this.pointer.down && this.pointer.id === null) return;
      if (this.pointer.down && this.open && !this.completed) this._onUp(e.type === 'pointercancel' || e.type === 'lostpointercapture');
      this.pointer.down = false; this.pointer.id = null;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('lostpointercapture', end);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _releasePointer() {
    if (this.pointer.id !== null) {
      try { if (this.canvas.hasPointerCapture?.(this.pointer.id)) this.canvas.releasePointerCapture(this.pointer.id); } catch { /* ignore */ }
    }
    this.pointer.id = null; this.pointer.down = false;
    if (this.state) { this.state.grabbing = false; this.state.dragging = false; this.state.scrubbing = false; this.state.painting = false; this.state.holding = false; this.state.lastAngle = null; }
  }

  start(task) {
    if (!task) return;
    if (!this.task || this.task.id !== task.id) { this.task = task; this._setup(task); }
    this.open = true;
  }

  close() { this.open = false; this._releasePointer(); }

  // Show only the on-site crew scheduled for this station in this beat.
  _showCrewFor(station, beatId) {
    for (const w of this.workCrew) {
      const sched = CREW_SCHEDULE[beatId]?.[w.roleId];
      const on = w.station === station && !!sched && sched.station === station;
      w.actor.setVisible(on);
      if (on) {
        w.actor.rig.reset('idle'); w.actor.rig.setMode('idle');
        // Post micro-motion (look at the wheel / attend the job / nod) plus the
        // short turn-in + tag fade when the workstation opens.
        w.actor.setMicro(w.micro || null);
        w.actor.playEnter();
      }
    }
  }

  // Project the on-site crew head anchors into the workstation canvas.
  getCrewLabelData() {
    if (!this.open || !this.state) return [];
    const out = [];
    for (const { actor, tag } of this.workCrew) {
      if (!actor.root.visible) continue;
      const world = new THREE.Vector3();
      actor.labelAnchor.getWorldPosition(world);
      const ndc = world.clone().project(this.camera);
      const role = ROLES[actor.roleId];
      out.push({
        roleId: actor.roleId, name: role.name, tag: tag || ROLE_TAGS[actor.roleId],
        nx: ndc.x * 0.5 + 0.5, ny: -ndc.y * 0.5 + 0.5,
        visible: ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < 1.08 && Math.abs(ndc.y) < 1.16,
        fade: actor.micro?.fade ?? 1,
      });
    }
    return out;
  }

  reset() {
    this.open = false; this._releasePointer();
    this.task = null; this.state = null; this.completed = false; this.quality = 'good';
    this.clock = 0; this.doneAt = 0;
    this.cargoRoot.visible = false; this.maintRoot.visible = false;
    this.steerRoot.visible = false; this.sepRoot.visible = false;
    this.handRoot.visible = false;
    this.mealRoot.visible = false;
    this.washRoot.visible = false;
    this.hornRoot.visible = false;
    for (const { actor } of this.workCrew) actor.setVisible(false);
  }

  _setup(task) {
    this.completed = false; this.quality = 'good'; this.clock = 0; this.doneAt = 0;
    this._releasePointer();
    this.handRoot.visible = false;
    this.mealRoot.visible = false;
    this.washRoot.visible = false;
    this.hornRoot.visible = false;
    for (const { actor } of this.workCrew) actor.setVisible(false);
    if (task.action === 'lashing') {
      this.cargoRoot.visible = true; this.maintRoot.visible = false; this.steerRoot.visible = false; this.sepRoot.visible = false;
      this._showCrewFor('cargo', 'shift1');
      // v1.17 第一人称 POV：站在甲板货箱前 1.8m 眼高，低头看导环与棘轮。
      this.camera.fov = 58; this.camera.position.set(0.25, 1.82, 5.45); this.camera.lookAt(-0.15, 1.05, 0.55);
      this.sun.position.set(-4.2, 8.2, 7.5); this.fill.position.set(6, 3.5, 4);
      this.state = {
        kind: 'lashing', phase: 'route', next: 0,
        start: { x: -3.25, y: -1.16, z: 0.50 }, points: [{ x: -3.25, y: -1.16, z: 0.50 }],
        checkpoints: [
          { x: -1.58, y: -1.16, z: 2.12, label: '左导环' },
          { x: 1.58, y: -1.16, z: 2.10, label: '右导环' },
          { x: 2.45, y: -1.16, z: 0.70, label: '棘轮' },
        ],
        dragging: false, livePoint: null, tension: 0, handleOffsetX: 0, handleSpan: 0.26,
        grabX: 0, grabHandleOff: 0, lastDir: 0, strokes: 0, slackDrops: 0, missedGrabs: 0, lockedAt: 0,
        startScreen: null, handleScreen: null, tensionPoints: null,
      };
      this._projectLashing();
    } else if (task.action === 'wheel') {
      this._setupWheel(task);
    } else if (task.action === 'stamp') {
      this._setupHandover();
    } else if (task.action === 'hold' && task.variant === 'pour') {
      this._setupMeal();
    } else if (task.action === 'hold' && task.variant === 'wash') {
      this._setupWash();
    } else if (task.action === 'hold' && task.variant === 'horn') {
      this._setupHorn();
    } else {
      // maintenance / rust→paint
      this.cargoRoot.visible = false; this.maintRoot.visible = true; this.steerRoot.visible = false; this.sepRoot.visible = false;
      // v1.1 wider bay framing: panel remains left/centre, bosun 老周 is
      // visible standing on the floor at right beside the tool cart.
      // v1.17 POV：贴近护栏底板，抬手就能刷到漆面。
      this.camera.fov = 62; this.camera.position.set(0.10, 1.72, 4.05); this.camera.lookAt(0.0, 1.92, -0.10);
      this.sun.position.set(-3.8, 7.6, 8.4); this.fill.position.set(5.5, 3.2, 5.8);
      const rustDefs = [
        { x: 185, y: 180, rx: 108, ry: 64 }, { x: 360, y: 318, rx: 122, ry: 68 }, { x: 545, y: 190, rx: 92, ry: 58 },
        { x: 705, y: 330, rx: 140, ry: 68 }, { x: 872, y: 190, rx: 82, ry: 58 }, { x: 470, y: 392, rx: 70, ry: 38 },
        { x: 625, y: 115, rx: 55, ry: 34 }, { x: 858, y: 382, rx: 52, ry: 34 },
      ];
      const rustPoints = [], paintPoints = [];
      for (let y = 46; y <= PH - 46; y += 24) {
        for (let x = 46; x <= PW - 46; x += 24) {
          paintPoints.push({ x, y, alive: true });
          if (rustDefs.some((d) => ((x - d.x) / (d.rx * 0.9)) ** 2 + ((y - d.y) / (d.ry * 0.9)) ** 2 <= 1)) rustPoints.push({ x, y, alive: true });
        }
      }
      // Draw rust into its offscreen CanvasTexture layer.
      const rc = this.rustCtx; rc.clearRect(0, 0, PW, PH); rc.save(); rr(rc, 8, 8, PW - 16, PH - 16, 30); rc.clip();
      const rng = rnd(4102);
      for (const d of rustDefs) {
        for (let i = 0; i < 22; i++) {
          const a = rng() * TAU, rad = rng() ** 0.65;
          const x = d.x + Math.cos(a) * d.rx * 0.80 * rad, y = d.y + Math.sin(a) * d.ry * 0.80 * rad;
          const rr0 = Math.min(d.rx, d.ry) * (0.28 + rng() * 0.55);
          const g = rc.createRadialGradient(x - rr0 * .25, y - rr0 * .3, rr0 * .1, x, y, rr0);
          const warm = rng() > .5;
          g.addColorStop(0, warm ? 'rgba(230,138,66,.98)' : 'rgba(190,86,42,.98)');
          g.addColorStop(.55, warm ? 'rgba(166,72,36,.96)' : 'rgba(120,54,32,.96)');
          g.addColorStop(1, 'rgba(80,36,25,0)');
          rc.fillStyle = g; rc.beginPath(); rc.arc(x, y, rr0, 0, TAU); rc.fill();
        }
        for (let i = 0; i < 26; i++) {
          const a = rng() * TAU, r = rng() ** .5;
          rc.fillStyle = rng() > .45 ? 'rgba(92,42,26,.72)' : 'rgba(244,160,86,.82)';
          rc.beginPath(); rc.arc(d.x + Math.cos(a) * d.rx * r, d.y + Math.sin(a) * d.ry * r, 1.3 + rng() * 3.4, 0, TAU); rc.fill();
        }
      }
      rc.restore();
      this.paintCtx.clearRect(0, 0, PW, PH);
      this.state = {
        kind: 'maintenance', stage: 'rust', rustPoints, paintPoints, rustDefs,
        rustCleared: 0, paintCleared: 0, rustTotal: rustPoints.length, paintTotal: paintPoints.length,
        overspray: 0, wastedScrub: 0, scrubbing: false, painting: false,
        lastX: null, lastY: null, toolU: 846, toolV: 404, lastDirX: 1, lastDirY: 0, dirty: true,
      };
      this.wireTool.visible = true; this.paintTool.visible = false;
      this._showCrewFor('maintenance', 'dawn');
      this._refreshPanelTexture();
      this._placeTools();
    }
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
    this._projectLashing();
    this._projectWheel();
    this._projectHandover();
    this._projectMeal();
    this._projectWash();
    this._projectHorn();
  }

  _setupMeal() {
    this.cargoRoot.visible = false; this.maintRoot.visible = false;
    this.steerRoot.visible = false; this.sepRoot.visible = false;
    this.handRoot.visible = false; this.mealRoot.visible = true;
    // v1.17 POV：站在宿舍小桌前，看得到水壶嘴和泡面杯。
    this.camera.fov = 58; this.camera.position.set(0.35, 1.58, 2.32); this.camera.lookAt(0.36, 0.98, 0.0);
    this.sun.position.set(-3.8, 7.6, 8.4); this.fill.position.set(5.6, 3.4, 6.0);
    this.mealKettle.position.set(MEAL.kettleHome.x, MEAL.kettleHome.y, MEAL.tableTopZ);
    this.mealKettle.rotation.set(0, 0, 0);
    this.mealBroth.position.set(MEAL.cup.x, MEAL.cup.y, 1.59); this.mealBroth.visible = false;
    this.mealNoodle.visible = true;
    this.mealStream.position.set(0.56, -0.05, 1.42); this.mealStream.visible = false;
    this.mealSteam.position.set(MEAL.cup.x, MEAL.cup.y, 1.80); this.mealSteam.visible = false;
    this.state = {
      kind: 'pour', variant: 'pour', progress: 0, holding: false, breaks: 0, misses: 0,
      duration: MEAL.duration, bubbleT: 0, kettleK: 0, handleScreen: null, handleRadiusPx: 0,
    };
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
    this._projectMeal();
  }

  _setupWash() {
    this.cargoRoot.visible = false; this.maintRoot.visible = false;
    this.steerRoot.visible = false; this.sepRoot.visible = false;
    this.handRoot.visible = false; this.mealRoot.visible = false;
    this.washRoot.visible = true;
    this._showCrewFor('wash', 'night4');
    // v1.17 POV：站在盥洗池前，镜面/水龙头/红色冷水阀都在视野里。
    this.camera.fov = 62; this.camera.position.set(0.30, 1.62, 1.30); this.camera.lookAt(0.30, 1.54, -1.30);
    this.sun.position.set(-3.6, 7.4, 8.2); this.fill.position.set(5.6, 3.4, 6.0);
    this.washWheel.rotation.set(0, 0, 0);
    this.washWater.position.set(WASH.water.x, WASH.water.y, WASH.water.z);
    this.washWater.scale.set(0.74, 0.74, 1); this.washWater.visible = false;
    this.washStream.position.set(WASH.streamBase.x, WASH.streamBase.y, WASH.streamBase.z); this.washStream.visible = false;
    this.washRipple.position.set(WASH.ripple.x, WASH.ripple.y, WASH.ripple.z); this.washRipple.visible = false;
    this._drawWashMirror(0);
    this.state = {
      kind: 'wash', variant: 'wash', progress: 0, holding: false, breaks: 0, misses: 0,
      duration: WASH.duration, rippleT: 0, wheelAngle: 0, spinK: 0, mirrorKey: 0, wheelScreen: null, wheelRadiusPx: 0,
    };
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
    this._projectWash();
  }

  _setupHorn() {
    this.cargoRoot.visible = false; this.maintRoot.visible = false;
    this.steerRoot.visible = false; this.sepRoot.visible = false;
    this.handRoot.visible = false; this.mealRoot.visible = false; this.washRoot.visible = false;
    this.hornRoot.visible = true;
    this._showCrewFor('horn', 'port');
    // v1.17 POV：站在侧翼汽笛台前，伸手够得到拉环。
    this.camera.fov = 60; this.camera.position.set(0.30, 1.62, 2.15); this.camera.lookAt(0.30, 1.50, -1.40);
    this.sun.position.set(-3.2, 6.8, 7.6); this.fill.position.set(5.2, 3.6, 5.6);
    this.hornRing.position.set(HORN.ringHome.x, HORN.ringHome.y, HORN.ringHome.z);
    this.hornCord.position.set(HORN.ringHome.x, HORN.cordY, HORN.cordTop);
    this.hornCord.scale.z = HORN.cordTop - (HORN.ringHome.z + 0.30);
    this.hornNeedle.rotation.y = HORN.needleRest;
    for (const wv of this.hornWaves) wv.visible = false;
    for (const sp of this.hornSteam) { sp.visible = false; sp.material.opacity = 0; }
    this.state = {
      kind: 'horn', variant: 'horn', progress: 0, holding: false, breaks: 0, misses: 0,
      duration: HORN.duration, steamT: 0, pullK: 0, pressure: 0, ringScreen: null, ringRadiusPx: 0,
    };
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
    this._projectHorn();
  }

  _setupHandover() {
    this.cargoRoot.visible = false; this.maintRoot.visible = false;
    this.steerRoot.visible = false; this.sepRoot.visible = false;
    this.handRoot.visible = true;
    this._showCrewFor('handover', 'handover');
    // v1.17 POV：俯身在交接桌前，铜章和签名线都在手边。
    this.camera.fov = 56; this.camera.position.set(1.02, 2.02, 3.55); this.camera.lookAt(0.86, 1.12, 0.05);
    this.sun.position.set(-3.8, 7.6, 8.4); this.fill.position.set(5.6, 3.4, 6.0);
    this.handStamp.position.set(HAND.home.x, HAND.home.y, HAND.deskTopZ);
    this.handStamp.rotation.set(0, 0, 0);
    this.state = {
      kind: 'handover', phase: 'idle', home: { x: HAND.home.x, y: HAND.home.y },
      target: { u: this.handTarget.u, v: this.handTarget.v },
      u: this.handTarget.u, v: this.handTarget.v,
      misses: 0, press: 0, ink: 0, wrongFlash: 0, dirty: true,
      homeScreen: null, targetScreen: null,
    };
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
    this._drawHandoverPage();
    this._projectHandover();
  }

  _setupWheel(task) {
    const steering = task.variant === 'steering';
    this.cargoRoot.visible = false; this.maintRoot.visible = false;
    this.steerRoot.visible = steering; this.sepRoot.visible = !steering;
    this._showCrewFor(steering ? 'steering' : 'separator', steering ? 'storm' : 'shift3');
    this.camera.fov = steering ? 58 : 58;
    if (steering) {
      this.camera.position.set(0.12, 1.72, 2.55); this.camera.lookAt(0.0, 1.78, 0.28);
      this.sun.position.set(-3.8, 7.4, 8.0); this.fill.position.set(5.2, 3.1, 5.6);
      this.steerWheel.position.set(0, -0.30, 1.82);
      this.steerWheel.rotation.set(0, 0, 0);
      this.steerNeedle.rotation.y = -135 * Math.PI / 180;
      this._setLamp(this.steerLamps, false, 0);
    } else {
      this.camera.position.set(0.72, 1.72, 3.05); this.camera.lookAt(0.68, 1.54, 0.28);
      this.sun.position.set(-3.4, 7.2, 8.2); this.fill.position.set(5.0, 3.0, 6.0);
      this.sepWheel.position.set(1.28, -0.28, 1.62);
      this.sepWheel.rotation.set(0, 0, 0);
      this.sepNeedle.rotation.y = (-135 + 270 * (15 / 20)) * Math.PI / 180;
      this._setLamp([this.sepLampMat], false, 0);
      this._drawSepScreen(0);
    }
    const spec = steering
      ? { x: 0, y: -0.30, z: 1.82, rim: 0.62, outer: 0.71 }
      : { x: 1.28, y: -0.28, z: 1.62, rim: 0.48, outer: 0.555 };
    this.wheelSpec = spec;
    this.state = {
      kind: 'wheel', variant: steering ? 'steering' : 'separator',
      rotation: 0, targetTurns: steering ? 2.0 : 1.5, targetRad: (steering ? 2.0 : 1.5) * TAU,
      waste: 0, grabbing: false, lastAngle: null, missedGrabs: 0, strokes: 0, lastPpm: -1,
      centerScreen: null, radiusPx: 0, outerRadiusPx: 0, doneAt: 0,
    };
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true);
    this._projectWheel();
    this._refreshWheelVisuals();
  }

  // --------------------------------------------------------------- math/map
  _planeHit(lx, ly, planeZw) {
    this.vec2.set((lx / W) * 2 - 1, -((ly / H) * 2 - 1));
    this.raycaster.setFromCamera(this.vec2, this.camera);
    const ray = this.raycaster.ray;
    if (Math.abs(ray.direction.z) < 1e-6) return null;
    const t = (planeZw - ray.origin.z) / ray.direction.z;
    if (t <= 0) return null;
    const x = ray.origin.x + ray.direction.x * t;
    const yw = ray.origin.y + ray.direction.y * t; // world Y = local Z
    return { x, z: yw };
  }

  _projectLocal(x, y, z) {
    this.vec3.set(x, z, -y).project(this.camera);
    return { sx: (this.vec3.x * 0.5 + 0.5) * W, sy: (-this.vec3.y * 0.5 + 0.5) * H };
  }

  _projectLashing() {
    const s = this.state;
    if (!s || s.kind !== 'lashing') return;
    this.camera.updateMatrixWorld(true); this.camera.updateProjectionMatrix();
    s.startScreen = this._projectLocal(s.start.x, s.start.y, s.start.z);
    for (const cp of s.checkpoints) Object.assign(cp, this._projectLocal(cp.x, cp.y, cp.z));
    s.tensionPoints = {
      center: this._projectLocal(2.45, -1.16, 0.70),
      left: this._projectLocal(2.45 - s.handleSpan, -1.16, 0.70),
      right: this._projectLocal(2.45 + s.handleSpan, -1.16, 0.70),
    };
    s.handleScreen = this._projectLocal(2.45 + s.handleOffsetX, -1.16, 0.70);
  }

  _projectWheel() {
    const s = this.state, spec = this.wheelSpec;
    if (!s || s.kind !== 'wheel' || !spec) return;
    this.camera.updateMatrixWorld(true); this.camera.updateProjectionMatrix();
    s.centerScreen = this._projectLocal(spec.x, spec.y, spec.z);
    const rimPoint = this._projectLocal(spec.x + spec.rim, spec.y, spec.z);
    const outerPoint = this._projectLocal(spec.x + spec.outer, spec.y, spec.z);
    s.radiusPx = Math.hypot(rimPoint.sx - s.centerScreen.sx, rimPoint.sy - s.centerScreen.sy);
    s.outerRadiusPx = Math.hypot(outerPoint.sx - s.centerScreen.sx, outerPoint.sy - s.centerScreen.sy);
  }

  _refreshWheelVisuals() {
    const s = this.state; if (!s || s.kind !== 'wheel') return;
    const p = clamp(s.rotation / s.targetRad, 0, 1);
    const done = this.completed || p >= 1;
    if (s.variant === 'steering') {
      this.steerWheel.rotation.y = s.rotation;
      // RadialAxis-style mapping: 0..100% oil pressure → -135°..+135° around local Y.
      this.steerNeedle.rotation.y = (-135 + 270 * p) * Math.PI / 180;
      this._setLamp(this.steerLamps, done, this.clock);
    } else {
      this.sepWheel.rotation.y = s.rotation;
      const ppm = 15 - 10 * p;
      // Gauge scale 0..20 ppm → -135°..+135°; 15 ppm starts up-right, 5 ppm ends up-left.
      this.sepNeedle.rotation.y = (-135 + 270 * (ppm / 20)) * Math.PI / 180;
      this._setLamp([this.sepLampMat], done, this.clock);
      const shownPpm = Math.round(ppm);
      if (shownPpm !== s.lastPpm) { s.lastPpm = shownPpm; this._drawSepScreen(p); }
    }
  }

  // Pointer in logical canvas pixels → maintenance texture pixel.
  _pointerToPanel(lx, ly) {
    const hit = this._planeHit(lx, ly, -PANEL.frontY); // local y +0.49 → world z -0.49
    if (!hit) return null;
    return this._localToPanel(hit.x, hit.z);
  }

  _localToPanel(x, z) {
    return { x: ((x - PANEL.x) / PANEL.width) * PW, y: (1 - ((z - PANEL.zMin) / PANEL.height)) * PH };
  }

  _panelToLocal(px, py) {
    return { x: PANEL.x + (px / PW) * PANEL.width, z: PANEL.zMin + (1 - py / PH) * PANEL.height };
  }

  // Public helper used by tests: texture pixel → logical canvas pixel (960×540).
  projectPanelToScreen(px, py) {
    const l = this._panelToLocal(px, py);
    return this._projectLocal(l.x, PANEL.frontY, l.z);
  }

  // ------------------------------------------------------------------ input
  _onDown(lx, ly) {
    const s = this.state; if (!s) return;
    if (s.kind === 'lashing') {
      const hit = this._planeHit(lx, ly, 1.16); // local y = -1.16 → world z +1.16
      if (!hit) return;
      if (s.phase === 'route') {
        const end = s.points[s.points.length - 1];
        if (dist2(hit.x, hit.z, end.x, end.z) <= 0.46) { s.dragging = true; s.livePoint = { x: hit.x, y: -1.16, z: hit.z }; this._sound('stampUp'); }
        else s.missedGrabs++;
      } else if (s.phase === 'tension') {
        const hx = 2.45 + s.handleOffsetX;
        if (dist2(hit.x, hit.z, hx, 0.70) <= 0.42) { s.grabbing = true; s.grabX = hit.x; s.grabHandleOff = s.handleOffsetX; }
        else s.missedGrabs++;
      }
    } else if (s.kind === 'wheel') {
      if (!s.centerScreen) this._projectWheel();
      const dx = lx - s.centerScreen.sx, dy = ly - s.centerScreen.sy; const d = Math.hypot(dx, dy);
      if (d >= s.radiusPx * 0.25 && d <= s.outerRadiusPx * 1.30) {
        s.grabbing = true; s.lastAngle = Math.atan2(dy, dx);
        this._sound('wheelTick', { pitch: 0 });
      } else { s.missedGrabs++; this._sound('stampMiss'); }
    } else if (s.kind === 'maintenance') {
      const p = this._pointerToPanel(lx, ly);
      if (!p) return;
      if (s.stage === 'rust') {
        if (p.x >= 0 && p.x <= PW && p.y >= 0 && p.y <= PH) { s.scrubbing = true; s.lastX = p.x; s.lastY = p.y; this._stampRust(p.x, p.y); this._sound('scratch', { pitch: 2 }); this._maybeFinishRust(); }
      } else if (s.stage === 'paint') {
        if (p.x >= 0 && p.x <= PW && p.y >= 0 && p.y <= PH) { s.painting = true; s.lastX = p.x; s.lastY = p.y; this._stampPaint(p.x, p.y); this._sound('paint', { pitch: 4 }); this._maybeFinishPaint(); }
      }
    } else if (s.kind === 'handover') {
      if (s.phase !== 'idle') return;
      const hit = this._planeHitY(lx, ly, HAND.deskTopZ);
      if (hit && dist2(hit.x, hit.y, s.home.x, s.home.y) <= HAND.grabR) {
        s.phase = 'drag'; s.wrongFlash = 0;
        this._sound('stampUp');
      } else {
        s.misses++; s.wrongFlash = 1; this._sound('stampMiss');
      }
    } else if (s.kind === 'pour') {
      if (s.progress >= 1) return;
      if (s.handleScreen && dist2(lx, ly, s.handleScreen.sx, s.handleScreen.sy) <= s.handleRadiusPx * 1.3) {
        s.holding = true;
        this._sound('waterStart', { variant: 'pour' });
      } else {
        s.misses++; this._sound('stampMiss');
      }
    } else if (s.kind === 'wash') {
      if (s.progress >= 1) return;
      if (s.wheelScreen && dist2(lx, ly, s.wheelScreen.sx, s.wheelScreen.sy) <= s.wheelRadiusPx * 1.45) {
        s.holding = true;
        this._sound('waterStart', { variant: 'wash' });
      } else {
        s.misses++; this._sound('stampMiss');
      }
    } else if (s.kind === 'horn') {
      if (s.progress >= 1) return;
      if (s.ringScreen && dist2(lx, ly, s.ringScreen.sx, s.ringScreen.sy) <= s.ringRadiusPx * 1.45) {
        s.holding = true;
        this._sound('hornStart');
      } else {
        s.misses++; this._sound('stampMiss');
      }
    }
  }

  _onMove(lx, ly, down) {
    const s = this.state; if (!s) return;
    if (s.kind === 'lashing') {
      const hit = this._planeHit(lx, ly, 1.16); if (!hit) return;
      if (s.phase === 'route' && s.dragging && down) {
        s.livePoint = { x: hit.x, y: -1.16, z: hit.z };
        const cp = s.checkpoints[s.next];
        if (cp && dist2(hit.x, hit.z, cp.x, cp.z) <= 0.40) {
          s.points.push({ x: cp.x, y: cp.y, z: cp.z }); s.next++;
          this._sound('hook');
          if (s.next >= s.checkpoints.length) { s.phase = 'tension'; s.dragging = false; s.livePoint = null; s.handleOffsetX = 0; s.lastDir = 0; }
        }
      } else if (s.phase === 'tension' && s.grabbing && down) {
        const off = clamp(s.grabHandleOff + (hit.x - s.grabX), -s.handleSpan, s.handleSpan);
        const dx = off - s.handleOffsetX; s.handleOffsetX = off;
          if (Math.abs(dx) > 0.0005) {
          s.tension = clamp(s.tension + Math.abs(dx) * 45, 0, 100);
          const dir = Math.sign(dx);
          if (s.lastDir !== 0 && dir !== s.lastDir) s.strokes++;
            s.lastDir = dir;
            this._sound('ratchet', { pitch: s.tension });
            if (s.tension >= 100) {
              s.tension = 100; s.phase = 'locked'; s.grabbing = false; s.lockedAt = this.clock;
              this._sound('lock');
              this._finish(s.slackDrops <= 2 && s.missedGrabs <= 4 ? 'good' : 'rough');
          }
        }
      }
    } else if (s.kind === 'wheel') {
      if (!s.grabbing || !down) return;
      const angle = Math.atan2(ly - s.centerScreen.sy, lx - s.centerScreen.sx);
      if (s.lastAngle === null) { s.lastAngle = angle; return; }
      let delta = angle - s.lastAngle;
      while (delta > Math.PI) delta -= TAU;
      while (delta < -Math.PI) delta += TAU;
      s.lastAngle = angle;
      if (Math.abs(delta) > 0.8) return; // ignore pointer teleports / wrapping jumps
      if (delta > 0) {
        s.rotation += delta;
        this._sound('wheelTick', { pitch: (s.rotation / s.targetRad) * 14 });
      } else { s.waste += -delta; this._sound('wheelReverse'); }
      s.strokes++;
      if (s.rotation >= s.targetRad) {
        s.rotation = s.targetRad; s.grabbing = false; s.lastAngle = null; s.lockedAt = this.clock;
        this._sound('lock');
        this._finish(s.waste <= s.targetRad * 0.3 && s.missedGrabs <= 5 ? 'good' : 'rough');
      }
    } else if (s.kind === 'maintenance') {
      const p = this._pointerToPanel(lx, ly); if (!p) return;
      s.toolU = clamp(p.x, -20, PW + 20); s.toolV = clamp(p.y, -20, PH + 20);
      if (down && s.stage === 'rust' && s.scrubbing) {
        const d = dist2(s.lastX, s.lastY, p.x, p.y);
        if (d > 0.4) {
          const n = Math.max(1, Math.ceil(d / 6.5));
          for (let i = 1; i <= n; i++) {
            const qx = lerp(s.lastX, p.x, i / n), qy = lerp(s.lastY, p.y, i / n);
            if (qx >= 0 && qx <= PW && qy >= 0 && qy <= PH) this._stampRust(qx, qy);
            if (s.stage !== 'rust') break;
          }
          s.lastDirX = p.x - s.lastX; s.lastDirY = p.y - s.lastY;
          this._sound('scratch', { pitch: s.lastDirX });
          s.lastX = p.x; s.lastY = p.y;
          this._maybeFinishRust();
        }
      } else if (down && s.stage === 'paint' && s.painting) {
        const d = dist2(s.lastX, s.lastY, p.x, p.y);
        if (d > 0.4) {
          const n = Math.max(1, Math.ceil(d / 6));
          for (let i = 1; i <= n; i++) {
            const qx = lerp(s.lastX, p.x, i / n), qy = lerp(s.lastY, p.y, i / n);
            if (qx >= 0 && qx <= PW && qy >= 0 && qy <= PH) this._stampPaint(qx, qy);
            if (s.stage !== 'paint') break;
          }
          s.lastDirX = p.x - s.lastX; s.lastDirY = p.y - s.lastY;
          this._sound('paint', { pitch: s.lastDirY });
          s.lastX = p.x; s.lastY = p.y;
          this._maybeFinishPaint();
        }
      }
    } else if (s.kind === 'handover') {
      if (!down || s.phase !== 'drag') return;
      const p = this._pageHit(lx, ly); if (!p) return;
      const f = this.pageFrame;
      s.u = clamp(p.u, -f.halfW + 0.08, f.halfW - 0.08);
      s.v = clamp(p.v, -f.halfD + 0.08, f.halfD - 0.08);
    }
  }

  _onUp(cancelled) {
    const s = this.state; if (!s) return;
    if (s.kind === 'lashing') {
      if (s.phase === 'route' && s.dragging) { s.dragging = false; s.livePoint = null; if (!cancelled) s.slackDrops++; }
      s.grabbing = false;
    } else if (s.kind === 'wheel') {
      s.grabbing = false; s.lastAngle = null;
    } else if (s.kind === 'maintenance') {
      s.scrubbing = false; s.painting = false; s.lastX = null; s.lastY = null;
    } else if (s.kind === 'handover') {
      if (s.phase === 'drag') {
        const near = !cancelled && dist2(s.u, s.v, s.target.u, s.target.v) <= HAND.hitR;
        if (near) {
          s.phase = 'stamping'; s.press = 0; s.u = s.target.u; s.v = s.target.v; s.ink = 0;
          this._sound('stampThud');
        } else {
          if (!cancelled) { s.misses++; s.wrongFlash = 1; this._sound('stampMiss'); }
          s.phase = 'idle';
        }
      }
    } else if (s.kind === 'pour') {
      if (s.holding && s.progress > 0.01 && s.progress < 1 && !cancelled) s.breaks++;
      if (s.holding) this._sound('waterStop');
      s.holding = false;
    } else if (s.kind === 'wash') {
      if (s.holding && s.progress > 0.01 && s.progress < 1 && !cancelled) s.breaks++;
      if (s.holding) this._sound('waterStop');
      s.holding = false;
    } else if (s.kind === 'horn') {
      if (s.holding && s.progress > 0.01 && s.progress < 1 && !cancelled) s.breaks++;
      if (s.holding) this._sound('hornStop');
      s.holding = false;
    }
  }

  _finish(quality) {
    if (this.completed) return;
    this.completed = true; this.quality = quality === 'rough' ? 'rough' : 'good'; this.doneAt = this.clock;
    this._releasePointer();
    this.onComplete({ quality: this.quality, taskId: this.task.id, action: this.task.action });
  }

  // ------------------------------------------------------- maintenance masks
  _stampRust(x, y) {
    const s = this.state; const R = 62;
    const rc = this.rustCtx;
    rc.save(); rc.globalCompositeOperation = 'destination-out';
    const g = rc.createRadialGradient(x, y, R * .15, x, y, R * 1.1);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.72, 'rgba(0,0,0,.93)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    rc.fillStyle = g; rc.beginPath(); rc.arc(x, y, R * 1.1, 0, TAU); rc.fill(); rc.restore();
    let hit = false;
    for (const p of s.rustPoints) if (p.alive && dist2(p.x, p.y, x, y) <= R * .92) { p.alive = false; s.rustCleared++; hit = true; }
    if (!hit && x > 6 && x < PW - 6 && y > 6 && y < PH - 6) s.wastedScrub += 6.5;
    s.dirty = true;
  }
  _maybeFinishRust() {
    const s = this.state; if (s.stage !== 'rust') return;
    if (s.rustCleared / Math.max(1, s.rustTotal) >= 0.94) {
      s.rustCleared = s.rustTotal; for (const p of s.rustPoints) p.alive = false;
      this.rustCtx.clearRect(0, 0, PW, PH);
      s.stage = 'paint'; s.scrubbing = false; s.painting = false; s.lastX = null; s.lastY = null; s.lastY = null; s.dirty = true;
      this.wireTool.visible = false; this.paintTool.visible = true;
      this._sound('stageSwap');
      this._releasePointer();
    }
  }
  _stampPaint(x, y) {
    const s = this.state; const R = 64; const pc = this.paintCtx;
    pc.save();
    const g = pc.createRadialGradient(x - R * .22, y - R * .25, 2, x, y, R);
    g.addColorStop(0, 'rgba(86,207,191,.99)'); g.addColorStop(.62, 'rgba(43,159,155,.99)'); g.addColorStop(1, 'rgba(25,119,124,.98)');
    pc.fillStyle = g; pc.beginPath(); pc.arc(x, y, R, 0, TAU); pc.fill();
    pc.strokeStyle = 'rgba(195,255,242,.20)'; pc.lineWidth = 9; pc.lineCap = 'round';
    pc.beginPath(); pc.moveTo(x - R * .34, y - R * .3); pc.lineTo(x + R * .22, y - R * .3); pc.stroke();
    pc.restore();
    for (const p of s.paintPoints) if (p.alive && dist2(p.x, p.y, x, y) <= R * .93) { p.alive = false; s.paintCleared++; }
    s.dirty = true;
  }
  _maybeFinishPaint() {
    const s = this.state; if (s.stage !== 'paint') return;
    if (s.paintCleared / Math.max(1, s.paintTotal) >= 0.94) {
      s.paintCleared = s.paintTotal; for (const p of s.paintPoints) p.alive = false;
      const pc = this.paintCtx;
      const g = pc.createLinearGradient(0, 0, PW, PH);
      g.addColorStop(0, '#2ba39c'); g.addColorStop(.48, '#49c1b3'); g.addColorStop(1, '#237e87');
      pc.fillStyle = g; pc.fillRect(0, 0, PW, PH);
      s.stage = 'done'; s.painting = false; s.lastX = null; s.lastY = null; s.dirty = true;
      this.panelMat.roughness = 0.24; this.panelMat.metalness = 0.22;
      this._finish(s.wastedScrub <= 6500 && s.overspray <= 1500 ? 'good' : 'rough');
    }
  }

  _refreshPanelTexture() {
    const s = this.state; if (!s || s.kind !== 'maintenance') return;
    const c = this.displayCtx;
    c.clearRect(0, 0, PW, PH);
    c.drawImage(this.baseCanvas, 0, 0);
    if (s.stage === 'rust') c.drawImage(this.rustCanvas, 0, 0);
    c.drawImage(this.paintLayerCanvas, 0, 0);
    if (s.stage === 'done') {
      c.save(); c.globalAlpha = .20; c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(-60, PH); c.lineTo(300, 0); c.lineTo(430, 0); c.lineTo(70, PH); c.fill();
      c.globalAlpha = .10; c.beginPath(); c.moveTo(170, PH); c.lineTo(510, 0); c.lineTo(575, 0); c.lineTo(235, PH); c.fill();
      c.globalAlpha = 1; c.restore();
      for (let i = 0; i < 20; i++) { const sx = 40 + (i * 173) % (PW - 80), sy = 30 + (i * 79) % (PH - 60); c.fillStyle = 'rgba(230,255,248,.68)'; c.beginPath(); c.arc(sx, sy, 2 + (i % 3), 0, TAU); c.fill(); }
    } else {
      this.panelMat.roughness = 0.58; this.panelMat.metalness = 0.16;
    }
    this.panelTexture.needsUpdate = true;
    s.dirty = false;
  }

  _placeTools() {
    const s = this.state; if (!s || s.kind !== 'maintenance') return;
    const l = this._panelToLocal(s.toolU, s.toolV);
    const tilt = clamp((s.lastDirX || 0) / 80, -1, 1);
    if (s.stage === 'rust') {
      this.wireTool.position.set(l.x + 0.20, 0.27, l.z + 0.02);
      this.wireTool.rotation.set(0, -0.22 + tilt * 0.10, -0.13 + Math.abs(s.lastDirY || 0) * 0.0003);
    } else {
      this.paintTool.position.set(l.x + 0.20, 0.26, l.z);
      this.paintTool.rotation.set(0, -0.34 + tilt * 0.10, -0.10);
    }
  }

  // ----------------------------------------------------------------- update
  update(dt, now) {
    if (!this.open || !this.state) return;
    const s = this.state;
    this.clock += dt;
    if (s.kind === 'lashing') {
      const amp = s.phase === 'locked' ? 0 : 0.015 + (1 - s.tension / 100) * 0.052;
      this.cargoRig.rotation.y = Math.sin(this.clock * 7.2) * amp;
      this.cargoRig.rotation.x = Math.sin(this.clock * 3.1) * amp * 0.15;
      this.cargoLever.position.set(2.45 + s.handleOffsetX, -1.27, 0.70);
      this.cargoLever.rotation.y = clamp(s.handleOffsetX * 1.6, -.40, .40) * -1;
      // Rope path from spool → rings → live pointer / ratchet.
      const pts = s.points.map((p) => ({ x: p.x, z: p.z }));
      if (s.phase === 'route' && s.dragging && s.livePoint) pts.push({ x: s.livePoint.x, z: s.livePoint.z });
      else if (s.phase !== 'route') pts.push({ x: 2.45 + s.handleOffsetX, z: 0.70 });
      this._layoutStraps(pts);
      // Guide-ring pulse on the next required point, ratchet at tension phase.
      let target = null, beaconScale = 0.6, beaconRot = 0;
      if (!this.completed) {
        if (s.phase === 'route') {
          const cp = s.checkpoints[s.next];
          if (s.next < 2) { target = { x: cp.x, z: cp.z }; beaconScale = 0.55; }
          else if (!s.dragging) { target = { x: cp.x, z: cp.z }; beaconScale = 0.48; }
          if (!s.dragging && s.next === 0) { target = { x: -3.25, z: 0.50 }; beaconScale = 0.52; }
        } else if (s.phase === 'tension' && !s.grabbing) { target = { x: 2.45 + s.handleOffsetX, z: 0.70 }; beaconScale = 0.52; }
      }
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 5.5);
      if (target) {
        this.cargoBeacon.visible = true;
        this.cargoBeacon.position.set(target.x, -1.175, target.z);
        const sc = (1 - (s.phase === 'route' && s.next === 0 && !s.dragging ? 0.2 : 0)) * (beaconScale + pulse * 0.15);
        this.cargoBeacon.scale.setScalar(sc); this.cargoBeacon.material.opacity = 0.5 + pulse * 0.4;
        this.cargoBeacon.rotation.y = 0;
      } else this.cargoBeacon.visible = false;
      for (let i = 0; i < this.guideRings.length; i++) {
        this.guideRings[i].mat.emissiveIntensity = (s.phase === 'route' && s.next === i) ? 0.7 + pulse * 0.7 : 0.2;
      }
      this._projectLashing();
    } else if (s.kind === 'wheel') {
      this._refreshWheelVisuals();
      this._projectWheel();
    } else if (s.kind === 'maintenance') {
      if (s.dirty) this._refreshPanelTexture();
      // Near-complete spotlight: gently pulse the painting material emissive.
      if (s.stage === 'done') this.panelMat.emissive = new THREE.Color(0x0d3a35);
      else this.panelMat.emissive = new THREE.Color(0x000000);
      this._placeTools();
      // small idle oscillation of tool angle makes it feel hand-held
      const wob = Math.sin(this.clock * 5) * 0.015;
      this.wireTool.rotation.z += wob;
      this.paintTool.rotation.z += wob;
    } else if (s.kind === 'handover') {
      if (s.phase === 'drag' || s.phase === 'stamping') {
        const off = s.phase === 'stamping' ? lerp(HAND.stampLift, -0.004, Math.min(1, s.press * 12)) : HAND.stampLift;
        const q = this._pagePoint(s.u, s.v, off);
        this.handStamp.position.set(q.x, q.y, q.z);
        this.handStamp.rotation.x = HAND.tilt;
      } else {
        const k = Math.min(1, dt * 6);
        this.handStamp.position.x += (s.home.x - this.handStamp.position.x) * k;
        this.handStamp.position.y += (s.home.y - this.handStamp.position.y) * k;
        this.handStamp.position.z += (HAND.deskTopZ - this.handStamp.position.z) * k;
        this.handStamp.rotation.x += (0 - this.handStamp.rotation.x) * k;
      }
      if (s.phase === 'stamping') {
        s.press += dt;
        if (s.press >= 0.26) {
          s.phase = 'done'; s.ink = 0; s.dirty = true;
          this._finish(s.misses <= 1 ? 'good' : 'rough');
        }
      }
      if (this.completed && s.ink < 1) { s.ink = Math.min(1, s.ink + dt * 4.2); s.dirty = true; }
      if (s.dirty) this._drawHandoverPage();
    } else if (s.kind === 'pour') {
      if (s.holding && s.progress < 1) {
        s.progress = Math.min(1, s.progress + dt / s.duration);
        s.bubbleT += dt;
        if (s.bubbleT >= 0.14) { s.bubbleT = 0; this._sound('bubble'); }
        if (s.progress >= 1) {
          const quality = s.breaks <= 2 ? 'good' : 'rough';
          if (s.holding) this._sound('waterStop');
          s.holding = false;
          this._finish(quality);
        }
      }
      this._updateMealVisuals(dt);
    } else if (s.kind === 'wash') {
      if (s.holding && s.progress < 1) {
        s.progress = Math.min(1, s.progress + dt / s.duration);
        s.rippleT += dt;
        if (s.rippleT >= 0.18) { s.rippleT = 0; this._sound('ripple'); }
        if (s.progress >= 1) {
          const quality = s.breaks <= 2 ? 'good' : 'rough';
          if (s.holding) this._sound('waterStop');
          s.holding = false;
          this._finish(quality);
        }
      }
      this._updateWashVisuals(dt);
    } else if (s.kind === 'horn') {
      if (s.holding && s.progress < 1) {
        s.progress = Math.min(1, s.progress + dt / s.duration);
        s.steamT += dt;
        if (s.steamT >= 0.16) { s.steamT = 0; this._sound('hornSteam'); }
        if (s.progress >= 1) {
          const quality = s.breaks <= 2 ? 'good' : 'rough';
          if (s.holding) this._sound('hornStop');
          s.holding = false;
          this._finish(quality);
        }
      }
      this._updateHornVisuals(dt);
    }
    for (const { actor } of this.workCrew) if (actor.root.visible) actor.update(dt, 'idle');
    this.renderer.render(this.scene, this.camera);
  }

  _layoutStraps(pts) {
    if (pts.length < 2) { for (const m of this.linkPool) m.visible = false; return; }
    const segs = []; let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x, dz = pts[i].z - pts[i - 1].z; const len = Math.hypot(dx, dz);
      if (len > 1e-5) { segs.push({ x0: pts[i - 1].x, z0: pts[i - 1].z, dx, dz, len, start: total }); total += len; }
    }
    if (!segs.length) { for (const m of this.linkPool) m.visible = false; return; }
    const n = Math.min(this.linkPool.length, Math.max(2, Math.round(total / 0.235)));
    const step = total / n;
    for (let i = 0; i < this.linkPool.length; i++) {
      const m = this.linkPool[i];
      if (i >= n) { m.visible = false; continue; }
      const d = (i + 0.5) * step; const seg = segs.find((s) => d >= s.start && d <= s.start + s.len) || segs[segs.length - 1];
      if (!seg) { m.visible = false; continue; }
      const t = clamp((d - seg.start) / seg.len, 0, 1);
      m.visible = true;
      m.position.set(seg.x0 + seg.dx * t, -1.155, seg.z0 + seg.dz * t);
      m.rotation.set(0, Math.atan2(-seg.dz, seg.dx), 0);
      m.scale.set(clamp(step / 0.27, 0.72, 1.35), 1, 1);
    }
  }

  // ------------------------------------------------------------------ coach
  coach() {
    const s = this.state; if (!this.task || !s) return { progress: 0, step: 0, hint: '', done: false, quality: this.quality };
    let progress = 0, step = 0, hint = '';
    if (s.kind === 'lashing') {
      progress = s.phase === 'route' ? (s.next / s.checkpoints.length) * 0.32 : 0.32 + (s.tension / 100) * 0.68;
      if (this.completed) { progress = 1; step = 2; hint = '绑带绷直，棘轮扣死，货箱不再跳了。'; }
      else if (s.phase === 'route') {
        step = 0;
        if (s.dragging) hint = `拖向：${s.checkpoints[s.next]?.label || '棘轮'}`;
        else if (s.next === 0) hint = '按住左侧缠带轴上的带扣，拖过 0/3 个受力点';
        else hint = `继续按住绑带末端，拖向：${s.checkpoints[s.next]?.label || '棘轮'}`;
      } else { step = 1; hint = `棘轮张力 ${Math.round(s.tension)}% · 按住手柄左右往复拉紧`; }
    } else if (s.kind === 'maintenance') {
      const rp = s.rustCleared / Math.max(1, s.rustTotal), pp = s.paintCleared / Math.max(1, s.paintTotal);
      progress = s.stage === 'rust' ? rp * 0.5 : s.stage === 'paint' ? 0.5 + pp * 0.5 : 1;
      step = this.completed ? 2 : (s.stage === 'rust' ? 0 : 1);
      hint = this.completed ? '锈净见钢，新漆上光；护栏底板焕然一新。' : s.stage === 'rust' ? `钢丝刷来回除锈 · 已清除 ${Math.round(rp * 100)}%` : `换刷子蘸漆，拖过底板 · 已刷匀 ${Math.round(pp * 100)}%`;
    } else if (s.kind === 'wheel') {
      const turns = s.rotation / TAU, need = s.targetTurns;
      progress = s.rotation / s.targetRad;
      step = this.completed ? 2 : 0;
      if (this.completed) hint = s.variant === 'steering' ? '手轮到位，压力表回稳，应急舵机绿灯亮起。' : '排污阀到位，油水分离器回落 5 ppm，绿灯亮起。';
      else if (s.grabbing) hint = `继续顺时针拧 · 已转 ${turns.toFixed(2)} / ${need.toFixed(1)} 圈`;
      else hint = `${s.variant === 'steering' ? '按住橙色舵机手轮外圈' : '按住红色排污阀手轮外圈'}，顺时针转 ${need.toFixed(1)} 圈 · 当前 ${turns.toFixed(2)} 圈`;
    } else if (s.kind === 'handover') {
      const press = s.phase === 'stamping' ? clamp(s.press / 0.26, 0, 1) : 0;
      progress = this.completed ? 1 : s.phase === 'idle' ? 0 : s.phase === 'drag' ? 0.55 : 0.85 + press * 0.15;
      step = this.completed ? 2 : s.phase === 'idle' ? 0 : 1;
      if (this.completed) hint = '值班交接章落在线中央，印泥清晰。';
      else if (s.phase === 'drag') hint = '拖到签名线中央，松手盖下';
      else if (s.phase === 'stamping') hint = '章落下了，稳住压实';
      else hint = `按住右侧桌上的铜章，拿起后拖到签名线中央${s.misses ? ` · 已失手 ${s.misses} 次` : ''}`;
    } else if (s.kind === 'pour') {
      const p = clamp(s.progress, 0, 1);
      progress = p; step = this.completed ? 2 : (s.holding ? 1 : 0);
      if (this.completed) hint = '一碗热汤面，泡开了。';
      else if (s.holding) hint = `热水正在注入泡面杯 · ${Math.round(p * 100)}%`;
      else hint = `按住水壶提手别松，等热水注到刻度线${s.breaks ? ` · 已中途松手 ${s.breaks} 次` : (s.misses ? ` · 已失手 ${s.misses} 次` : '')}`;
    } else if (s.kind === 'wash') {
      const p = clamp(s.progress, 0, 1);
      progress = p; step = this.completed ? 2 : (s.holding ? 1 : 0);
      if (this.completed) hint = '洗完脸，人清醒了。';
      else if (s.holding) hint = `冷水正在冲走困意 · ${Math.round(p * 100)}%`;
      else hint = `按住墙上红色冷水阀别松，冲 ${s.duration.toFixed(1)} 秒${s.breaks ? ` · 已中途松手 ${s.breaks} 次` : (s.misses ? ` · 已失手 ${s.misses} 次` : '')}`;
    } else if (s.kind === 'horn') {
      const p = clamp(s.progress, 0, 1);
      progress = p; step = this.completed ? 2 : (s.holding ? 1 : 0);
      if (this.completed) hint = '长笛响彻港池，可以离泊了。';
      else if (s.holding) hint = `汽笛拉环正在吃劲 · ${Math.round(p * 100)}%`;
      else hint = `按住橙色汽笛拉环别松，拉响 ${s.duration.toFixed(1)} 秒长笛${s.breaks ? ` · 已中途松手 ${s.breaks} 次` : (s.misses ? ` · 已失手 ${s.misses} 次` : '')}`;
    }
    return { progress: clamp(progress, 0, 1), step, hint, done: this.completed, quality: this.quality, action: this.task.action, stage: s.stage || '' };
  }
}

export const WORK3D_DIMENSIONS = Object.freeze({ width: W, height: H, panelWidth: PW, panelHeight: PH });
