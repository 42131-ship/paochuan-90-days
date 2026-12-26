import * as THREE from '../vendor/three.module.min.js';
import { createModel } from './assets.js';
import { SkyDome, Ocean, Rain } from './environment.js';

// v1.16 第一人称 3D 瞭望：站在驾驶台侧翼，真实 3D 风暴海面 + 雨线 + 船首栏杆，
// 拖动镜头在 ±35° 内环视，把浮标 / 拖轮 / 灯标移到准星中央后逐个「报告目标」。
// 场景几何全部来自 Sculta Rattle OBJ（work_lookout_* 由 build_sculta_assets.py 构建）。
const TARGET_DEFS = [
  { id: 'buoy', name: '左舷红色浮标', model: 'work_lookout_buoy', lamp: 'work_lookout_buoy_lamp', lampY: 2.36, yaw: -0.40, pitch: 0.0, dist: 46, scale: 1.72, yBase: -2.35, modelYaw: 0, bobAmp: 0.24 },
  { id: 'tug', name: '右前方拖轮', model: 'work_lookout_tug', lamp: 'work_lookout_tug_light', lampY: 6.3, yaw: 0.13, pitch: 0.0, dist: 58, scale: 0.62, yBase: -2.30, modelYaw: Math.PI / 2, bobAmp: 0.10 },
  { id: 'beacon', name: '防波堤黄色灯标', model: 'work_lookout_beacon', lamp: null, lampY: 2.86, yaw: 0.44, pitch: 0.0, dist: 64, scale: 1.45, yBase: -1.35, modelYaw: 0, bobAmp: 0.02 },
];
const YAW_LIMIT = 0.70, PITCH_LIMIT = 0.24;

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,238,190,1)');
  grad.addColorStop(0.28, 'rgba(255,190,105,.92)');
  grad.addColorStop(0.62, 'rgba(255,150,70,.32)');
  grad.addColorStop(1, 'rgba(255,150,70,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Lookout3D {
  constructor(canvas, lib, materials, { onReport } = {}) {
    this.canvas = canvas;
    this.lib = lib;
    this.materials = materials;
    this.onReport = onReport || (() => {});
    this.isOpen = false;
    this.clock = 0;
    this.yaw = 0; this.pitch = -0.015;
    this.targetYaw = 0; this.targetPitch = -0.015;
    this.locked = null;
    this.completed = false;
    this.drag = { id: null, x: 0, y: 0, yaw: 0, pitch: 0 };

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.setClearColor(0x25325a, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x7079b9, 0.0078);
    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 950);
    this.camY = 1.55;

    this.sky = new SkyDome();
    this.sky.setMood('storm');
    this.scene.add(this.sky);
    this.ocean = new Ocean(340, 40);
    this.ocean.setMood('storm');
    this.ocean.position.y = -2.4;
    this.scene.add(this.ocean);
    this.rain = new Rain(320);
    this.scene.add(this.rain);

    this.hemi = new THREE.HemisphereLight(0xd2e2ff, 0x363157, 1.75);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe9d0, 2.05);
    this.sun.position.set(-40, 58, 26);
    this.scene.add(this.sun);

    // Z-up wrapper: local (x, y, z) → world (x, z, -y)
    this.zup = new THREE.Group();
    this.zup.rotation.x = -Math.PI / 2;
    this.scene.add(this.zup);

    // Foreground lookout railing (Sculta work_lookout_rail, origin bottom-centre):
    // local y = 2.2 → world z = -2.2 (just in front), local z = 0.05 → world y base.
    try {
      const rail = createModel(lib, 'work_lookout_rail', materials, { castShadow: false, receiveShadow: false });
      rail.scale.setScalar(0.86);
      rail.position.set(0, 2.2, -0.12);
      this.zup.add(rail);
      this.rail = rail;
    } catch { this.rail = null; }

    this.glowTex = glowTexture();
    this.glowMat = new THREE.SpriteMaterial({ map: this.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 });
    const lampMat = materials.lamp_orange.clone();
    lampMat.emissive = new THREE.Color(0xff9b4a);
    lampMat.emissiveIntensity = 3.4;
    lampMat.roughness = 0.35;

    this.targets = TARGET_DEFS.map((def, i) => {
      const group = new THREE.Group();
      const body = createModel(lib, def.model, materials, { castShadow: false, receiveShadow: false });
      group.add(body);
      let lampMesh = null;
      if (def.lamp && lib.byId[def.lamp]) {
        lampMesh = createModel(lib, def.lamp, materials, { castShadow: false, receiveShadow: false });
        lampMesh.material = lampMat;
        group.add(lampMesh);
      }
      const glow = new THREE.Sprite(this.glowMat.clone());
      const gy = def.lamp ? def.lampY : 2.86;
      glow.position.set(0, 0, gy);
      glow.scale.setScalar(def.id === 'tug' ? 2.4 : 2.0);
      group.add(glow);
      group.scale.setScalar(def.scale);
      group.rotation.z = def.modelYaw;
      this.zup.add(group);
      const worldX = Math.sin(def.yaw) * def.dist;
      const worldZ = -Math.cos(def.yaw) * def.dist;
      return { ...def, index: i, group, glow, lampMesh, reported: false, worldX, worldZ, phase: i * 1.9, aim: new THREE.Vector3() };
    });
    this._tmp = new THREE.Vector3();
    this._bindDrag();
    this.resize();
  }

  _bindDrag() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      this.drag.id = e.pointerId; this.drag.x = e.clientX; this.drag.y = e.clientY;
      this.drag.yaw = this.targetYaw; this.drag.pitch = this.targetPitch;
      try { c.setPointerCapture(e.pointerId); } catch { /* optional */ }
      e.preventDefault();
    });
    c.addEventListener('pointermove', (e) => {
      if (!this.isOpen || this.drag.id !== e.pointerId) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      this.targetYaw = Math.max(-YAW_LIMIT, Math.min(YAW_LIMIT, this.drag.yaw - dx * 0.0034));
      this.targetPitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.drag.pitch - dy * 0.0028));
    });
    const end = (e) => { if (e.pointerId === this.drag.id) this.drag.id = null; };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w < 2 || h < 2) return;
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  open() {
    this.isOpen = true;
    this.clock = 0;
    this.yaw = 0; this.pitch = -0.015;
    this.targetYaw = 0; this.targetPitch = -0.015;
    this.locked = null;
    this.completed = false;
    for (const t of this.targets) t.reported = false;
    this.resize();
    this._syncDom(true);
    return this;
  }

  close() { this.isOpen = false; this.drag.id = null; }

  report() {
    if (!this.isOpen || !this.locked || this.locked.reported) return false;
    this.locked.reported = true;
    const remaining = this.targets.filter((t) => !t.reported);
    if (!remaining.length) {
      this.completed = true;
      this.onReport?.({ completed: true, target: this.locked, reported: this.targets.filter((t) => t.reported).length });
    } else {
      this.onReport?.({ completed: false, target: this.locked, reported: this.targets.filter((t) => t.reported).length });
    }
    this._syncDom(true);
    return true;
  }

  _syncDom(force = false) {
    const lockEl = document.getElementById('lookoutLock');
    const btn = document.getElementById('btnLookoutReport');
    const cnt = document.getElementById('lookoutCount');
    const list = document.getElementById('lookoutList');
    const hint = document.getElementById('lookoutHint');
    const reported = this.targets.filter((t) => t.reported).length;
    if (cnt) cnt.textContent = `已报告 ${reported} / ${this.targets.length}`;
    const lockKey = `${this.locked?.id || 'none'}|${this.completed}|${reported}`;
    if (force || lockKey !== this._lockKey) {
      this._lockKey = lockKey;
      if (lockEl) {
        if (this.completed) lockEl.textContent = '✓ 瞭望完成 · 三个目标已全部报告';
        else if (this.locked) lockEl.textContent = `准星锁定：${this.locked.name}${this.locked.reported ? '（已报告）' : ' · 点右侧按钮报告'}`;
        else lockEl.textContent = '海面搜索中…拖动环视，把目标移到准星中央';
        lockEl.classList.toggle('locked', !!this.locked && !this.locked.reported);
        lockEl.classList.toggle('done', this.completed);
      }
      if (btn) {
        btn.disabled = !this.locked || this.locked.reported || this.completed;
        btn.textContent = this.completed ? '瞭望完成 ✓' : this.locked && !this.locked.reported ? `报告：${this.locked.name}` : '报告目标';
      }
      if (hint) hint.textContent = this.completed ? '海面暂无异常，可以回驾驶台了' : '拖动环视海面 · 准星对准目标后点「报告目标」';
      if (list) list.innerHTML = this.targets.map((t) => `<li class="${t.reported ? 'done' : ''}"><i>${t.reported ? '✓' : '○'}</i>${t.name}</li>`).join('');
    }
  }

  update(dt, now) {
    if (!this.isOpen) return;
    this.resize();
    const step = Math.min(Math.max(dt, 0), 0.05);
    this.clock += step;
    const t = this.clock;
    this.yaw += (this.targetYaw - this.yaw) * (1 - Math.exp(-step * 12));
    this.pitch += (this.targetPitch - this.pitch) * (1 - Math.exp(-step * 12));
    const bob = Math.sin(t * 0.85) * 0.035 + Math.sin(t * 1.6) * 0.014;
    this.camera.position.set(0, this.camY + bob, 0);
    const cp = Math.cos(this.pitch);
    this.camera.lookAt(
      Math.sin(this.yaw) * cp * 10,
      this.camY + bob + Math.sin(this.pitch) * 10,
      -Math.cos(this.yaw) * cp * 10,
    );
    this.camera.updateMatrixWorld(true);

    this.sky.update(now, 0);
    this.ocean.update(now);
    this.rain.update(step);

    // Move visible targets with swell; keep their ray angles stable around the view base.
    for (const tg of this.targets) {
      const y = tg.yBase + Math.sin(t * 1.35 + tg.phase) * tg.bobAmp;
      tg.group.position.set(tg.worldX, -tg.worldZ, y);
      const pulse = 0.82 + 0.18 * Math.sin(t * 5.2 + tg.phase * 2.1);
      tg.glow.scale.setScalar((tg.id === 'tug' ? 2.4 : 2.0) * pulse);
      if (tg.lampMesh) tg.lampMesh.material.emissiveIntensity = 2.7 + 0.9 * pulse;
      if (this.rail) this.rail.position.z = -0.12 + Math.sin(t * 0.85) * 0.035;
    }

    // Lock test: project each target's light/aim into NDC, nearest to centre wins.
    let best = null, bestD = Infinity;
    for (const tg of this.targets) {
      const y = tg.yBase + Math.sin(t * 1.35 + tg.phase) * tg.bobAmp + tg.lampY * tg.scale;
      tg.aim.set(tg.worldX, y, tg.worldZ);
      this._tmp.copy(tg.aim).project(this.camera);
      const d = Math.hypot(this._tmp.x * (this.w / Math.max(1, this.h)), this._tmp.y);
      if (this._tmp.z < 1 && d < 0.16 && d < bestD) { best = tg; bestD = d; }
    }
    if (best !== this.locked) {
      this.locked = best;
      this._syncDom(true);
    } else if (!this._lockKey) this._syncDom(true);

    const heading = ((this.yaw * 180 / Math.PI) + 360) % 360;
    const headingEl = document.getElementById('lookoutHeading');
    if (headingEl) headingEl.textContent = `${String(Math.round(38 + this.yaw * 57)).padStart(3, '0')}°`;
    void heading;

    this.renderer.render(this.scene, this.camera);
  }
}
