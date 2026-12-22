// Hands-on action workstations (Canvas2D, screen-space UI — not 3D model assets).
// Every workstation requires a real pointer/touch gesture. Nothing completes
// from a timer alone: lashing needs route + tension, rust needs scrubbing,
// paint needs brush coverage, wheels need rotation, stamps need a real drop.
//
// UX principles cross-checked against open-source cleaning/painting projects
// (see docs/RESEARCH_LOG.md): immediate per-frame contrast, interpolate every
// stroke segment, finish near-total coverage cleanly instead of hunting specks.

import { ROLES } from './game.js';

const W = 960;
const H = 540;
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const normAngle = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
const rnd = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

export function strokePoints(ax, ay, bx, by, spacing = 8) {
  const d = dist(ax, ay, bx, by);
  const n = Math.max(1, Math.ceil(d / spacing));
  const out = [];
  for (let i = 1; i <= n; i++) out.push({ x: lerp(ax, bx, i / n), y: lerp(ay, by, i / n), t: i / n });
  return out;
}

function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 24, weight = 800, color = '#fff8e8', align = 'center', family = '"Microsoft YaHei","PingFang SC","Trebuchet MS",sans-serif', baseline = 'middle' } = {}) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function checkmark(ctx, x, y, s, color = '#fff8e8', width = 4) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x - s * 0.45, y); ctx.lineTo(x - s * 0.1, y + s * 0.34); ctx.lineTo(x + s * 0.5, y - s * 0.38); ctx.stroke();
  ctx.restore();
}

function drawRain(ctx, clock, count, alpha = 0.2) {
  const r = rnd(77);
  ctx.save(); ctx.strokeStyle = `rgba(190,235,235,${alpha})`; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = r() * (W + 160) - 80;
    const y = ((r() * H + clock * (420 + r() * 160)) % (H + 60)) - 30;
    const len = 16 + r() * 20;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - len * 0.35, y + len); ctx.stroke();
  }
  ctx.restore();
}

// Soft workbench pointer halo so mouse and touch both show where the tool is.
function pointerHalo(ctx, p, active, color = '#ffe08a') {
  if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) return;
  ctx.save();
  ctx.strokeStyle = active ? color : 'rgba(255,241,210,.55)';
  ctx.lineWidth = active ? 4 : 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, active ? 13 : 8, 0, TAU); ctx.stroke();
  if (active) { ctx.fillStyle = 'rgba(255,224,138,.2)'; ctx.beginPath(); ctx.arc(p.x, p.y, 22, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function targetPulse(ctx, x, y, r, clock, color = '#ffe08a', label = '') {
  const pulse = 0.5 + 0.5 * Math.sin(clock * 5);
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.globalAlpha = 0.55 + pulse * 0.35;
  ctx.setLineDash([9, 8]); ctx.beginPath(); ctx.arc(x, y, r + pulse * 7, 0, TAU); ctx.stroke();
  ctx.setLineDash([]); ctx.globalAlpha = 1;
  if (label) {
    ctx.font = '800 20px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(label).width + 22;
    rr(ctx, x - tw / 2, y - r - 48, tw, 32, 12); ctx.fillStyle = 'rgba(7,29,39,.86)'; ctx.fill();
    ctx.fillStyle = color; ctx.fillText(label, x, y - r - 31);
  }
  ctx.restore();
}

export class ActionStation {
  constructor(canvas, { onComplete, onSound } = {}) {
    this.canvas = canvas;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.onComplete = onComplete || (() => {});
    this.onSound = onSound || (() => {});
    this.task = null;
    this.state = null;
    this.open = false;
    this.completed = false;
    this.quality = 'good';
    this.doneAt = 0;
    this.clock = 0;
    this.pointer = { id: null, x: -100, y: -100, down: false, inside: false };
    this._bind();
  }

  _bind() {
    const toLogical = (e) => {
      const r = this.canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / Math.max(1, r.width)) * W, y: ((e.clientY - r.top) / Math.max(1, r.height)) * H };
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.open || this.completed || this.pointer.id !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      const p = toLogical(e);
      Object.assign(this.pointer, p, { id: e.pointerId, down: true, inside: true });
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* optional */ }
      this._onDown(p.x, p.y);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const p = toLogical(e);
      if (this.pointer.id !== null && e.pointerId !== this.pointer.id) return;
      this.pointer.x = p.x; this.pointer.y = p.y; this.pointer.inside = true;
      if (this.pointer.down && this.open && !this.completed) this._onMove(p.x, p.y);
    });
    const end = (e) => {
      if (this.pointer.id !== null && e.pointerId !== this.pointer.id) return;
      if (!this.pointer.down && this.pointer.id === null) return;
      if (this.pointer.down && this.open && !this.completed) this._onUp(this.pointer.x, this.pointer.y, e.type === 'pointercancel' || e.type === 'lostpointercapture');
      this.pointer.down = false; this.pointer.id = null;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('lostpointercapture', end);
    this.canvas.addEventListener('pointerleave', () => { if (!this.pointer.down) { this.pointer.inside = false; this.pointer.x = -100; this.pointer.y = -100; } });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _releasePointer() {
    if (this.pointer.id !== null) {
      try { if (this.canvas.hasPointerCapture?.(this.pointer.id)) this.canvas.releasePointerCapture(this.pointer.id); } catch { /* ignore */ }
    }
    this.pointer.id = null; this.pointer.down = false;
    if (this.state) {
      if (this.state.holding) this._sound(this.state.variant === 'horn' ? 'hornStop' : 'waterStop');
      this.state.grabbing = false; this.state.scrubbing = false; this.state.painting = false; this.state.holding = false;
    }
  }

  _sound(name, detail = {}) { try { this.onSound(name, detail); } catch { /* audio must never break input */ } }

  start(task) {
    if (!task) return;
    if (!this.task || this.task.id !== task.id) {
      this.task = task;
      this._setup(task);
    }
    this.open = true;
    if (this.completed) { /* keep finished state, let player inspect / collect */ }
  }

  close() {
    this.open = false;
    this._releasePointer();
  }

  reset() {
    this.open = false;
    this._releasePointer();
    this.task = null;
    this.state = null;
    this.completed = false;
    this.quality = 'good';
    this.doneAt = 0;
    this.clock = 0;
    this._coachKey = '';
    this.ctx.clearRect(0, 0, W, H);
  }

  _setup(task) {
    this.completed = false;
    this.quality = 'good';
    this.doneAt = 0;
    this.clock = 0;
    this._releasePointer();
    this.pointer.inside = false;
    const variant = task.variant || '';
    switch (task.action) {
      case 'lashing':
        this.state = {
          kind: 'lashing', phase: 'route', next: 0,
          start: { x: 160, y: 365 },
          points: [{ x: 160, y: 365 }],
          checkpoints: [
            { x: 292, y: 218, label: '左导环' },
            { x: 674, y: 202, label: '右导环' },
            { x: 762, y: 384, label: '棘轮' },
          ],
          dragging: false, tension: 0, tensionHome: 762, handleX: 762, handleY: 384, handleSpan: 58,
          grabX: 0, grabHandleX: 0, lastDir: 0, strokes: 0, slackDrops: 0, missedGrabs: 0,
          particles: [], lastClick: -10, lockedAt: 0,
        };
        break;
      case 'wheel': {
        const steering = variant === 'steering';
        this.state = {
          kind: 'wheel', variant, center: steering ? { x: 470, y: 292 } : { x: 520, y: 292 },
          radius: steering ? 142 : 132, turns: steering ? 2.0 : 1.5,
          rotation: 0, waste: 0, grabbing: false, lastAngle: null, missedGrabs: 0,
        };
        break;
      }
      case 'stamp':
        this.state = {
          kind: 'stamp', variant, phase: 'idle', home: { x: 205, y: 352 }, stamp: { x: 205, y: 352 },
          target: { x: 624, y: 350 }, grabRadius: 88, hitRadius: 94,
          grabDX: 0, grabDY: 0, misses: 0, press: 0, ink: 0, wrongFlash: 0,
        };
        break;
      case 'hold':
        this.state = {
          kind: 'hold', variant, progress: 0, holding: false, breaks: 0, misses: 0,
          duration: variant === 'pour' ? 2.1 : variant === 'wash' ? 1.6 : 1.5,
          hit: variant === 'pour' ? { x: 724, y: 272, r: 122 } : variant === 'wash' ? { x: 706, y: 302, r: 118 } : { x: 716, y: 310, r: 120 },
          particles: [], ripples: [], lastSpawn: 0,
        };
        break;
      case 'maintenance':
        this._setupMaintenance();
        break;
      default:
        this.state = { kind: 'unknown' };
    }
  }

  _setupMaintenance() {
    const panel = { x: 142, y: 168, w: 676, h: 236, r: 26 };
    const rustDefs = [
      { x: 232, y: 258, rx: 68, ry: 40 }, { x: 326, y: 340, rx: 78, ry: 37 }, { x: 422, y: 248, rx: 54, ry: 34 },
      { x: 532, y: 332, rx: 92, ry: 41 }, { x: 646, y: 250, rx: 70, ry: 36 }, { x: 745, y: 342, rx: 54, ry: 32 },
      { x: 420, y: 362, rx: 42, ry: 22 }, { x: 598, y: 226, rx: 38, ry: 24 }, { x: 766, y: 252, rx: 32, ry: 20 },
    ];
    const rustPoints = []; const paintPoints = [];
    for (let y = panel.y + 26; y <= panel.y + panel.h - 26; y += 17) {
      for (let x = panel.x + 26; x <= panel.x + panel.w - 26; x += 17) {
        paintPoints.push({ x, y, alive: true });
        if (rustDefs.some((d) => ((x - d.x) / (d.rx * 0.9)) ** 2 + ((y - d.y) / (d.ry * 0.9)) ** 2 <= 1)) rustPoints.push({ x, y, alive: true });
      }
    }
    const rustLayer = document.createElement('canvas'); rustLayer.width = W; rustLayer.height = H;
    const rc = rustLayer.getContext('2d');
    const rng = rnd(4102);
    rc.save();
    rr(rc, panel.x + 4, panel.y + 4, panel.w - 8, panel.h - 8, panel.r - 4); rc.clip();
    for (const d of rustDefs) {
      for (let i = 0; i < 26; i++) {
        const ang = rng() * TAU, rad = rng() ** 0.65;
        const x = d.x + Math.cos(ang) * d.rx * 0.82 * rad, y = d.y + Math.sin(ang) * d.ry * 0.82 * rad;
        const rr0 = Math.min(d.rx, d.ry) * (0.3 + rng() * 0.55);
        const g = rc.createRadialGradient(x - rr0 * .25, y - rr0 * .3, rr0 * 0.1, x, y, rr0);
        const warm = rng() > 0.5;
        g.addColorStop(0, warm ? 'rgba(222,128,58,.98)' : 'rgba(186,82,39,.98)');
        g.addColorStop(0.55, warm ? 'rgba(164,70,35,.95)' : 'rgba(118,52,31,.96)');
        g.addColorStop(1, 'rgba(80,36,25,0)');
        rc.fillStyle = g; rc.beginPath(); rc.arc(x, y, rr0, 0, TAU); rc.fill();
      }
      for (let i = 0; i < 30; i++) {
        const a = rng() * TAU, r = rng() ** 0.5;
        rc.fillStyle = rng() > 0.45 ? 'rgba(92,42,26,.75)' : 'rgba(241,153,78,.8)';
        rc.beginPath(); rc.arc(d.x + Math.cos(a) * d.rx * r, d.y + Math.sin(a) * d.ry * r, 1.2 + rng() * 3.2, 0, TAU); rc.fill();
      }
    }
    rc.restore();
    const paintLayer = document.createElement('canvas'); paintLayer.width = W; paintLayer.height = H;
    this.state = {
      kind: 'maintenance', stage: 'rust', panel, rustDefs, rustPoints, paintPoints,
      rustLayer, rustCtx: rc, paintLayer, paintCtx: paintLayer.getContext('2d'),
      rustCleared: 0, paintCleared: 0, rustTotal: rustPoints.length, paintTotal: paintPoints.length,
      overspray: 0, wastedScrub: 0, particles: [], lastX: null, lastY: null, lastDirX: 1, lastDirY: 0,
      scrubbing: false, painting: false, stageFlash: 0, stageFlashText: '', lastScrubSound: 0,
      steelSpecks: (() => { const r = rnd(123); return Array.from({ length: 46 }, () => ({ x: panel.x + r() * panel.w, y: panel.y + r() * panel.h, w: 20 + r() * 70, a: 0.025 + r() * 0.06 })); })(),
    };
  }

  _finish(quality) {
    if (this.completed) return;
    this.completed = true;
    this.quality = quality === 'rough' ? 'rough' : 'good';
    this.doneAt = this.clock;
    this._releasePointer();
    this.onComplete({ quality: this.quality, taskId: this.task.id, action: this.task.action });
  }

  // ------------------------------------------------------------------ input
  _onDown(x, y) {
    const s = this.state;
    if (!s) return;
    if (s.kind === 'lashing') {
      if (s.phase === 'route') {
        const end = s.phase === 'route' && s.dragging ? this.pointer : s.points[s.points.length - 1];
        if (dist(x, y, end.x, end.y) <= 88) { s.dragging = true; }
        else { s.missedGrabs++; }
      } else if (s.phase === 'tension') {
        if (dist(x, y, s.handleX, s.handleY) <= 90) {
          s.grabbing = true; s.grabX = x; s.grabHandleX = s.handleX;
        } else s.missedGrabs++;
      }
    } else if (s.kind === 'wheel') {
      const d = dist(x, y, s.center.x, s.center.y);
      if (d >= 42 && d <= s.radius + 78) { s.grabbing = true; s.lastAngle = Math.atan2(y - s.center.y, x - s.center.x); }
      else s.missedGrabs++;
    } else if (s.kind === 'stamp') {
      if (s.phase === 'idle' || s.phase === 'drag') {
        if (dist(x, y, s.stamp.x, s.stamp.y) <= s.grabRadius) {
          s.phase = 'drag'; s.grabDX = x - s.stamp.x; s.grabDY = y - s.stamp.y; s.wrongFlash = 0;
          this._sound('stampUp');
        } else { s.misses++; this._sound('stampMiss'); }
      }
    } else if (s.kind === 'hold') {
      if (s.progress < 1 && dist(x, y, s.hit.x, s.hit.y) <= s.hit.r) {
        s.holding = true;
        this._sound(s.variant === 'horn' ? 'hornStart' : 'waterStart', { variant: s.variant });
      } else if (s.progress < 1) { s.misses++; this._sound('stampMiss'); }
    } else if (s.kind === 'maintenance') {
      if (s.stage === 'rust') {
        s.scrubbing = true; s.lastX = x; s.lastY = y; this._stampRust(x, y);
        this._maybeFinishRustStage();
      } else if (s.stage === 'paint') {
        s.painting = true; s.lastX = x; s.lastY = y; this._stampPaint(x, y, 0, 0);
        this._maybeFinishPaintStage();
      }
    }
  }

  _onMove(x, y) {
    const s = this.state;
    if (!s) return;
    if (s.kind === 'lashing') {
      if (s.phase === 'route' && s.dragging) {
        const cp = s.checkpoints[s.next];
        if (cp && dist(x, y, cp.x, cp.y) <= 74) {
          s.points.push({ x: cp.x, y: cp.y });
          s.next++;
          if (s.next >= s.checkpoints.length) {
            s.phase = 'tension'; s.dragging = false; s.handleX = s.tensionHome; s.lastDir = 0;
          }
        }
      } else if (s.phase === 'tension' && s.grabbing) {
        const lo = s.tensionHome - s.handleSpan, hi = s.tensionHome + s.handleSpan;
        const nx = clamp(s.grabHandleX + (x - s.grabX), lo, hi);
        const dx = nx - s.handleX;
        s.handleX = nx;
        if (Math.abs(dx) > 0.01) {
          s.tension = clamp(s.tension + Math.abs(dx) * 0.215, 0, 100);
          const dir = Math.sign(dx);
          if (s.lastDir !== 0 && dir !== s.lastDir) { s.strokes++; s.lastClick = this.clock; }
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
      if (!s.grabbing) return;
      const ang = Math.atan2(y - s.center.y, x - s.center.x);
      if (s.lastAngle === null) { s.lastAngle = ang; return; }
      let d = normAngle(ang - s.lastAngle);
      if (Math.abs(d) > 0.75) return; // finger jumped across the hub: ignore that discontinuity
      s.lastAngle = ang;
      const targetRad = s.turns * TAU;
      if (d > 0) { s.rotation = clamp(s.rotation + d, 0, targetRad); this._sound('wheelTick', { pitch: (s.rotation / targetRad) * 12 }); }
      else { s.waste += -d; this._sound('wheelReverse'); }
      if (s.rotation >= targetRad - 1e-5) {
        s.rotation = targetRad;
        this._sound('lock');
        this._finish(s.waste <= targetRad * 0.3 && s.missedGrabs <= 5 ? 'good' : 'rough');
      }
    } else if (s.kind === 'stamp') {
      if (s.phase === 'drag') {
        s.stamp.x = clamp(x - s.grabDX, 70, W - 70); s.stamp.y = clamp(y - s.grabDY, 80, H - 60);
      }
    } else if (s.kind === 'hold') {
      // Holding works anywhere the pointer is captured; the target check happens on press.
    } else if (s.kind === 'maintenance') {
      if (s.stage === 'rust' && s.scrubbing) {
        const d = dist(s.lastX, s.lastY, x, y);
        if (d > 0.5) {
          const pts = strokePoints(s.lastX, s.lastY, x, y, 7);
          for (const pt of pts) { this._stampRust(pt.x, pt.y); if (s.stage !== 'rust') break; }
          s.lastDirX = x - s.lastX; s.lastDirY = y - s.lastY;
          this._sound('scratch', { pitch: s.lastDirX });
          this._maybeFinishRustStage();
        }
        s.lastX = x; s.lastY = y;
      } else if (s.stage === 'paint' && s.painting) {
        const d = dist(s.lastX, s.lastY, x, y);
        if (d > 0.5) {
          const pts = strokePoints(s.lastX, s.lastY, x, y, 6);
          for (const pt of pts) {
            this._stampPaint(pt.x, pt.y, x - s.lastX, y - s.lastY);
            if (s.stage !== 'paint') break;
          }
          s.lastDirX = x - s.lastX; s.lastDirY = y - s.lastY;
          this._sound('paint', { pitch: s.lastDirY });
          this._maybeFinishPaintStage();
        }
        s.lastX = x; s.lastY = y;
      }
    }
  }

  _onUp(x, y, cancelled) {
    const s = this.state;
    if (!s) return;
    if (s.kind === 'lashing') {
      if (s.phase === 'route' && s.dragging) { s.dragging = false; if (!cancelled) s.slackDrops++; }
      if (s.phase === 'tension' && s.grabbing) { s.grabbing = false; }
    } else if (s.kind === 'wheel') {
      s.grabbing = false; s.lastAngle = null;
    } else if (s.kind === 'stamp') {
      if (s.phase === 'drag') {
        if (!cancelled && dist(s.stamp.x, s.stamp.y, s.target.x, s.target.y) <= s.hitRadius) {
          s.phase = 'stamping'; s.press = 0; s.stamp.x = s.target.x; s.stamp.y = s.target.y;
          this._sound('stampThud');
        } else {
          if (!cancelled) this._sound('stampMiss');
          if (!cancelled) { s.misses++; s.wrongFlash = 1; }
          s.phase = 'idle'; s.stamp.x = s.home.x; s.stamp.y = s.home.y;
        }
      }
    } else if (s.kind === 'hold') {
      if (s.holding && s.progress > 0.01 && s.progress < 1 && !cancelled) s.breaks++;
      if (s.holding) this._sound(s.variant === 'horn' ? 'hornStop' : 'waterStop');
      s.holding = false;
    } else if (s.kind === 'maintenance') {
      if (s.scrubbing && s.rustCleared > 0 && s.stage === 'rust' && !cancelled) { /* partial progress persists */ }
      s.scrubbing = false; s.painting = false; s.lastX = null; s.lastY = null;
    }
  }

  // -------------------------------------------------------------- coverage
  _stampRust(x, y) {
    const s = this.state;
    const R = 46;
    const rc = s.rustCtx;
    rc.save();
    rc.globalCompositeOperation = 'destination-out';
    const g = rc.createRadialGradient(x, y, R * 0.15, x, y, R * 1.1);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.72, 'rgba(0,0,0,.92)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    rc.fillStyle = g; rc.beginPath(); rc.arc(x, y, R * 1.1, 0, TAU); rc.fill();
    rc.restore();
    let hit = false;
    for (const p of s.rustPoints) {
      if (p.alive && dist(p.x, p.y, x, y) <= R * 0.93) {
        p.alive = false; s.rustCleared++; hit = true;
        if (s.particles.length < 80 && Math.random() < 0.55) {
          s.particles.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * 150, vy: -40 - Math.random() * 130, life: .45 + Math.random() * .3, age: 0, size: 2 + Math.random() * 3.5, color: Math.random() < .5 ? '#d9834c' : '#9f5434' });
        }
      }
    }
    const inside = x > s.panel.x - 8 && x < s.panel.x + s.panel.w + 8 && y > s.panel.y - 8 && y < s.panel.y + s.panel.h + 8;
    if (!hit && inside) s.wastedScrub += 7;
  }

  _maybeFinishRustStage() {
    const s = this.state;
    if (s.stage !== 'rust') return;
    const cov = s.rustCleared / Math.max(1, s.rustTotal);
    if (cov >= 0.94) {
      s.rustCleared = s.rustTotal;
      for (const p of s.rustPoints) p.alive = false;
      s.rustCtx.clearRect(0, 0, W, H);
      s.stage = 'paint'; s.stageFlash = 1; s.stageFlashText = '锈除净了！换漆刷 →';
      s.scrubbing = false; s.painting = false; s.lastX = null; s.lastY = null;
      this._sound('stageSwap');
      this._releasePointer();
    }
  }

  _stampPaint(x, y, dx, dy) {
    const s = this.state;
    const R = 48;
    const pc = s.paintCtx;
    pc.save();
    rr(pc, s.panel.x + 3, s.panel.y + 3, s.panel.w - 6, s.panel.h - 6, s.panel.r - 3); pc.clip();
    // Wet teal enamel, slightly lighter in the middle.
    const g = pc.createRadialGradient(x - R * .2, y - R * .25, 2, x, y, R);
    g.addColorStop(0, 'rgba(74,197,186,.98)');
    g.addColorStop(0.62, 'rgba(42,154,152,.98)');
    g.addColorStop(1, 'rgba(23,112,118,.96)');
    pc.fillStyle = g; pc.beginPath(); pc.arc(x, y, R, 0, TAU); pc.fill();
    if (dx || dy) {
      pc.strokeStyle = 'rgba(180,255,240,.18)'; pc.lineWidth = 10; pc.lineCap = 'round';
      pc.beginPath(); pc.moveTo(x - R * .35, y - R * .38); pc.lineTo(x + R * .3, y - R * .38); pc.stroke();
    }
    pc.restore();
    let hit = false;
    for (const p of s.paintPoints) {
      if (p.alive && dist(p.x, p.y, x, y) <= R * 0.94) { p.alive = false; s.paintCleared++; hit = true; }
    }
    const P = s.panel;
    const near = x > P.x - 10 && x < P.x + P.w + 10 && y > P.y - 10 && y < P.y + P.h + 10;
    if (!near && x >= 0 && x <= W && y >= 0 && y <= H) s.overspray += 6;
  }

  _maybeFinishPaintStage() {
    const s = this.state;
    if (s.stage !== 'paint') return;
    const cov = s.paintCleared / Math.max(1, s.paintTotal);
    if (cov >= 0.94) {
      // Finish the last few specks cleanly (wash-game / ScratchCard lesson).
      s.paintCleared = s.paintTotal;
      for (const p of s.paintPoints) p.alive = false;
      const pc = s.paintCtx;
      pc.save();
      rr(pc, s.panel.x + 3, s.panel.y + 3, s.panel.w - 6, s.panel.h - 6, s.panel.r - 3); pc.clip();
      const g = pc.createLinearGradient(s.panel.x, s.panel.y, s.panel.x + s.panel.w, s.panel.y + s.panel.h);
      g.addColorStop(0, '#2c9f9a'); g.addColorStop(0.48, '#42b9ae'); g.addColorStop(1, '#237e86');
      pc.fillStyle = g; pc.fillRect(s.panel.x, s.panel.y, s.panel.w, s.panel.h);
      pc.restore();
      s.stage = 'done'; s.stageFlash = 1; s.stageFlashText = '新漆均匀，亮得反光！';
      s.painting = false; s.lastX = null; s.lastY = null;
      const quality = s.wastedScrub <= 5500 && s.overspray <= 1400 ? 'good' : 'rough';
      this._finish(quality);
    }
  }

  // ---------------------------------------------------------------- update
  update(dt, now) {
    if (!this.state) return;
    const s = this.state;
    this.clock += dt;
    if (s.kind === 'stamp') {
      if (s.wrongFlash > 0) s.wrongFlash = Math.max(0, s.wrongFlash - dt * 2.4);
      if (this.completed) {
        s.ink = Math.min(1, s.ink + dt * 4.2);
        // Lift the seal away so the freshly stamped mark is fully visible.
        const k = Math.min(1, dt * 10);
        s.stamp.x += (s.home.x - s.stamp.x) * k;
        s.stamp.y += (s.home.y - s.stamp.y) * k;
      }
      if (s.phase === 'stamping') {
        s.press += dt;
        if (s.press >= 0.26) { s.phase = 'done'; this._finish(s.misses <= 1 ? 'good' : 'rough'); }
      }
    } else if (s.kind === 'hold') {
      if (s.holding && s.progress < 1) {
        s.progress = clamp(s.progress + dt / s.duration, 0, 1);
        const spawn = s.variant === 'wash' ? 0.05 : s.variant === 'pour' ? 0.11 : 0.08;
        s.lastSpawn += dt;
        if (s.lastSpawn > spawn) {
          s.lastSpawn = 0;
          if (s.variant === 'pour') this._sound('bubble');
          else if (s.variant === 'wash') this._sound('ripple');
          else if (s.variant === 'horn') this._sound('hornSteam');
          if (s.particles.length < 90) {
            if (s.variant === 'pour') s.particles.push({ x: 456 + (Math.random() - .5) * 18, y: 318, vx: (Math.random() - .5) * 30, vy: -35 - Math.random() * 30, life: .8, age: 0, size: 6 + Math.random() * 7, color: 'rgba(255,255,255,.45)' });
            else if (s.variant === 'wash') s.particles.push({ x: 472 + (Math.random() - .5) * 70, y: 388, vx: (Math.random() - .5) * 160, vy: -70 - Math.random() * 130, life: .45, age: 0, size: 3 + Math.random() * 4, color: '#d8fbff' });
            else {
              const ring = s.ripples.length < 7 ? { r: 24, alpha: 0.9 } : null;
              if (ring) s.ripples.push(ring);
              s.particles.push({ x: 305 + (Math.random() - .5) * 30, y: 250 + (Math.random() - .5) * 24, vx: -70 - Math.random() * 60, vy: -15 - Math.random() * 40, life: .55, age: 0, size: 18 + Math.random() * 16, color: 'rgba(255,240,215,.32)' });
            }
          }
        }
        if (s.progress >= 1) {
          if (s.holding) this._sound(s.variant === 'horn' ? 'hornStop' : 'waterStop');
          s.holding = false;
          this._finish(s.breaks <= 2 ? 'good' : 'rough');
          this._releasePointer();
        }
      }
    } else if (s.kind === 'maintenance') {
      if (s.stageFlash > 0) s.stageFlash = Math.max(0, s.stageFlash - dt * 0.55);
    }
    // shared particles / timers
    if (s.particles?.length) {
      for (const p of s.particles) {
        p.age = (p.age || 0) + dt;
        p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
        if (s.kind === 'maintenance') { p.vy = (p.vy || 0) + 260 * dt; }
        else if (s.variant === 'pour') { p.vy = (p.vy || 0) - 10 * dt; }
        else if (s.variant === 'horn') { p.vx = (p.vx || 0) * 0.98; p.vy = (p.vy || 0) * 0.98; }
        else { p.vy = (p.vy || 0) + (s.variant === 'wash' ? 420 : -12) * dt; }
      }
      s.particles = s.particles.filter((p) => (p.age || 0) < (p.life || .55));
    }
    if (s.ripples?.length) {
      for (const r of s.ripples) { r.r += dt * 150; r.alpha -= dt * 1.1; }
      s.ripples = s.ripples.filter((r) => r.alpha > 0);
    }
    this.draw();
  }

  // --------------------------------------------------------------- coach API
  coach() {
    const s = this.state;
    if (!this.task || !s) return { progress: 0, step: 0, hint: '', done: false, quality: this.quality };
    let progress = 0, step = 0, hint = '';
    if (s.kind === 'lashing') {
      progress = s.phase === 'route' ? (s.next / s.checkpoints.length) * 0.32 : 0.32 + (s.tension / 100) * 0.68;
      if (this.completed) { progress = 1; step = 2; hint = '绑带绷直，棘轮扣死，货箱不再跳了。'; }
      else if (s.phase === 'route') { step = 0; hint = s.dragging ? `拖向：${s.checkpoints[s.next]?.label || '棘轮'}` : `按住绑带末端，拖过 ${s.next}/${s.checkpoints.length} 个导环`; }
      else { step = 1; hint = `棘轮张力 ${Math.round(s.tension)}% · 按住手柄左右往复拉紧`; }
    } else if (s.kind === 'wheel') {
      progress = s.rotation / (s.turns * TAU); step = this.completed ? 2 : (s.grabbing ? 1 : 0);
      const turnsNow = (s.rotation / TAU).toFixed(2);
      hint = this.completed ? '手轮到位，压力回落，报警灯转绿。' : `按住外圈顺时针转动 · ${turnsNow} / ${s.turns.toFixed(1)} 圈`;
    } else if (s.kind === 'stamp') {
      progress = s.phase === 'idle' ? 0 : s.phase === 'drag' ? 0.55 : s.phase === 'stamping' ? 0.85 : 1;
      step = s.phase === 'idle' ? 0 : (this.completed ? 2 : 1);
    hint = this.completed ? '值班交接章落在线中央，印泥清晰。' : s.phase === 'drag' ? '拖到交接签名线中央，松手盖下' : `按住左边值班交接章拿起${s.misses ? ` · 已盖歪 ${s.misses} 次` : ''}`;
    } else if (s.kind === 'hold') {
      progress = s.progress; step = this.completed ? 2 : (s.holding ? 1 : 0);
      const label = s.variant === 'pour' ? '热水正在注入泡面杯' : s.variant === 'wash' ? '冷水正在冲走困意' : '汽笛拉环正在吃劲';
      hint = this.completed ? (s.variant === 'pour' ? '一碗热汤面，泡开了。' : s.variant === 'wash' ? '洗完脸，人清醒了。' : '长笛响彻港池，可以离泊了。') : s.holding ? `${label} · ${Math.round(s.progress * 100)}%` : `按住${s.variant === 'pour' ? '水壶把手' : s.variant === 'wash' ? '红色冷水阀' : '汽笛拉环'}不要松`;
    } else if (s.kind === 'maintenance') {
      const rp = s.rustCleared / Math.max(1, s.rustTotal), pp = s.paintCleared / Math.max(1, s.paintTotal);
      progress = s.stage === 'rust' ? rp * 0.5 : s.stage === 'paint' ? 0.5 + pp * 0.5 : 1;
      step = this.completed ? 2 : (s.stage === 'rust' ? 0 : 1);
      hint = this.completed ? '锈净见钢，新漆上光；护栏底板焕然一新。' : s.stage === 'rust' ? `钢丝刷来回除锈 · 已清除 ${Math.round(rp * 100)}%` : `换刷子蘸漆，拖过底板 · 已刷匀 ${Math.round(pp * 100)}%`;
    }
    return { progress: clamp(progress, 0, 1), step, hint, done: this.completed, quality: this.quality, action: this.task.action, stage: s.stage || '' };
  }

  // ------------------------------------------------------------------ draw
  draw() {
    const ctx = this.ctx; const s = this.state;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (!s) { ctx.restore(); return; }
    switch (s.kind) {
      case 'lashing': this._drawLashing(ctx, s); break;
      case 'wheel': this._drawWheelStage(ctx, s); break;
      case 'stamp': this._drawStampStage(ctx, s); break;
      case 'hold': this._drawHold(ctx, s); break;
      case 'maintenance': this._drawMaintenance(ctx, s); break;
      default: break;
    }
    if (this.completed) this._drawDoneBadge(ctx, s);
    ctx.restore();
  }

  _drawDoneBadge(ctx, s) {
    const good = this.quality === 'good';
    const t = this.clock - this.doneAt;
    const pop = Math.min(1, Math.max(0, t * 6));
    ctx.save();
    // subtle celebration wash at the bottom, kept away from the work result
    const g = ctx.createLinearGradient(0, H - 96, 0, H);
    g.addColorStop(0, 'rgba(4,22,31,0)'); g.addColorStop(1, 'rgba(4,22,31,.78)');
    ctx.fillStyle = g; ctx.fillRect(0, H - 96, W, 96);
    const label = good ? '动作到位 · 干净利落' : '动作完成 · 还能更稳';
    let sub = good ? '老轨在广播里点了你的名字' : '做完了，但手感还可以再练';
    if (this.task?.workType === 'personal') sub = good ? '个人状态调整，不算岗位考核' : '个人休息完成，先稳住状态';
    else if (this.task?.verifier && ROLES[this.task.verifier]) {
      const r = ROLES[this.task.verifier];
      sub = good ? `${r.name}已验收` : `${r.name}：再练稳一点`;
    }
    ctx.translate(W / 2, H - 42);
    ctx.scale(0.9 + pop * 0.1, 0.9 + pop * 0.1);
    rr(ctx, -245, -30, 490, 58, 29); ctx.fillStyle = good ? 'rgba(26,125,112,.95)' : 'rgba(148,91,39,.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,241,210,.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.arc(-206, -1, 17, 0, TAU); ctx.fill();
    checkmark(ctx, -206, 0, 18, good ? '#1c7c70' : '#a45b24', 4.5);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff8e8'; ctx.font = '900 23px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.fillText(label, -178, -1);
    ctx.fillStyle = 'rgba(255,241,210,.72)'; ctx.font = '700 14px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.fillText(sub, 66, 0);
    ctx.restore();
  }

  _drawLashing(ctx, s) {
    // storm deck backdrop
    let g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a2a3c'); g.addColorStop(0.34, '#1a5d69'); g.addColorStop(0.35, '#103d4a'); g.addColorStop(1, '#071f2b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // far sea + lightning glow
    ctx.fillStyle = 'rgba(61,161,169,.36)'; ctx.beginPath(); ctx.moveTo(0, 182); for (let x = 0; x <= W; x += 60) ctx.lineTo(x, 176 + Math.sin(x * .03 + this.clock * 2) * 8); ctx.lineTo(W, 194); ctx.lineTo(0, 194); ctx.fill();
    glow(ctx, 810, 54, 170, 'rgba(190,236,240,.22)');
    drawRain(ctx, this.clock, 46, 0.18);
    // deck planks
    for (let i = 0; i < 10; i++) {
      const y = 200 + i * 38;
      ctx.strokeStyle = `rgba(116,205,191,${0.05 + i * 0.006})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(142,217,196,.12)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 190); ctx.lineTo(W, 190); ctx.stroke();
    // safety chevrons at deck edge
    for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(242,139,60,.28)'; ctx.beginPath(); ctx.moveTo(28 + i * 22, 194); ctx.lineTo(44 + i * 22, 194); ctx.lineTo(34 + i * 22, 208); ctx.lineTo(18 + i * 22, 208); ctx.fill(); }
    // crate rocks with slack; stops when tension is high / locked
    const amp = s.phase === 'locked' ? 0 : 0.02 + (1 - s.tension / 100) * 0.05;
    const angle = Math.sin(this.clock * 7.2) * amp;
    ctx.save(); ctx.translate(490, 432); ctx.rotate(angle); ctx.translate(-490, -432);
    // back crate
    rr(ctx, 348, 184, 258, 110, 16); ctx.fillStyle = '#ce6d32'; ctx.fill(); ctx.strokeStyle = '#6e321d'; ctx.lineWidth = 6; ctx.stroke();
    rr(ctx, 372, 204, 208, 70, 10); ctx.fillStyle = '#f2a24e'; ctx.fill();
    ctx.fillStyle = '#ffe6b0'; ctx.font = '900 28px "Trebuchet MS","Microsoft YaHei",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('PC-90 · 2号', 478, 242);
    // main crate
    rr(ctx, 326, 226, 322, 208, 22); ctx.fillStyle = '#d87534'; ctx.fill(); ctx.strokeStyle = '#70331d'; ctx.lineWidth = 8; ctx.stroke();
    const cg = ctx.createLinearGradient(0, 226, 0, 434); cg.addColorStop(0, 'rgba(255,196,118,.34)'); cg.addColorStop(.4, 'rgba(255,196,118,0)'); ctx.fillStyle = cg; rr(ctx, 332, 232, 310, 196, 18); ctx.fill();
    // corner guards
    for (const [cx, cy] of [[336, 238], [622, 238], [336, 406], [622, 406]]) { rr(ctx, cx - 15, cy - 15, 32, 32, 8); ctx.fillStyle = '#1f606c'; ctx.fill(); ctx.fillStyle = '#5bb7ad'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, TAU); ctx.fill(); }
    // painted label plate
    rr(ctx, 376, 300, 220, 76, 14); ctx.fillStyle = '#fff1d2'; ctx.fill();
    ctx.fillStyle = '#173b4b'; ctx.font = '900 31px "Trebuchet MS","Microsoft YaHei",sans-serif'; ctx.fillText('小心轻放', 486, 328);
    ctx.font = '800 17px "Trebuchet MS",sans-serif'; ctx.fillStyle = '#2c8f8a'; ctx.fillText('FRAGILE · KEEP LASHED', 486, 356);
    // motion ticks
    if (s.phase !== 'locked' && Math.abs(angle) > 0.018) {
      ctx.strokeStyle = 'rgba(255,224,147,.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(486, 436, 190, side > 0 ? -0.45 : Math.PI + 0.1, side > 0 ? -0.1 : Math.PI + 0.45); ctx.stroke(); }
    }
    ctx.restore();

    // anchor base / ratchet spool at left
    ctx.save();
    ctx.fillStyle = 'rgba(3,20,28,.4)'; ctx.beginPath(); ctx.ellipse(160, 392, 46, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#173b4b'; ctx.beginPath(); ctx.arc(160, 365, 28, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(160, 365, 18, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#f28b3c'; ctx.beginPath(); ctx.arc(160, 365, 9, 0, TAU); ctx.fill();
    ctx.restore();
    // fixed guide rings
    for (let i = 0; i < s.checkpoints.length; i++) {
      const cp = s.checkpoints[i]; const done = i < s.next;
      ctx.save();
      ctx.strokeStyle = done ? '#8ed9c4' : '#ffe08a'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(cp.x, cp.y, 17, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(7,29,39,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cp.x, cp.y, 24, 0, TAU); ctx.stroke();
      if (done) { ctx.fillStyle = 'rgba(26,125,112,.25)'; ctx.beginPath(); ctx.arc(cp.x, cp.y, 22, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    // strap points including the live dragging end
    const pts = [...s.points];
    if (s.phase === 'route' && s.dragging) pts.push({ x: this.pointer.x, y: this.pointer.y });
    if (s.phase !== 'route') pts.push({ x: s.handleX, y: s.handleY });
    this._drawStrap(ctx, pts, s);
    // ratchet lever (visible once route reaches ratchet)
    if (s.phase === 'tension' || s.phase === 'locked') {
      const hx = s.handleX, hy = s.handleY;
      ctx.save();
      ctx.fillStyle = 'rgba(3,20,28,.45)'; ctx.beginPath(); ctx.ellipse(762, 418, 52, 16, 0, 0, TAU); ctx.fill();
      rr(ctx, 738, 354, 48, 60, 12); ctx.fillStyle = '#173b4b'; ctx.fill(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 4; ctx.stroke();
      ctx.translate(hx, hy); ctx.rotate(clamp((hx - 762) / 200, -.25, .25));
      rr(ctx, -30, -18, 60, 38, 15); ctx.fillStyle = s.phase === 'locked' ? '#ffd166' : '#f28b3c'; ctx.fill(); ctx.strokeStyle = '#6b2f1c'; ctx.lineWidth = 5; ctx.stroke();
      for (let i = -2; i <= 2; i++) { ctx.strokeStyle = 'rgba(107,47,28,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(i * 9, -10); ctx.lineTo(i * 9, 12); ctx.stroke(); }
      ctx.restore();
      // tension gauge over the ratchet
      const bx = 842, by = 338;
      rr(ctx, bx - 58, by - 20, 116, 30, 15); ctx.fillStyle = 'rgba(7,29,39,.82)'; ctx.fill();
      rr(ctx, bx - 51, by - 10, 102, 10, 5); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
      rr(ctx, bx - 51, by - 10, 102 * (s.tension / 100), 10, 5); ctx.fillStyle = s.tension >= 100 ? '#8ed9c4' : '#ffd166'; ctx.fill();
      text(ctx, `张力 ${Math.round(s.tension)}%`, bx, by + 19, { size: 15, color: '#ffe3a9' });
    }
    // guide cues
    if (!this.completed) {
      if (s.phase === 'route') {
        const cp = s.checkpoints[s.next];
        if (!s.dragging) {
          const end = s.points[s.points.length - 1];
          targetPulse(ctx, end.x, end.y, 34, this.clock, '#ffe08a', s.next === 0 ? '按住带扣' : '继续拖');
        }
        if (cp) targetPulse(ctx, cp.x, cp.y, 27, this.clock, '#ffe08a', cp.label);
      } else if (s.phase === 'tension') {
        if (!s.grabbing) targetPulse(ctx, s.handleX, s.handleY, 38, this.clock, '#ffe08a', '按住棘轮');
        // direction arrow hint
        text(ctx, '← 往复拉紧 →', 762, 458, { size: 18, color: '#ffe3a9' });
      }
    }
    pointerHalo(ctx, this.pointer, this.pointer.down, '#ffe08a');
  }

  _drawStrap(ctx, pts, s) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // subtle shadow under the strap
    ctx.strokeStyle = 'rgba(3,20,28,.45)'; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.moveTo(pts[0].x + 3, pts[0].y + 5); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + 3, pts[i].y + 5); ctx.stroke();
    ctx.strokeStyle = '#6c3b1e'; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
    ctx.strokeStyle = '#ffc857'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,202,.62)'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // -------------------------------------------------------------- wheel art
  _drawWheelStage(ctx, s) {
    const steering = s.variant === 'steering';
    const progress = s.rotation / (s.turns * TAU);
    let g = ctx.createLinearGradient(0, 0, 0, H);
    if (steering) { g.addColorStop(0, '#071e2c'); g.addColorStop(.5, '#103e4d'); g.addColorStop(1, '#092633'); }
    else { g.addColorStop(0, '#164652'); g.addColorStop(.55, '#1c5a64'); g.addColorStop(1, '#0b2d3b'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // background details: windows on steering / machinery wall on separator
    if (steering) {
      for (const wx of [34, 690]) { rr(ctx, wx, 40, 236, 128, 22); ctx.fillStyle = '#0c2f40'; ctx.fill(); ctx.strokeStyle = '#baa77f'; ctx.lineWidth = 10; ctx.stroke(); drawRain(ctx, this.clock, 12, .22); }
      for (let i = 0; i < 2; i++) { rr(ctx, 44 + i * 876, 84, 12, 80, 6); ctx.fillStyle = 'rgba(8,35,45,.6)'; ctx.fill(); }
    } else {
      for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(142,217,196,.06)'; ctx.fillRect(56 + i * 128, 28, 66, 108); rr(ctx, 58 + i * 128, 30, 62, 104, 10); ctx.fillStyle = '#124753'; ctx.fill(); ctx.strokeStyle = 'rgba(142,217,196,.22)'; ctx.lineWidth = 3; ctx.stroke(); }
    }
    // main console plate
    rr(ctx, 54, 142, 852, 360, 34); ctx.fillStyle = steering ? 'rgba(9,42,55,.92)' : 'rgba(211,227,214,.12)'; ctx.fill();
    ctx.strokeStyle = steering ? '#b9aa84' : 'rgba(185,224,212,.4)'; ctx.lineWidth = 6; ctx.stroke();
    // variant machine art left side
    if (!steering) {
      rr(ctx, 96, 184, 164, 244, 28); ctx.fillStyle = '#e8d8ad'; ctx.fill(); ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 6; ctx.stroke();
      rr(ctx, 112, 204, 132, 86, 18); ctx.fillStyle = '#1f606c'; ctx.fill();
      text(ctx, '油水分离器', 178, 228, { size: 20, color: '#fff1d2' });
      text(ctx, '15 ppm', 178, 262, { size: 29, weight: 900, color: progress > .8 ? '#b7f5d6' : '#ffbe6b', family: '"Trebuchet MS","Microsoft YaHei",sans-serif' });
      rr(ctx, 118, 312, 120, 18, 9); ctx.fillStyle = 'rgba(23,59,75,.2)'; ctx.fill();
      rr(ctx, 118, 312, 120 - progress * 52, 18, 9); ctx.fillStyle = progress > .8 ? '#2cbfa4' : '#f28b3c'; ctx.fill();
      text(ctx, '排污旁通', 178, 362, { size: 17, color: '#173b4b' });
      for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(240,139,60,.55)'; ctx.beginPath(); ctx.ellipse(144 + i * 34, 398 + Math.sin(this.clock * 2 + i) * 3, 9, 13, 0, 0, TAU); ctx.fill(); }
    } else {
      // small warning lamps
      for (let i = 0; i < 3; i++) {
        const on = progress >= 1; ctx.fillStyle = on ? '#6fe0b7' : i === 0 ? '#ff795a' : '#f5b955';
        ctx.beginPath(); ctx.arc(118 + i * 44, 204, 12, 0, TAU); ctx.fill();
        if (!on && i === 0) glow(ctx, 118, 204, 36, 'rgba(255,100,70,.4)');
        ctx.strokeStyle = 'rgba(4,25,35,.6)'; ctx.lineWidth = 3; ctx.stroke();
      }
      text(ctx, 'EMERGENCY STEERING', 128, 246, { size: 16, color: 'rgba(255,241,210,.65)', align: 'left', family: '"Trebuchet MS",sans-serif' });
      text(ctx, '应急舵机', 128, 274, { size: 21, color: '#ffe3a9', align: 'left' });
    }
    // pressure gauge right side
    const gx = 820, gy = 232, gr = 76;
    ctx.save();
    ctx.fillStyle = '#0b2b38'; ctx.beginPath(); ctx.arc(gx, gy, gr + 10, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e5cf9f'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.arc(gx, gy, gr, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(23,59,75,.35)'; ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { const a = (-210 + i * 26.25) * Math.PI / 180; const r0 = i >= 6 ? '#e87866' : '#45636d'; ctx.strokeStyle = r0; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * (gr - 16), gy + Math.sin(a) * (gr - 16)); ctx.lineTo(gx + Math.cos(a) * (gr - 5), gy + Math.sin(a) * (gr - 5)); ctx.stroke(); }
    const na = (-210 + progress * 210) * Math.PI / 180;
    ctx.strokeStyle = '#c95736'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(na) * (gr - 20), gy + Math.sin(na) * (gr - 20)); ctx.stroke();
    ctx.fillStyle = '#173b4b'; ctx.beginPath(); ctx.arc(gx, gy, 8, 0, TAU); ctx.fill();
    text(ctx, steering ? `${Math.round(progress * 100)}%` : `${Math.max(0, Math.round(15 - progress * 10))} ppm`, gx, gy + 36, { size: 20, weight: 900, color: '#173b4b' });
    ctx.restore();
    text(ctx, steering ? '应急油压' : '舷外排出', gx, gy + gr + 34, { size: 19, color: '#ffe3a9' });
    // handwheel
    this._drawHandwheel(ctx, s.center.x, s.center.y, s.radius, steering ? '#e66d43' : '#f28b3c', steering ? '#8b321d' : '#9b4d1d', s.rotation, s.grabbing || this.completed);
    if (!this.completed) {
      const label = !s.grabbing ? '按住外圈 · 顺时针转' : '继续转，稳住方向';
      targetPulse(ctx, s.center.x + s.radius, s.center.y, 26, this.clock, '#ffe08a', label);
    }
    if (!this.completed) text(ctx, `${(s.rotation / TAU).toFixed(2)} / ${s.turns.toFixed(1)} 圈`, s.center.x, 470, { size: 22, color: '#fff1d2' });
    pointerHalo(ctx, this.pointer, this.pointer.down, '#ffe08a');
  }

  _drawHandwheel(ctx, cx, cy, r, main, dark, rot, active) {
    ctx.save();
    ctx.fillStyle = 'rgba(3,18,26,.45)'; ctx.beginPath(); ctx.arc(cx + 7, cy + 10, r + 10, 0, TAU); ctx.fill();
    // base ring
    ctx.strokeStyle = '#071f2b'; ctx.lineWidth = 34; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = dark; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = main; ctx.lineWidth = 18; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,218,.28)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, TAU); ctx.stroke();
    // spokes + hub rotating
    ctx.translate(cx, cy); ctx.rotate(rot);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      ctx.strokeStyle = '#071f2b'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.stroke();
      ctx.strokeStyle = dark; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.stroke();
      ctx.strokeStyle = main; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.stroke();
      if (i === 0) { ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(r, 0, 13, 0, TAU); ctx.fill(); ctx.strokeStyle = '#6b2f1c'; ctx.lineWidth = 4; ctx.stroke(); }
    }
    ctx.fillStyle = '#071f2b'; ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill();
    ctx.fillStyle = main; ctx.beginPath(); ctx.arc(0, 0, 31, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#6b2f1c'; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    if (active) glow(ctx, cx, cy, r + 48, 'rgba(255,209,102,.10)');
  }

  // -------------------------------------------------------------- stamp art
  _drawStampStage(ctx, s) {
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b2d3b'); g.addColorStop(1, '#154854');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // desk wood grain
    for (let i = 0; i < 14; i++) { ctx.fillStyle = `rgba(142,217,196,${0.025 + (i % 3) * .01})`; ctx.fillRect(0, 120 + i * 32, W, 10); }
    // open logbook
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
    rr(ctx, 106, 68, 752, 414, 24); ctx.fillStyle = '#fff8e8'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#d9c7a5'; ctx.fillRect(476, 82, 5, 386);
    ctx.strokeStyle = '#e6d2ad'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(150, 160 + i * 44); ctx.lineTo(444, 160 + i * 44); ctx.stroke(); }
    rr(ctx, 512, 92, 306, 44, 12); ctx.fillStyle = '#f28b3c'; ctx.fill();
    text(ctx, '航海日志 · DECK LOG', 665, 115, { size: 22, weight: 900, color: '#17313b' });
    text(ctx, '航次 23 / 90 天 · 天气：风暴转晴', 150, 126, { size: 21, align: 'left', color: '#173b4b' });
    text(ctx, '交班人：阿岚（值班水手）', 150, 192, { size: 20, align: 'left', color: '#45636d' });
    text(ctx, '接班人：你（实习水手）', 150, 236, { size: 20, align: 'left', color: '#45636d' });
    text(ctx, '复核人：大副（甲板部）', 150, 280, { size: 20, align: 'left', color: '#45636d' });
    text(ctx, '轮机部跟进：排污阀待复核', 150, 324, { size: 20, align: 'left', color: '#45636d' });
    text(ctx, '备注：风暴窗口注意横摇，交班清楚再离岗。', 150, 392, { size: 18, align: 'left', color: '#6b7f84' });
    text(ctx, '交接签名线 · 值班交接章', s.target.x, s.target.y - 54, { size: 20, color: '#45636d' });
    ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.target.x - 118, s.target.y + 42); ctx.lineTo(s.target.x + 118, s.target.y + 42); ctx.stroke();
    text(ctx, '大副复核 · 实习水手代盖交接章', s.target.x, s.target.y + 66, { size: 15, color: '#6b7f84' });
    if (!this.completed && s.phase === 'idle') {
      const pulse = 0.5 + 0.5 * Math.sin(this.clock * 5);
      ctx.save(); ctx.strokeStyle = `rgba(201,87,54,${0.35 + pulse * 0.4})`; ctx.lineWidth = 4; ctx.setLineDash([10, 9]); ctx.beginPath(); ctx.arc(s.target.x, s.target.y - 2, 82 + pulse * 6, 0, TAU); ctx.stroke(); ctx.restore();
      targetPulse(ctx, s.stamp.x, s.stamp.y, 66, this.clock, '#ffe08a', '按住交接章');
    }
    if (s.wrongFlash > 0 && !this.completed) {
      text(ctx, '盖歪了！拿起来，对准虚线圈再盖', W / 2, 506, { size: 21, color: '#ffb08c' });
    }
    // ink seal (once stamped)
    const ink = s.phase === 'stamping' ? 0 : s.ink;
    if (this.completed && ink > 0) {
      ctx.save(); ctx.translate(s.target.x, s.target.y - 2); ctx.rotate(-0.08); ctx.globalAlpha = 0.88 * Math.min(1, ink); ctx.scale(1 + (1 - Math.min(1, ink)) * 0.25, 1 + (1 - Math.min(1, ink)) * 0.25);
      ctx.strokeStyle = '#d6533d'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, 64, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, 53, 0, TAU); ctx.stroke();
      text(ctx, '交接确认', 0, -12, { size: 25, weight: 900, color: '#d6533d' });
      text(ctx, 'PASS · 08:00', 0, 24, { size: 13, weight: 900, color: '#d6533d', family: '"Trebuchet MS",sans-serif' });
      ctx.fillStyle = '#d6533d'; ctx.beginPath(); ctx.arc(-41, 41, 2.5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(40, -40, 2.2, 0, TAU); ctx.fill();
      ctx.restore();
    }
    // the brass stamp
    let sx = s.stamp.x, sy = s.stamp.y, lift = 0;
    if (s.phase === 'stamping') { const p = Math.min(1, s.press / 0.26); lift = p < .5 ? p * 18 : (1 - p) * 18; }
    else if (s.phase === 'done') lift = 0;
    else if (s.phase === 'drag') lift = -6;
    ctx.save(); ctx.translate(sx, sy - lift);
    if (s.phase === 'idle') { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8; }
    // base
    rr(ctx, -50, 8, 100, 32, 10); ctx.fillStyle = '#8a5a24'; ctx.fill(); ctx.strokeStyle = '#4c2a15'; ctx.lineWidth = 5; ctx.stroke();
    rr(ctx, -42, 30, 84, 16, 6); ctx.fillStyle = '#c95736'; ctx.fill(); ctx.strokeStyle = '#7a2d20'; ctx.lineWidth = 3; ctx.stroke();
    // neck + handle
    rr(ctx, -15, -28, 30, 42, 9); ctx.fillStyle = '#b87a36'; ctx.fill(); ctx.strokeStyle = '#4c2a15'; ctx.lineWidth = 5; ctx.stroke();
    rr(ctx, -23, -58, 46, 38, 15); ctx.fillStyle = '#95582d'; ctx.fill(); ctx.strokeStyle = '#4c2a15'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#ffe2a6'; ctx.beginPath(); ctx.arc(-10, -50, 5, 0, TAU); ctx.fill();
    ctx.restore();
    text(ctx, s.phase === 'drag' ? '松手盖章' : this.completed ? '章正，印清' : '按住拿起', sx, sy + 70, { size: 17, color: '#ffe3a9' });
    pointerHalo(ctx, this.pointer, this.pointer.down, '#ffe08a');
  }

  // ---------------------------------------------------------- pour/wash/horn
  _drawHold(ctx, s) {
    if (s.variant === 'pour') this._drawPour(ctx, s);
    else if (s.variant === 'wash') this._drawWash(ctx, s);
    else this._drawHorn(ctx, s);
    // common progress arc around the hold point
    ctx.save();
    const h = s.hit;
    ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(7,29,39,.45)'; ctx.beginPath(); ctx.arc(h.x, h.y, 62, 0, TAU); ctx.stroke();
    ctx.strokeStyle = s.holding ? '#ffe08a' : 'rgba(255,224,138,.55)'; ctx.beginPath(); ctx.arc(h.x, h.y, 62, -Math.PI / 2, -Math.PI / 2 + TAU * s.progress); ctx.stroke();
    if (!this.completed && !s.holding) targetPulse(ctx, h.x, h.y, 34, this.clock, '#ffe08a', s.variant === 'pour' ? '按住水壶' : s.variant === 'wash' ? '按住冷水阀' : '按住汽笛拉环');
    ctx.restore();
    pointerHalo(ctx, this.pointer, this.pointer.down, '#ffe08a');
  }

  _drawPour(ctx, s) {
    const p = s.progress, t = this.clock;
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f5dfb0'); g.addColorStop(.68, '#e8c489'); g.addColorStop(.69, '#c99359'); g.addColorStop(1, '#8e5f3d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // cabin wall tiles & porthole
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { ctx.strokeStyle = 'rgba(180,142,92,.18)'; ctx.lineWidth = 2; ctx.strokeRect(28 + i * 108, 28 + j * 88, 108, 88); }
    ctx.fillStyle = '#1e5f6c'; ctx.beginPath(); ctx.arc(190, 154, 84, 0, TAU); ctx.fill(); ctx.strokeStyle = '#f28b3c'; ctx.lineWidth = 18; ctx.stroke(); ctx.strokeStyle = '#b45c27'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(190, 154, 95, 0, TAU); ctx.stroke();
    drawRain(ctx, t, 10, .2);
    // counter top
    rr(ctx, 0, 402, W, 140, 0); ctx.fillStyle = '#1d6670'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, 402, W, 9);
    rr(ctx, 0, 410, W, 15, 0); ctx.fillStyle = '#134b59'; ctx.fill();
    // cup placement
    const cupX = 430, cupY = 330, cupW = 158, cupH = 146;
    ctx.save(); ctx.fillStyle = 'rgba(50,30,15,.28)'; ctx.beginPath(); ctx.ellipse(cupX + 8, 492, 104, 19, 0, 0, TAU); ctx.fill();
    rr(ctx, cupX - 115, 315, 36, 68, 14); ctx.strokeStyle = '#fff8e8'; ctx.lineWidth = 13; ctx.stroke();
    rr(ctx, cupX - cupW / 2, cupY, cupW, cupH, 22); ctx.fillStyle = '#fff8e8'; ctx.fill(); ctx.strokeStyle = '#d8b787'; ctx.lineWidth = 5; ctx.stroke();
    const fillH = (cupH - 34) * p;
    ctx.save(); rr(ctx, cupX - cupW / 2 + 8, cupY + 8, cupW - 16, cupH - 16, 16); ctx.clip();
    if (p > 0.02) {
      const fg = ctx.createLinearGradient(0, cupY + cupH - fillH, 0, cupY + cupH); fg.addColorStop(0, '#ffd166'); fg.addColorStop(1, '#d97a32');
      ctx.fillStyle = fg; ctx.fillRect(cupX - cupW / 2, cupY + cupH - fillH, cupW, fillH);
      if (p > 0.35) { ctx.fillStyle = '#ffe8a8'; ctx.beginPath(); ctx.ellipse(cupX - 12, cupY + cupH - fillH + 8, 42, 8, .08, 0, TAU); ctx.fill(); }
      if (p >= 1) { ctx.fillStyle = '#8fc96b'; ctx.beginPath(); ctx.arc(cupX - 40, cupY + cupH - 58, 12, 0, TAU); ctx.fill(); ctx.fillStyle = '#f7d55b'; ctx.beginPath(); ctx.arc(cupX + 28, cupY + cupH - 56, 16, 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(cupX, cupY + cupH - fillH, 52, 7, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
    rr(ctx, cupX - 56, cupY + 48, 112, 54, 12); ctx.fillStyle = '#f28b3c'; ctx.fill();
    text(ctx, p >= 1 ? '泡面好了！' : '热汤面', cupX, cupY + 76, { size: 23, weight: 900, color: '#fff8e8' });
    text(ctx, '跑船90号 · 宵夜', cupX, cupY + 132, { size: 13, color: '#8a6a51' });
    ctx.restore();
    // kettle (tilts toward cup while pouring)
    const hold = s.holding ? 1 : 0;
    const tilt = hold * -0.34;
    ctx.save(); ctx.translate(690, 312); ctx.rotate(tilt);
    ctx.fillStyle = 'rgba(40,25,12,.2)'; ctx.beginPath(); ctx.ellipse(6, 108, 92, 17, 0, 0, TAU); ctx.fill();
    // spout pointing left
    ctx.fillStyle = '#1f606c'; ctx.beginPath(); ctx.moveTo(-64, -42); ctx.lineTo(-136, -70); ctx.lineTo(-128, -42); ctx.lineTo(-66, -12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#123b4a'; ctx.lineWidth = 5; ctx.stroke();
    // body
    rr(ctx, -80, -66, 152, 148, 38); ctx.fillStyle = '#2c8f8a'; ctx.fill(); ctx.strokeStyle = '#12424e'; ctx.lineWidth = 6; ctx.stroke();
    const kg = ctx.createLinearGradient(-70, -60, 60, 80); kg.addColorStop(0, 'rgba(255,255,255,.3)'); kg.addColorStop(.4, 'rgba(255,255,255,0)'); ctx.fillStyle = kg; rr(ctx, -74, -60, 140, 136, 32); ctx.fill();
    ctx.fillStyle = '#f28b3c'; ctx.beginPath(); ctx.arc(0, 6, 25, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8e451f'; ctx.lineWidth = 4; ctx.stroke();
    // lid
    rr(ctx, -56, -80, 108, 24, 12); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.strokeStyle = '#9a6a25'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#173b4b'; ctx.beginPath(); ctx.arc(0, -80, 13, 0, TAU); ctx.fill();
    // handle (grab zone)
    ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(64, -26); ctx.lineTo(108, -30); ctx.lineTo(116, 24); ctx.lineTo(72, 46); ctx.stroke();
    ctx.strokeStyle = '#f28b3c'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(66, -27); ctx.lineTo(108, -30); ctx.lineTo(116, 24); ctx.lineTo(73, 45); ctx.stroke();
    ctx.restore();
    // pouring stream
    if (s.holding) {
      const sx = 564, sy = 255;
      const streamG = ctx.createLinearGradient(sx, sy, sx, sy + 98);
      streamG.addColorStop(0, 'rgba(190,242,255,.92)'); streamG.addColorStop(1, 'rgba(101,203,231,.76)');
      ctx.strokeStyle = streamG; ctx.lineWidth = 11 + Math.sin(t * 26) * 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx - 46, sy + 28, cupX + 10, cupY + 28); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - 4, sy + 4); ctx.quadraticCurveTo(sx - 48, sy + 32, cupX + 4, cupY + 32); ctx.stroke();
    }
    // steam
    if (p > 0.25) {
      for (let i = 0; i < 4; i++) {
        const age = ((t * .6 + i * .25) % 1); const sx = cupX - 36 + i * 24 + Math.sin(t * 2 + i) * 10; const sy = cupY - 12 - age * 105;
        ctx.strokeStyle = `rgba(255,255,255,${(1 - age) * .42})`; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 16 * Math.sin(age * 6 + i), sy - 20, sx + 6, sy - 38); ctx.stroke();
      }
    }
    for (const pt of s.particles) { ctx.fillStyle = pt.color; ctx.globalAlpha = Math.max(0, 1 - (pt.age / pt.life)); ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 - pt.age / pt.life * .5), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  _drawWash(ctx, s) {
    const p = s.progress, t = this.clock;
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#123b4b'); g.addColorStop(.7, '#0b2b39'); g.addColorStop(1, '#061e2a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // tiles + corridor light
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { rr(ctx, 34 + i * 118, 26 + j * 100, 110, 92, 8); ctx.fillStyle = 'rgba(142,217,196,.055)'; ctx.fill(); ctx.strokeStyle = 'rgba(205,238,226,.1)'; ctx.lineWidth = 2; ctx.stroke(); }
    glow(ctx, 480, 76, 160, 'rgba(255,220,160,.2)');
    rr(ctx, 376, 22, 208, 22, 11); ctx.fillStyle = '#ffe8b0'; ctx.fill();
    // mirror with sleepy face that wakes up
    ctx.save(); ctx.beginPath(); ctx.arc(288, 200, 116, 0, TAU); ctx.fillStyle = '#0b2533'; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#8ed9c4'; ctx.globalAlpha = .16; ctx.beginPath(); ctx.arc(252, 154, 116, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    const open = p > .55 ? 1 : .28 + p * .6;
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#fff8e8'; ctx.beginPath(); ctx.ellipse(288 + side * 38, 196, 24, 18 * open + 3, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#173b4b'; ctx.beginPath(); ctx.arc(288 + side * 38, 198, 9 * open + 2, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(288 + side * 20, 162 + (1 - open) * 6); ctx.lineTo(288 + side * 56, 158); ctx.stroke();
    }
    ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(288, 244, 22, p > .6 ? 0.15 : Math.PI + .35, p > .6 ? Math.PI - .15 : TAU - .35); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#f28b3c'; ctx.lineWidth = 18; ctx.beginPath(); ctx.arc(288, 200, 126, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#9e4c23'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(288, 200, 137, 0, TAU); ctx.stroke();
    // basin
    rr(ctx, 152, 390, 640, 132, 28); ctx.fillStyle = '#e8d7b3'; ctx.fill(); ctx.strokeStyle = '#ad946b'; ctx.lineWidth = 6; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.ellipse(472, 410, 248, 58, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = '#0d2e3d'; ctx.fillRect(200, 350, 560, 170);
    const wg = ctx.createLinearGradient(0, 365, 0, 465); wg.addColorStop(0, '#49b6be'); wg.addColorStop(1, '#15586b');
    ctx.fillStyle = wg; ctx.fillRect(200, 394 + (1 - p) * 12, 560, 80);
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = 'rgba(220,251,255,.26)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(472, 420, 50 + ((t * 70 + i * 44) % 220), 12 + ((t * 30 + i * 12) % 34), 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#fff8e8'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(472, 410, 248, 58, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#3c7f87'; ctx.beginPath(); ctx.arc(472, 452, 14, 0, TAU); ctx.fill(); ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 4; ctx.stroke();
    // faucet
    ctx.strokeStyle = '#a9c9c5'; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(472, 366); ctx.lineTo(472, 210); ctx.quadraticCurveTo(472, 148, 532, 148); ctx.quadraticCurveTo(562, 148, 562, 196); ctx.stroke();
    ctx.strokeStyle = '#e7f2eb'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(472, 358); ctx.lineTo(472, 212); ctx.quadraticCurveTo(472, 156, 532, 156); ctx.stroke();
    // valve on the right
    const vx = 706, vy = 302;
    ctx.strokeStyle = '#0b2533'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(620, vy); ctx.lineTo(vx, vy); ctx.stroke();
    ctx.save(); ctx.translate(vx, vy); ctx.rotate(s.holding ? t * 2.2 : 0);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.strokeStyle = '#8b321d'; ctx.lineWidth = 17; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); ctx.stroke(); ctx.strokeStyle = '#e66d43'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56); ctx.stroke(); }
    ctx.fillStyle = '#8b321d'; ctx.beginPath(); ctx.arc(0, 0, 25, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
    ctx.restore();
    // water stream
    if (s.holding) {
      const jitter = Math.sin(t * 30) * 2;
      const w = ctx.createLinearGradient(0, 200, 0, 430); w.addColorStop(0, 'rgba(205,248,255,.95)'); w.addColorStop(1, 'rgba(92,202,229,.6)');
      ctx.strokeStyle = w; ctx.lineWidth = 15; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(562 + jitter, 204); ctx.quadraticCurveTo(562 + jitter * 2, 320, 472, 414); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.78)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(563 + jitter, 208); ctx.quadraticCurveTo(568, 312, 476, 396); ctx.stroke();
    }
    // face towel / checked badge on wall
    rr(ctx, 810, 130, 100, 124, 16); ctx.fillStyle = '#f5c36b'; ctx.fill(); ctx.strokeStyle = '#a66a2e'; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, '安全', 860, 174, { size: 24, color: '#6a3c1e' }); text(ctx, '第一', 860, 208, { size: 24, color: '#6a3c1e' });
    // splash particles
    for (const pt of s.particles) { ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  _drawHorn(ctx, s) {
    const p = s.progress, t = this.clock;
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f5c78c'); g.addColorStop(.46, '#6fb8b2'); g.addColorStop(.47, '#1a5664'); g.addColorStop(1, '#0b2f3e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // sunrise glow & distant harbor silhouettes
    glow(ctx, 180, 155, 190, 'rgba(255,215,142,.55)'); ctx.fillStyle = '#ffd28a'; ctx.beginPath(); ctx.arc(174, 170, 66, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(13,52,65,.55)';
    for (const [x, w, h] of [[28, 90, 64], [130, 52, 96], [190, 110, 48], [760, 76, 82], [848, 90, 54]]) { ctx.fillRect(x, 253 - h, w, h); }
    // sea
    ctx.fillStyle = '#174d5d'; ctx.fillRect(0, 252, W, 90);
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = 'rgba(180,235,225,.18)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, 272 + i * 15); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 272 + i * 15 + Math.sin(x * .02 + t * 1.5 + i) * 4); ctx.stroke(); }
    // deck rail foreground
    ctx.fillStyle = '#0b2f3e'; ctx.fillRect(0, 360, W, 180);
    ctx.fillStyle = '#175364'; ctx.fillRect(0, 360, W, 16);
    for (let i = 0; i < 12; i++) { ctx.fillStyle = 'rgba(142,217,196,.06)'; ctx.fillRect(i * 100, 376, 60, 164); }
    // brass horn mounted on post, bell to the left
    ctx.save();
    // post
    rr(ctx, 392, 170, 30, 260, 10); ctx.fillStyle = '#134653'; ctx.fill(); ctx.strokeStyle = '#072431'; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#f28b3c'; ctx.beginPath(); ctx.arc(407, 392, 24, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8e451f'; ctx.lineWidth = 5; ctx.stroke();
    // horn body: large bell left, narrowing pipe to right
    ctx.save(); ctx.translate(406, 224); ctx.rotate(-.12);
    ctx.fillStyle = '#7a4a20'; ctx.beginPath(); ctx.moveTo(-204, -98); ctx.quadraticCurveTo(-166, 0, -204, 98); ctx.lineTo(-104, 58); ctx.quadraticCurveTo(-74, 0, -104, -58); ctx.closePath(); ctx.fill();
    const hg = ctx.createLinearGradient(-200, -80, 80, 60); hg.addColorStop(0, '#ffe08a'); hg.addColorStop(.35, '#e09a3f'); hg.addColorStop(.68, '#b96b2a'); hg.addColorStop(1, '#f4bf62');
    ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(-192, -88); ctx.quadraticCurveTo(-154, 0, -192, 88); ctx.lineTo(-96, 52); ctx.quadraticCurveTo(-66, 0, -96, -52); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6c3e1c'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-190, 0, 24, 89, 0, 0, TAU); ctx.fillStyle = '#4b2a15'; ctx.fill(); ctx.strokeStyle = '#6c3e1c'; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-190, 0, 15, 70, 0, 0, TAU); ctx.fillStyle = '#1d1713'; ctx.fill();
    // pipe to right + small brass holder
    rr(ctx, -100, -25, 158, 50, 22); ctx.fillStyle = hg; ctx.fill(); ctx.strokeStyle = '#6c3e1c'; ctx.lineWidth = 6; ctx.stroke();
    rr(ctx, 38, -32, 26, 64, 8); ctx.fillStyle = '#7a4a20'; ctx.fill(); ctx.strokeStyle = '#4c2a15'; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    ctx.restore();
    // pull ring handle on right
    const h = s.hit, pull = s.holding ? 1 : 0;
    const rx = h.x, ry = h.y + pull * 24 + (s.holding ? Math.sin(t * 46) * 1.4 : 0);
    ctx.strokeStyle = '#c95736'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(548, 280); ctx.quadraticCurveTo(620, 290, rx, ry - 48); ctx.stroke();
    ctx.strokeStyle = '#8b321d'; ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(rx, ry, 44, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#f28b3c'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(rx, ry, 44, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,241,210,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(rx, ry, 44, -2.4, -1.1); ctx.stroke();
    // steam puffs & sound rings while holding
    if (s.holding) {
      for (let i = 0; i < 4; i++) { const a = (t * .8 + i * .25) % 1; const sx = 262 - a * 190, sy = 205 - a * 52; ctx.fillStyle = `rgba(255,244,225,${(1 - a) * .42})`; ctx.beginPath(); ctx.arc(sx, sy, 22 + a * 48, 0, TAU); ctx.fill(); }
      for (let i = 0; i < 4; i++) { const a = (t * 1.1 + i * .25) % 1; ctx.strokeStyle = `rgba(255,224,138,${(1 - a) * .62})`; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(236, 400, 50 + a * 180, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); }
    }
    for (const pt of s.particles) { ctx.fillStyle = pt.color; ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life); ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------- rust & paint
  _drawMaintenance(ctx, s) {
    const P = s.panel;
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a4c59'); g.addColorStop(.58, '#216674'); g.addColorStop(.59, '#0f3947'); g.addColorStop(1, '#082633');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // corridor wall stripes and floor
    rr(ctx, 0, 0, W, 58, 0); ctx.fillStyle = 'rgba(9,35,47,.45)'; ctx.fill();
    for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(142,217,196,.05)'; ctx.fillRect(60 + i * 136, 70, 64, 52); }
    rr(ctx, 0, 462, W, 78, 0); ctx.fillStyle = '#0a2f3d'; ctx.fill();
    ctx.fillStyle = '#8ed9c4'; ctx.globalAlpha = .12; ctx.fillRect(0, 462, W, 5); ctx.globalAlpha = 1;
    // hazard corner strips
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.translate(42 + i * 16, 470); ctx.rotate(-.5); ctx.fillStyle = 'rgba(242,139,60,.45)'; ctx.fillRect(0, 0, 7, 22); ctx.restore(); }
    text(ctx, 'DECK RAIL BASE · 甲板栏杆底板', P.x + P.w / 2, 84, { size: 25, weight: 900, color: '#ffe6b0', family: '"Trebuchet MS","Microsoft YaHei",sans-serif' });
    text(ctx, '保养工序：钢丝刷除锈 → 涂刷新漆', P.x + P.w / 2, 120, { size: 18, color: 'rgba(255,241,210,.7)' });
    // panel shadow + clean steel base (what appears after rust is scrubbed away)
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
    rr(ctx, P.x, P.y, P.w, P.h, P.r); ctx.fillStyle = '#90aab0'; ctx.fill();
    ctx.restore();
    const sg = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
    sg.addColorStop(0, '#b8cdd1'); sg.addColorStop(.42, '#91adb5'); sg.addColorStop(1, '#6f909d');
    rr(ctx, P.x + 5, P.y + 5, P.w - 10, P.h - 10, P.r - 4); ctx.fillStyle = sg; ctx.fill();
    ctx.save(); rr(ctx, P.x + 5, P.y + 5, P.w - 10, P.h - 10, P.r - 4); ctx.clip();
    for (const sp of s.steelSpecks) { ctx.fillStyle = `rgba(232,249,246,${sp.a})`; ctx.fillRect(sp.x, sp.y + Math.sin(sp.x * .03) * 6, sp.w, 2.2); }
    ctx.restore();
    // rivets
    for (const [rx0, ry0] of [[P.x + 24, P.y + 24], [P.x + P.w - 24, P.y + 24], [P.x + 24, P.y + P.h - 24], [P.x + P.w - 24, P.y + P.h - 24], [P.x + P.w / 2, P.y + 22], [P.x + P.w / 2, P.y + P.h - 22]]) {
      ctx.fillStyle = '#173b4b'; ctx.beginPath(); ctx.arc(rx0, ry0, 11, 0, TAU); ctx.fill(); ctx.fillStyle = '#b7d7d2'; ctx.beginPath(); ctx.arc(rx0 - 2, ry0 - 2, 6, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(7,29,39,.55)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.strokeStyle = '#173b4b'; ctx.lineWidth = 8; rr(ctx, P.x, P.y, P.w, P.h, P.r); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,241,210,.28)'; ctx.lineWidth = 2; rr(ctx, P.x + 7, P.y + 7, P.w - 14, P.h - 14, P.r - 4); ctx.stroke();
    // dirt layer on top of the steel (rust first; until it is gone the paint is not the task)
    if (s.stage === 'rust') {
      ctx.save(); rr(ctx, P.x + 5, P.y + 5, P.w - 10, P.h - 10, P.r - 4); ctx.clip();
      ctx.drawImage(s.rustLayer, 0, 0);
      ctx.restore();
      // rust dust particles
      for (const pt of s.particles) { ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life); ctx.fillStyle = pt.color; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      // wire brush
      this._drawWireBrush(ctx, this.pointer.x, this.pointer.y, s.scrubbing || this.pointer.down, s);
      // remaining rust hint once nearly clean
      const cov = s.rustCleared / s.rustTotal;
      if (cov > 0.80 && cov < 0.94 && !this.completed) {
        for (const p of s.rustPoints) if (p.alive) { ctx.strokeStyle = 'rgba(255,224,138,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 10 + Math.sin(this.clock * 6) * 2, 0, TAU); ctx.stroke(); }
      }
    } else {
      // fresh enamel layer
      ctx.save(); rr(ctx, P.x + 5, P.y + 5, P.w - 10, P.h - 10, P.r - 4); ctx.clip();
      ctx.drawImage(s.paintLayer, 0, 0);
      if (s.stage === 'done') {
        // glossy sweep over the fresh paint
        ctx.globalAlpha = 0.16; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(P.x - 30, P.y + P.h); ctx.lineTo(P.x + 250, P.y); ctx.lineTo(P.x + 360, P.y); ctx.lineTo(P.x + 80, P.y + P.h); ctx.fill();
        ctx.globalAlpha = 0.09; ctx.beginPath(); ctx.moveTo(P.x + 140, P.y + P.h); ctx.lineTo(P.x + 390, P.y); ctx.lineTo(P.x + 440, P.y); ctx.lineTo(P.x + 190, P.y + P.h); ctx.fill(); ctx.globalAlpha = 1;
        // wet sparkles
        for (let i = 0; i < 14; i++) { const sx = P.x + 42 + (i * 137) % (P.w - 80), sy = P.y + 34 + (i * 61) % (P.h - 70); const a = 0.4 + 0.6 * Math.abs(Math.sin(this.clock * 2.4 + i)); ctx.fillStyle = `rgba(230,255,246,${a * .75})`; ctx.beginPath(); ctx.arc(sx, sy, 2.5 + (i % 3), 0, TAU); ctx.fill(); }
      }
      ctx.restore();
      this._drawPaintBrush(ctx, this.pointer.x, this.pointer.y, s.painting || this.pointer.down, s);
      const cov = s.paintCleared / s.paintTotal;
      if (cov > 0.80 && s.stage === 'paint' && !this.completed) {
        for (const p of s.paintPoints) if (p.alive && ((Math.round(p.x + p.y) % 3) === 0)) { ctx.strokeStyle = 'rgba(255,224,138,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 8 + Math.sin(this.clock * 6) * 2, 0, TAU); ctx.stroke(); }
      }
    }
    // stage switch flash banner
    if (s.stageFlash > 0 && s.stageFlashText) {
      const a = Math.min(1, s.stageFlash * 2);
      ctx.save(); ctx.globalAlpha = a; rr(ctx, W / 2 - 195, 130, 390, 46, 23); ctx.fillStyle = 'rgba(7,29,39,.9)'; ctx.fill(); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, s.stageFlashText, W / 2, 154, { size: 22, weight: 900, color: '#ffe3a9' }); ctx.restore();
    }
    // stage label bottom-left
    const chip = s.stage === 'rust' ? '① 钢丝刷 · 除锈' : s.stage === 'paint' ? '② 漆刷 · 刷新漆' : '✓ 保养完成';
    rr(ctx, 30, 488, 252, 34, 17); ctx.fillStyle = 'rgba(7,29,39,.82)'; ctx.fill();
    text(ctx, chip, 156, 506, { size: 17, weight: 900, color: s.stage === 'done' ? '#8ed9c4' : '#ffe3a9' });
    pointerHalo(ctx, this.pointer, this.pointer.down, '#ffe08a');
  }

  _drawWireBrush(ctx, x, y, active, s) {
    if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.18 + (s.lastDirX || 0) * 0.0005);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(4, 22, 58, 20, 0, 0, TAU); ctx.fill();
    // wooden handle
    rr(ctx, 18, -42, 126, 46, 20); ctx.fillStyle = '#b96b35'; ctx.fill(); ctx.strokeStyle = '#5c3119'; ctx.lineWidth = 5; ctx.stroke();
    rr(ctx, 34, -33, 84, 8, 4); ctx.fillStyle = 'rgba(255,225,177,.3)'; ctx.fill();
    // ferrule
    rr(ctx, -14, -54, 46, 68, 9); ctx.fillStyle = '#1e5965'; ctx.fill(); ctx.strokeStyle = '#0b2a36'; ctx.lineWidth = 5; ctx.stroke();
    // steel bristles wired together
    for (let i = 0; i < 13; i++) { ctx.strokeStyle = i % 2 ? '#cbd4ce' : '#9caeaa'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-12, -48 + i * 5.2); ctx.lineTo(-64 - (i % 3) * 3, -34 + i * 5.5); ctx.stroke(); }
    if (active && s.scrubbing) { ctx.strokeStyle = 'rgba(255,224,138,.6)'; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-80, -20 + i * 17); ctx.lineTo(-108, -20 + i * 17); ctx.stroke(); } }
    ctx.restore();
  }

  _drawPaintBrush(ctx, x, y, active, s) {
    if (x < -100 || x > W + 100 || y < -100 || y > H + 100) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.32);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(8, 12, 58, 20, 0, 0, TAU); ctx.fill();
    // bristles loaded with wet teal paint
    rr(ctx, -74, -30, 62, 60, 14); ctx.fillStyle = '#2aa39d'; ctx.fill(); ctx.strokeStyle = '#155c67'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#52c8b9'; ctx.globalAlpha = .8; for (let i = 0; i < 5; i++) { rr(ctx, -70 + i * 10, -26, 4.5, 52, 2); ctx.fill(); } ctx.globalAlpha = 1;
    // ferrule
    rr(ctx, -16, -25, 40, 50, 8); ctx.fillStyle = '#c9d4cf'; ctx.fill(); ctx.strokeStyle = '#536e75'; ctx.lineWidth = 4; ctx.stroke();
    rr(ctx, -6, -20, 6, 40, 3); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
    // lacquered orange handle
    rr(ctx, 18, -17, 122, 34, 16); ctx.fillStyle = '#f28b3c'; ctx.fill(); ctx.strokeStyle = '#8c481f'; ctx.lineWidth = 5; ctx.stroke();
    rr(ctx, 34, -10, 82, 7, 3.5); ctx.fillStyle = 'rgba(255,245,215,.36)'; ctx.fill();
    if (active && s.painting) { ctx.strokeStyle = 'rgba(180,255,240,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-92, 6); ctx.lineTo(-122, 6); ctx.moveTo(-90, -4); ctx.lineTo(-114, -4); ctx.stroke(); }
    ctx.restore();
  }
}

export const ACTION_DIMENSIONS = Object.freeze({ width: W, height: H });
