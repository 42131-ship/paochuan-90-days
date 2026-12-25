import * as THREE from '../vendor/three.module.min.js';
import { loadAssetLibrary } from './assets.js';
import { createMaterials } from './materials.js';
import { Stage } from './stage.js';
import { GameSession, TASKS, VOYAGE_META, ROLES, CREW_SCHEDULE, PRACTICE_TASKS } from './game.js';
import {
  LOADOUT_BUDGET, LOADOUT_ITEMS, VOYAGE_SEEDS, seedForVoyage, ACHIEVEMENTS,
  normalizeLoadout, loadoutItem, getSeaState,
} from './events.js';
import { RIG, LIMITS } from './rigMath.js';
import { ActionStation } from './actions.js';
import { Work3DStation } from './work3d.js';
import { GameAudio } from './audioscape.js';
import { CREW_ROLE_IDS, ROSTER_CAST_IDS, crewIdentity } from './crew.js';
import { DEPARTMENTS, ROSTER, rosterByDept, rankById, crewNameForRank, cardsForRank, rosterStats } from './roster.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const TAU = Math.PI * 2;
const ROLE_ORDER = ['intern', 'chiefEngineer', 'chiefMate', 'bosun', 'ratedSeafarer', 'captain'];

function dutyChainHTML(task, compact = false) {
  const role = (id) => ROLES[id] || null;
  if (task.workType === 'personal') {
    return `<span class="duty-kind personal">个人休息 · 非岗位</span><span class="duty-flow">${task.authority || '不计入岗位派工与考核加分'}</span>`;
  }
  const ex = role(task.executor), os = role(task.onSite), dp = role(task.dispatcher), vf = role(task.verifier);
  const flow = [
    dp ? ['派工', dp.name] : null,
    ex ? ['执行', `${ex.name}·${ex.short}`] : null,
    os ? ['带班/旁站', `${os.name}·${os.short}`] : null,
    vf ? ['验收', vf.name] : null,
  ].filter(Boolean);
  if (compact) return `<span class="duty-kind">岗位职责 · ${task.department || ''}</span><span class="duty-flow">${flow.map((f) => `${f[0]} ${f[1]}`).join(' → ')}</span>`;
  return `<span class="duty-kind">岗位职责 · ${task.department || ''}</span><span class="duty-chips">${flow.map((f) => `<b><i>${f[0]}</i>${f[1]}</b>`).join('')}</span>`;
}

function initRoleBoard() {
  const grid = $('roleBoardGrid'); if (!grid) return;
  grid.innerHTML = ROLE_ORDER.map((id) => {
    const r = ROLES[id]; const sup = r.supervisor ? ROLES[r.supervisor] : null;
    return `<article class="role-card" data-role="${id}" style="--role-color:${r.color}">`
      + `<div class="role-card-top"><span class="role-badge">${r.badge}</span><h3>${r.name}<small>${r.title}</small></h3></div>`
      + `<div class="role-dept">${r.department}${sup ? ` · 上级：${sup.name}（${sup.short}）` : ' · 直接向船东/公司负责'}</div>`
      + `<div class="role-block"><b>职责</b><ul>${r.duties.map((d) => `<li>${d}</li>`).join('')}</ul></div>`
      + `<div class="role-block authority"><b>权限边界</b><p>${r.authority}</p></div></article>`;
  }).join('');
}

function initCrewLabels() {
  const layer = $('crewLabels'); if (!layer) return;
  layer.innerHTML = ''; state._crewTags = new Map();
  for (const roleId of ['intern', ...CREW_ROLE_IDS]) {
    const idn = crewIdentity(roleId); if (!idn) continue;
    const el = document.createElement('div');
    el.className = 'crew-tag hidden'; el.dataset.role = roleId; el.style.setProperty('--role-color', idn.color);
    el.innerHTML = `<b class="crew-name">${roleId === 'intern' ? '你' : idn.name}</b><span class="crew-role">${idn.tag}</span>`;
    layer.appendChild(el); state._crewTags.set(roleId, el);
  }
}

// v1.13: roster 3D lineup name tags live inside the gallery overlay (the #hud
// layer is hidden there). Same projection contract, separate DOM map.
function initGalleryCrewLabels() {
  const layer = $('galleryCrewLabels'); if (!layer) return;
  layer.innerHTML = ''; state._galleryCrewTags = new Map();
  for (const roleId of [...CREW_ROLE_IDS, ...ROSTER_CAST_IDS]) {
    const idn = crewIdentity(roleId); if (!idn) continue;
    const el = document.createElement('div');
    el.className = 'crew-tag hidden'; el.dataset.role = roleId; el.style.setProperty('--role-color', idn.color);
    el.innerHTML = `<b class="crew-name">${idn.name}</b><span class="crew-role">${idn.tag}</span>`;
    layer.appendChild(el); state._galleryCrewTags.set(roleId, el);
  }
}

function updateGalleryCrewLabels() {
  const layer = $('galleryCrewLabels'); if (!layer) return;
  const show = state.mode === 'gallery' && state.galleryTab === 'character' && state.galleryCrew !== 'core';
  layer.classList.toggle('hidden', !show);
  if (!show) return;
  const rect = layer.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return;
  const data = state.stage.getCrewLabelData(); const seen = new Set();
  // Stagger adjacent tags vertically so 10 narrow lineup pills never collide.
  const order = [...data].sort((a, b) => a.nx - b.nx).map((d) => d.roleId);
  for (const d of data) {
    const el = state._galleryCrewTags?.get(d.roleId); if (!el) continue;
    seen.add(d.roleId);
    if (!d.visible) { el.classList.add('hidden'); continue; }
    el.classList.remove('hidden');
    el.style.opacity = (d.fade ?? 1).toFixed(2);
    el.style.left = `${(d.nx * rect.width).toFixed(1)}px`;
    const row = order.indexOf(d.roleId) % 2;
    el.style.top = `${Math.max(20, d.ny * rect.height - row * 17)}px`;
  }
  for (const [roleId, el] of state._galleryCrewTags || []) if (!seen.has(roleId)) el.classList.add('hidden');
}

function initWorkCrewLabels() {
  const layer = $('workCrewLabels'); if (!layer) return;
  layer.innerHTML = ''; state._workCrewTags = new Map();
  for (const roleId of ['bosun', 'ratedSeafarer', 'chiefEngineer', 'chiefMate', 'captain']) {
    const idn = crewIdentity(roleId); if (!idn) continue;
    const el = document.createElement('div');
    el.className = 'crew-tag hidden'; el.dataset.role = roleId; el.style.setProperty('--role-color', idn.color);
    el.innerHTML = `<b class="crew-name">${idn.name}</b><span class="crew-role">${idn.tag}</span>`;
    layer.appendChild(el); state._workCrewTags.set(roleId, el);
  }
}

// v1.0: on-site crew tags inside the 3D lashing workstation (老周带班 / 阿岚搭手).
function updateWorkCrewLabels() {
  const layer = $('workCrewLabels'); if (!layer) return;
  const engine = state.work3d;
  const show = state.mode === 'play' && state.workOpen && state.workEngine === engine && engine?.open && typeof engine.getCrewLabelData === 'function';
  layer.classList.toggle('hidden', !show);
  if (!show) return;
  const data = engine.getCrewLabelData(); const seen = new Set();
  const cr = engine.canvas.getBoundingClientRect(), lr = layer.getBoundingClientRect();
  for (const d of data) {
    const el = state._workCrewTags?.get(d.roleId); if (!el) continue;
    seen.add(d.roleId);
    if (!d.visible) { el.classList.add('hidden'); continue; }
    el.classList.remove('hidden');
    el.style.opacity = (d.fade ?? 1).toFixed(2);
    const roleEl = el.querySelector('.crew-role'); if (roleEl) roleEl.textContent = d.tag;
    el.style.left = `${(cr.left - lr.left + d.nx * cr.width).toFixed(1)}px`;
    el.style.top = `${(cr.top - lr.top + d.ny * cr.height).toFixed(1)}px`;
  }
  for (const [roleId, el] of state._workCrewTags || []) if (!seen.has(roleId)) el.classList.add('hidden');
}

// v0.8: project 3D crew head anchors to screen-space "名字 + 职位" tags.
// Same contract is ready for future multiplayer avatars: remote crew can be
// appended to Stage.getCrewLabelData() with { roleId, name, nx, ny, visible }.
function updateCrewLabels() {
  const layer = $('crewLabels'); if (!layer) return;
  // Screen-space crew tags belong to the live 3D view: hide them behind any
  // full-screen overlay (settlement, menu, duty board, help), otherwise the
  // z-index:7 tag layer floats on top of the settlement card's buttons.
  const overlayOpen = ['menuSheet', 'roleBoard', 'howto', 'modeSelect', 'settlement']
    .some((id) => !$(id).classList.contains('hidden'));
  const hide = state.mode !== 'play' || state.workOpen || overlayOpen || state.cameraMode === 'photo' || !state.stage?.getCrewLabelData;
  layer.classList.toggle('hidden', hide);
  if (hide) return;
  const rect = layer.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return;
  const data = state.stage.getCrewLabelData(); const seen = new Set();
  for (const d of data) {
    const el = state._crewTags?.get(d.roleId); if (!el) continue;
    seen.add(d.roleId);
    if (!d.visible) { el.classList.add('hidden'); continue; }
    el.classList.remove('hidden');
    el.style.opacity = (d.fade ?? 1).toFixed(2);
    el.style.left = `${(d.nx * rect.width).toFixed(1)}px`;
    el.style.top = `${(d.ny * rect.height).toFixed(1)}px`;
  }
  for (const [roleId, el] of state._crewTags || []) if (!seen.has(roleId)) el.classList.add('hidden');
}

// v1.14: third-person controller state. Movement is velocity-based (inertia +
// sprint + analog stick magnitude); look is a clamped camera orbit offset.
function newPlayerState() {
  return {
    x: 0, y: -0.12, yaw: 0, targetYaw: 0, vx: 0, vy: 0, speed: 0,
    bobPhase: 0, stepDist: 0, stepAlt: 1,
    joy: { x: 0, y: 0, mag: 0, id: null, active: false },
    keys: { up: false, down: false, left: false, right: false, sprint: false },
  };
}
function newLookState() {
  return { yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, id: null, active: false, lastX: 0, lastY: 0 };
}

// Loading-screen 航海手记: six short, practical notes (benchmark's 山中手记
// counterpart) shown in rotation while the 326 Sculta OBJ load.
const LOADING_NOTES = [
  ['甲板绑扎', '先看受力路线再收紧；横摇里松动的货箱会越跳越大，绑带必须过导环再上棘轮。'],
  ['值班交接', '交班不是签个字：未了事项、设备状态和下一班的警戒点都要写在记录簿上。'],
  ['机舱巡检', '油水分离器 15 ppm 报警先查旁通与排油阀；排污手轮顺时针到位后才能回写记录。'],
  ['风暴窗口', '风暴来临前先固定活动物、收起甲板散件；驾驶台仪表随船晃，HUD 永远钉在屏幕上。'],
  ['个人状态', '疲劳和晕船会叠加；该喝水、洗脸、吃口热的就别硬扛，软失败比硬撑更真实。'],
  ['虚构航次', '本作是航海职业教育向的虚构模拟；现实中的船舶操作必须持证并遵守安全规程。'],
];

const state = {
  mode: 'loading',
  lib: null,
  materials: null,
  stage: null,
  audio: null,
  session: null,
  cameraMode: 'first',
  galleryTab: 'ship',
  galleryCrew: 'core',
  galleryReturn: 'title',
  galleryRig: { mode: 'walk', x: -1.1, dir: 1, targetYaw: -Math.PI / 2, currentYaw: -Math.PI / 2, pause: 0 },
  player: newPlayerState(),
  look: newLookState(),
  lastBeat: -1,
  lastScene: null,
  actions: null,
  work3d: null,
  workEngine: null,
  workOpen: false,
  actionDone: false,
  alertTaskId: null,
  _coachKey: '',
  outcomeShownAt: 0,
  outcomeUntil: 0,
  settlementShownFor: null,
  lastStats: null,
  lastTime: performance.now() / 1000,
  runCount: 0,
  showFpsProbe: false,
  portraitGateDismissed: false,
  layoutLandscape: true,
  eventKey: '',
  prep: { loadout: [], seed: null },
  bagKey: '',
  profileTab: 'log',
};

const CAMERA_MODES = [
  { id: 'first', label: '第一人称 · 低晃动' },
  { id: 'fixed', label: '固定舱内 · 不晃' },
  { id: 'third', label: '第三人称 · 可走动' },
  { id: 'photo', label: '截图模式 · 隐藏 HUD' },
];
const SCENE_LABELS = { bridge: '驾驶台', corridor: '走廊', cabin: '宿舍', ship: '整船 · 离泊港区' };
const GALLERY_VIEWS = { ship: 'ship', engine: 'engine', bridge: 'bridge-photo', corridor: 'corridor', cabin: 'cabin', character: 'stage' };
// Framing nudges for the ship/port view (fractions of the half-frame, see
// Stage._panView): in play the alert card sits top-right, so the ship and port
// slide left; in the gallery a small lift clears the bottom-left info card.
const SHIP_PAN = { play: [0.26, 0.0], gallery: [0.0, -0.08] };
const activePointers = new Map();

function fatal(message) {
  const el = $('fatal');
  el.textContent = message;
  el.classList.remove('hidden');
  $('loading').classList.add('hidden');
}

function showOnly(ids) {
  for (const id of ['loading', 'titleScreen', 'hud', 'galleryUI']) {
    $(id).classList.toggle('hidden', !ids.includes(id));
  }
}

let toastTimer = 0;
function showToast(html, ms = 2600) {
  const el = $('outcomeToast');
  el.innerHTML = html;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
let loadingNoteTimer = 0;
function startLoadingNotes() {
  const tag = $('loadingNoteTag'), text = $('loadingNoteText');
  if (!tag || !text) return;
  let idx = 0;
  const show = () => {
    const [t, s] = LOADING_NOTES[idx % LOADING_NOTES.length];
    tag.textContent = `航海手记 · ${String((idx % LOADING_NOTES.length) + 1).padStart(2, '0')} / ${String(LOADING_NOTES.length).padStart(2, '0')} · ${t}`;
    text.textContent = s;
    idx += 1;
  };
  show();
  clearInterval(loadingNoteTimer);
  loadingNoteTimer = setInterval(show, 1900);
}

async function boot() {
  try {
    startLoadingNotes();
    state.materials = createMaterials();
    const lib = await loadAssetLibrary((p) => {
      $('loadingBar').style.width = `${Math.round(p * 100)}%`;
      $('loadingText').textContent = `正在装载 Sculta 船坞… ${Math.round(p * 100)}%`;
    });
    state.lib = lib;
    state.audio = new GameAudio();
    const canvas = $('scene');
    state.stage = new Stage(canvas, lib, state.materials);
    state.actions = new ActionStation($('actionCanvas'), { onComplete: handleActionComplete, onSound: handleActionSound });
    try {
      state.work3d = new Work3DStation($('action3dCanvas'), lib, state.materials, { onComplete: handleActionComplete, onSound: handleActionSound });
    } catch (err) {
      console.warn('3D workstation unavailable, using 2D gestures', err);
      state.work3d = null;
    }
    bindUI();
    initRoleBoard();
    initCrewLabels();
    initGalleryCrewLabels();
    initWorkCrewLabels();
    $('btnSound').addEventListener('click', toggleSound);
    updateSoundButton();
    resize();
    new ResizeObserver(resize).observe($('app'));
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 120));
    window.visualViewport?.addEventListener?.('resize', resize);
    document.addEventListener('fullscreenchange', () => setTimeout(resize, 80));
    openTitle();
    clearInterval(loadingNoteTimer);
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    fatal(`载入失败：${err.message}\n请通过本地 HTTP 服务访问（如 python -m http.server 8765），不要直接 file:// 打开。`);
  }
}

function resize() {
  if (!state.stage) return;
  const rect = $('app').getBoundingClientRect();
  state.stage.resize(Math.max(1, Math.round(rect.width)), Math.max(1, Math.round(rect.height)));
  const landscapeNow = rect.width / Math.max(1, rect.height) >= 1.15;
  const changed = state.layoutLandscape !== landscapeNow;
  state.layoutLandscape = landscapeNow;
  if (landscapeNow) state.portraitGateDismissed = false;
  updateOrientationMode();
  if (changed && state.mode !== 'loading') {
    releaseAllInputs();
    reapplyLayoutView();
  }
}

function isPortraitViewport() {
  return window.innerHeight > window.innerWidth;
}

function updateOrientationMode() {
  const gate = $('rotateGate');
  if (!gate) return;
  const show = state.mode !== 'loading' && isPortraitViewport() && !state.portraitGateDismissed;
  gate.classList.toggle('hidden', !show);
}

function reapplyLayoutView() {
  if (!state.stage) return;
  if (state.mode === 'title') state.stage.setView('title');
  else if (state.mode === 'play') applyScene();
  else if (state.mode === 'gallery') {
    const tab = state.galleryTab;
    if (tab === 'character') {
      const g = state.galleryRig;
      state.stage.setView('stage', { rigMode: g.mode });
      state.stage.rig.root.position.set(g.x, 0, state.stage.stageBaseZ);
      state.stage.rig.root.rotation.set(0, 0, g.currentYaw);
    } else {
      const view = GALLERY_VIEWS[tab];
      state.stage.setView(view, tab === 'ship' ? { pan: SHIP_PAN.gallery } : undefined);
    }
  }
}

async function enterLandscapeFullscreen() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch { /* WebView may own fullscreen */ }
  try { await screen.orientation?.lock?.('landscape'); } catch { /* needs fullscreen / supported WebView */ }
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------
function openTitle() {
  saveCheckpoint();
  state.mode = 'title';
  state.session = null;
  state.workOpen = false;
  state.actionDone = false;
  state.alertTaskId = null;
  state.actions?.reset();
  state.work3d?.reset();
  state.workEngine = null;
  state.audio?.stopAllLoops();
  state.audio?.setAmbient(false);
  state.audio?.setDuck(false);
  updateSoundButton();
  $('wsDoneBanner').classList.add('hidden');
  state.settlementShownFor = null;
  closeSheet();
  $('alertRail').classList.add('hidden');
  $('workstation').classList.add('hidden');
  $('settlement').classList.add('hidden');
  $('outcomeToast').classList.add('hidden');
  $('roleBoard').classList.add('hidden');
  $('thirdControls').classList.add('hidden');
  $('hud').classList.remove('photo');
  $('howto').classList.add('hidden');
  $('modeSelect').classList.add('hidden');
  $('prepare')?.classList.add('hidden');
  $('profile')?.classList.add('hidden');
  $('bagSheet')?.classList.add('hidden');
  $('eventCard')?.classList.add('hidden');
  $('warnRow')?.classList.add('hidden');
  state.eventKey = '';
  showOnly(['titleScreen']);
  state.stage.setCrewBeat(null);
  state.stage.setView('title');
  updateOrientationMode();
  refreshRunCount();
}

function startRun(opts = {}) {
  const prep = opts.prepare === false ? { loadout: [], seed: null } : readPrep();
  const dayOffset = opts.dayOffset ?? completedRuns();
  const seed = opts.seed ?? prep.seed ?? seedForVoyage(dayOffset);
  const loadout = opts.loadout ?? prep.loadout;
  state.session = opts.session || new GameSession({
    dayOffset, seed, loadout, practiceTask: opts.practiceTask || null,
  });
  state.mode = 'play';
  state.cameraMode = 'first';
  state.lastBeat = -1;
  state.lastScene = null;
  state.workOpen = false;
  state.actionDone = false;
  state.alertTaskId = null;
  state._coachKey = '';
  state.actions?.reset();
  state.work3d?.reset();
  state.workEngine = null;
  state.settlementShownFor = null;
  state.lastStats = null;
  state.player = newPlayerState();
  state.look = newLookState();
  state.eventKey = '';
  state.bagKey = '';
  releaseAllInputs();
  try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch { /* optional lock */ }
  closeSheet();
  $('alertRail').classList.add('hidden');
  $('workstation').classList.add('hidden');
  $('settlement').classList.add('hidden');
  $('outcomeToast').classList.add('hidden');
  $('roleBoard').classList.add('hidden');
  $('howto').classList.add('hidden');
  $('modeSelect').classList.add('hidden');
  $('prepare')?.classList.add('hidden');
  $('profile')?.classList.add('hidden');
  $('bagSheet')?.classList.add('hidden');
  $('eventCard')?.classList.add('hidden');
  $('warnRow')?.classList.add('hidden');
  // A fresh run must not inherit hidden text from the previous voyage.
  clearTimeout(toastTimer);
  $('outcomeToast').textContent = '';
  $('alertStep').textContent = '';
  $('wsTitle').textContent = '';
  $('wsPercent').textContent = '0%';
  $('wsDoneBanner').textContent = '';
  state.audio?.setDuck(false);
  state.audio?.setAmbient(true);
  state.audio?.sfx('ui');
  showOnly(['hud']);
  applyScene();
  updateHud();
  writeSave();
}

// v1.8 flow closure (GitHub peers: SPLORR saves after every action,
// Ship-Happens save/load, Voyage persistent state): a versioned checkpoint of
// the pure GameSession + a local completed-voyage counter that advances the
// 90-day contract clock. No telemetry, no server.
const RUNS_KEY = 'paochuan90.runs.v1';
const SAVE_KEY = 'paochuan90.save.v1';
const PREP_KEY = 'paochuan90.prep.v1';
const PROFILE_KEY = 'paochuan90.profile.v1';
const TITLE_VERSION = 'P0 v1.15';

function completedRuns() {
  try {
    const n = parseInt(localStorage.getItem(RUNS_KEY) || '0', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch { return 0; }
}

// v1.11 preparation memory: last chosen loadout (budget-clamped) + seed chip.
function readPrep() {
  try {
    const raw = localStorage.getItem(PREP_KEY);
    if (!raw) return { loadout: [], seed: null };
    const p = JSON.parse(raw);
    const seed = typeof p?.seed === 'string' && VOYAGE_SEEDS.some((s) => s.id === p.seed) ? p.seed : null;
    return { loadout: normalizeLoadout(p?.loadout), seed };
  } catch { return { loadout: [], seed: null }; }
}

function writePrep(prep) {
  try { localStorage.setItem(PREP_KEY, JSON.stringify({ loadout: normalizeLoadout(prep.loadout), seed: prep.seed || null })); } catch { /* ignore */ }
}

// v1.11 local sea log: unlocked achievements + best voyage records. Pure local
// storage, never uploaded; forged values are sanitized on read.
function readProfile() {
  const empty = { achievements: {}, records: [], practiceDone: 0 };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return empty;
    const p = JSON.parse(raw);
    const known = new Set(ACHIEVEMENTS.map((a) => a.id));
    const achievements = {};
    if (p && p.achievements && typeof p.achievements === 'object') {
      for (const id of Object.keys(p.achievements)) if (known.has(id) && p.achievements[id]) achievements[id] = true;
    }
    const records = Array.isArray(p?.records) ? p.records.filter((r) => r && typeof r === 'object').slice(0, 12).map((r) => ({
      seed: String(r.seed || 'WX-0412').slice(0, 12),
      seedName: String(r.seedName || '').slice(0, 12),
      ending: String(r.ending || '').slice(0, 16),
      endingTitle: String(r.endingTitle || '').slice(0, 12),
      assessment: clamp(Math.round(Number(r.assessment) || 0), 0, 8),
      goodCount: clamp(Math.round(Number(r.goodCount) || 0), 0, 8),
      meme: clamp(Math.round(Number(r.meme) || 0), 0, 999),
      salary: clamp(Math.round(Number(r.salary) || 0), 0, 99999),
      day: clamp(Math.round(Number(r.day) || 23), 0, 999),
    })) : [];
    return {
      achievements, records,
      practiceDone: clamp(Math.round(Number(p?.practiceDone) || 0), 0, 9999),
    };
  } catch { return empty; }
}

function writeProfile(profile) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* ignore */ }
}

function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    return snap && !snap.finished && GameSession.restore(snap) ? snap : null;
  } catch { return null; }
}

function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* unavailable */ } }

function writeSave() {
  try {
    const s = state.session;
    if (!s || s.finished) { clearSave(); return; }
    localStorage.setItem(SAVE_KEY, JSON.stringify(s.serialize()));
  } catch { /* localStorage may be unavailable */ }
}

function saveCheckpoint() {
  if (state.mode === 'play' && state.session && !state.session.finished) writeSave();
}

function refreshRunCount() {
  const n = completedRuns();
  const chip = document.querySelector('.title-meta span:last-child');
  if (chip) chip.textContent = n > 0
    ? `已跑 ${n} 条船期 · 第 ${VOYAGE_META.day + n} 天 · ${TITLE_VERSION} · 虚构航次`
    : `${TITLE_VERSION} · 虚构航次 · 请勿模仿`;
  updateTitleSaveUI();
  const prepBtn = $('btnPrepare');
  if (prepBtn) {
    const prep = readPrep();
    prepBtn.textContent = prep.loadout.length ? `🎒 上船准备 · ${prep.loadout.length} 件` : '🎒 上船准备';
  }
  const metaBtn = $('btnMeta');
  if (metaBtn) {
    const p = readProfile();
    const unlocked = ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length;
    metaBtn.textContent = unlocked ? `🏅 航海档案 · ${unlocked}` : '🏅 航海档案';
  }
}

function updateTitleSaveUI() {
  const save = readSave();
  const start = $('btnStart'), again = $('btnNewRun');
  if (!start || !again) return;
  again.classList.toggle('hidden', !save);
  start.innerHTML = save
    ? `<span>⚓</span> 继续值班 · 第 ${String((save.beatIndex || 0) + 1).padStart(2, '0')} / 08 班`
    : '<span>⚓</span> 开始值班';
  start.title = save ? '从上次离开的班次与状态继续（动作需重新亲手完成）' : '';
  const career = $('btnModeCareer');
  if (career) career.textContent = save ? '继续值班' : '进入垂直切片';
}

// v1.11: a finished voyage advances the 90-day clock and updates the local sea
// log; a practice drill only unlocks practice achievements and never counts as
// a completed voyage. `lenient` keeps legacy call sites working.
function recordRun(summary = null) {
  try {
    if (!summary || !summary.practice) localStorage.setItem(RUNS_KEY, String(completedRuns() + 1));
  } catch { /* ignore */ }
  if (summary) {
    const p = readProfile();
    for (const id of summary.achievements || []) p.achievements[id] = true;
    if (summary.practice) {
      if (summary.passed) p.practiceDone += 1;
    } else {
      p.records.unshift({
        seed: summary.seed, seedName: summary.seedName || '', ending: summary.ending || '',
        endingTitle: summary.endingTitle || '', assessment: summary.assessment,
        goodCount: summary.goodCount, meme: summary.meme, salary: summary.salary, day: summary.day,
      });
      p.records = p.records.slice(0, 12);
    }
    writeProfile(p);
  }
  clearSave();
}

function resumeRun() {
  const snap = readSave();
  const restored = snap ? GameSession.restore(snap) : null;
  if (!restored) { clearSave(); startRun(); return; }
  startRun({ session: restored, resumed: true });
}

// ---------------------------------------------------------------------------
// Scene and HUD sync
// ---------------------------------------------------------------------------
function applyScene() {
  const session = state.session;
  if (state.mode !== 'play' || !session) return;
  const scene = session.scene;
  const isBridge = scene === 'bridge';
  const isThird = isBridge && state.cameraMode === 'third';
  let view;
  if (isBridge) {
    view = { first: 'bridge', fixed: 'bridge-fixed', third: 'bridge-third', photo: 'bridge-photo' }[state.cameraMode] || 'bridge';
  } else {
    view = scene;
  }
  if (isThird) {
    state.stage.setView('bridge-third', { charY: state.player.y, rigMode: 'idle' });
    state.stage.setCharacterY(state.player.y, state.player.yaw, state.player.x);
    state.stage.setLookOffset(state.look.tYaw, state.look.tPitch);
    $('lookPad')?.classList.remove('hidden');
  } else {
    state.stage.setView(view, view === 'ship' ? { pan: SHIP_PAN.play } : undefined);
    $('lookPad')?.classList.add('hidden');
    state.look = newLookState();
  }
  $('hudScene').textContent = SCENE_LABELS[scene] || '驾驶台';
  $('thirdControls').classList.toggle('hidden', !isThird);
  $('hud').classList.toggle('photo', state.cameraMode === 'photo' && isBridge);
  state.lastScene = scene;
  $('controlHint').textContent = isThird
    ? '左摇杆移动 · 右手拖动环顾 · 按住加速 / Shift 快走'
    : scene === 'ship'
      ? '船外镜头 · 3D 离泊港区：岸桥、堆场、灯塔与拖轮'
      : scene === 'cabin'
        ? '宿舍 · 豆芽盆、泡面与家人照片都在这里'
        : scene === 'corridor'
          ? '走廊 · 对讲机三档距离将由舱室拓扑决定'
          : '留意右上角警报 · 亲手处理现场';
}

function updateHud() {
  const session = state.session;
  if (!session) return;
  const s = session.stats;
  $('hudTime').textContent = session.timeLabel;
  const contractDay = VOYAGE_META.day + session.dayOffset;
  $('hudContract').textContent = `航次 ${contractDay}/${VOYAGE_META.totalDays} 天 · 合同倒计时 ${VOYAGE_META.daysRemaining - session.dayOffset} 天`;
  $('broadcastText').textContent = session.broadcast;
  $('beatProgress').style.width = `${Math.round(session.progress * 100)}%`;
  const map = [['fatigue', 'statFatigue', 'barFatigue'], ['seasick', 'statSeasick', 'barSeasick'], ['sanity', 'statSanity', 'barSanity']];
  for (const [key, statId, barId] of map) {
    const v = Math.round(s[key]);
    $(statId).textContent = String(v);
    $(barId).style.width = `${v}%`;
  }
  if (state.lastStats) {
    if (s.fatigue > state.lastStats.fatigue || s.seasick > state.lastStats.seasick || s.sanity < state.lastStats.sanity) {
      document.querySelectorAll('.status-pill').forEach((el) => {
        el.classList.remove('danger'); void el.offsetWidth; el.classList.add('danger');
      });
    }
  }
  state.lastStats = { ...s };
  if (session.finished) {
    if (state.settlementShownFor !== session) showSettlement();
  } else {
    $('settlement').classList.add('hidden');
  }
  syncAlert();
  syncEventCard(session);
  renderWarnings(session);
  updateBagButton(session);
  updateSkipButton(session);
}

// v1.11 event ticker: deterministic flavour card + one-tap "回个 1" reaction.
// Never an option list and never a way around the hands-on workstation.
function syncEventCard(session) {
  const card = $('eventCard'); if (!card) return;
  const ev = session.event;
  const hide = state.mode !== 'play' || !ev || session.finished || state.workOpen || state.cameraMode === 'photo';
  card.classList.toggle('hidden', hide);
  if (hide) return;
  const key = `${session.beatIndex}|${ev.seq}|${ev.id}|${ev.reacted ? 1 : 0}`;
  if (state.eventKey !== key) {
    const prevSeq = Number(String(state.eventKey).split('|')[1]) || 0;
    state.eventKey = key;
    const who = ev.who ? rankById(ev.who) : null;
    $('eventTag').textContent = who && who.short && who.short !== ev.tag ? `${ev.tag} · ${who.short}` : ev.tag;
    $('eventSeq').textContent = `#${ev.seq}`;
    $('eventTitle').textContent = ev.title;
    $('eventText').textContent = ev.text;
    if (ev.seq !== prevSeq) {
      card.classList.remove('ev-pop'); void card.offsetWidth; card.classList.add('ev-pop');
    }
  }
  const total = ev.meme + (ev.reacted ? ev.replyMeme : 0);
  $('eventMeme').textContent = `节目效果 +${total}`;
  const btn = $('btnEventReact');
  btn.disabled = !!ev.reacted;
  btn.textContent = ev.reacted ? '已回 1 ✓' : `${ev.reply} · 梗 +${ev.replyMeme}`;
}

function reactEvent() {
  const session = state.session;
  if (!session || state.mode !== 'play' || state.workOpen) return null;
  const res = session.reactEvent();
  if (!res) return null;
  state.eventKey = '';
  state.audio?.sfx('ui');
  showToast(`<b>已回：${session.event?.reply || '1'}</b> · 节目效果 +${res.memeGain}（共 ${res.meme}）`, 2400);
  updateHud();
  saveCheckpoint();
  return res;
}

function renderWarnings(session) {
  const row = $('warnRow'); if (!row) return;
  const list = state.mode === 'play' && !session.finished ? session.warnings : [];
  const key = list.map((w) => `${w.code}${w.level}`).join(',');
  row.classList.toggle('hidden', !list.length || state.workOpen || state.cameraMode === 'photo');
  if (!list.length) { state._warnKey = ''; return; }
  if (state._warnKey === key) return;
  state._warnKey = key;
  row.innerHTML = list.map((w) => `<span class="warn-chip${w.level >= 2 ? ' lv2' : ''}">${w.label}</span>`).join('');
}

function updateBagButton(session) {
  const btn = $('btnBag'); if (!btn) return;
  const total = Object.values(session.bag || {}).reduce((a, n) => a + (Number(n) || 0), 0);
  const passive = Object.keys(session.passive || {}).length;
  btn.classList.toggle('hidden', !total && !passive);
  const count = $('bagCount'); if (count) count.textContent = total ? String(total) : `${passive}件`;
  btn.title = total ? `随身补给 · 消耗品还剩 ${total} 次` : '随身补给 · 被动装备已生效';
}

// ---------------------------------------------------------------------------
// On-site alert + hands-on workstation
// ---------------------------------------------------------------------------
function syncAlert() {
  const session = state.session;
  if (!session || session.finished || !session.taskActive) {
    $('alertRail').classList.add('hidden');
    state.alertTaskId = null;
    return;
  }
  const task = session.currentTask;
  if (state.alertTaskId !== task.id) {
    state.alertTaskId = task.id;
    releaseAllInputs();
    $('alertTag').textContent = task.tag;
    $('alertStep').textContent = `${String(session.beatIndex + 1).padStart(2, '0')} / ${String(session.beats.length).padStart(2, '0')}`;
    $('alertTitle').textContent = task.title;
    $('alertLine').textContent = task.alertLine;
    $('alertNeed').textContent = task.need;
    $('alertDuty').innerHTML = dutyChainHTML(task, true);
    state.audio?.sfx('alert');
  }
  const started = (state.actions?.task?.id === task.id && state.actions.clock > 0.05 && !state.actions.completed)
    || (state.work3d?.task?.id === task.id && state.work3d.clock > 0.05 && !state.work3d.completed);
  $('alertCtaText').textContent = started ? '继续动作 · 亲手处理' : '点按开工 · 亲手处理';
  $('alertRail').classList.remove('hidden');
}

function updateSkipButton(session) {
  const btn = $('btnSkip');
  if (!btn || !session) return;
  if (session.finished) { btn.disabled = true; btn.innerHTML = '本班已结束 <span>✓</span>'; return; }
  if (session.taskActive) {
    btn.disabled = true; btn.setAttribute('aria-disabled', 'true');
    btn.innerHTML = '先处理现场警报 <span>⚠</span>';
  } else if (session.taskResolved) {
    btn.disabled = false; btn.removeAttribute('aria-disabled');
    btn.innerHTML = '下班 · 下一班 <span>⏩</span>';
  } else {
    btn.disabled = false; btn.removeAttribute('aria-disabled');
    btn.innerHTML = '快进至警报 <span>⏩</span>';
  }
}

function renderCoachShell(task) {
  $('wsTag').textContent = task.tag;
  $('wsTitle').textContent = task.title;
  $('wsCount').textContent = `现场工作 ${String(state.session.beatIndex + 1).padStart(2, '0')} / ${String(state.session.beats.length).padStart(2, '0')}`;
  $('wsCoachHeading').textContent = task.need;
  $('wsCoachText').textContent = task.coach;
  $('wsDutyChain').innerHTML = dutyChainHTML(task, false);
  $('wsSteps').innerHTML = task.steps.map((s, i) => `<li data-step="${i}"><span class="n">${i + 1}</span><span>${s}</span></li>`).join('');
  $('wsLiveHint').textContent = task.hint;
  $('wsLiveHint').className = 'ws-live-hint';
  $('wsMeterFill').style.width = '0%';
  $('wsPercent').textContent = '0%';
  $('wsMeterLabel').textContent = '动作进度';
  $('btnTaskDone').classList.add('hidden');
  $('btnWsClose').classList.remove('hidden');
  state._coachKey = '';
}

function openWorkstation() {
  const session = state.session;
  if (state.mode !== 'play' || !session || !session.taskActive || session.finished || state.workOpen) return;
  if (!state.actions && !state.work3d) return;
  state.workOpen = true;
  state.audio?.setDuck(true);
  state.actionDone = false;
  releaseAllInputs();
  closeSheet();
  $('roleBoard').classList.add('hidden');
  $('outcomeToast').classList.add('hidden');
  const task = session.currentTask;
  const use3d = task.renderer === '3d' && !!state.work3d;
  const engine = use3d ? state.work3d : state.actions;
  const other = use3d ? state.actions : state.work3d;
  other?.close();
  state.workEngine = engine;
  engine.start(task);
  $('actionCanvas').classList.toggle('hidden', use3d);
  $('action3dCanvas').classList.toggle('hidden', !use3d);
  $('wsDoneBanner').classList.add('hidden');
  document.querySelector('.ws-eyebrow').innerHTML = `<span class="eyebrow-dot"></span> ${use3d ? 'Sculta 3D 岗位工位 · 亲手完成' : task.workType === 'personal' ? '个人状态调整 · 亲手完成' : '岗位工位 · 亲手完成'}`;
  renderCoachShell(task);
  $('workstation').classList.remove('hidden');
  if (engine.completed) {
    state.actionDone = true;
    $('btnWsClose').classList.add('hidden');
    $('btnTaskDone').classList.remove('hidden');
  }
  refreshActionUI(true);
}

function handleActionComplete(result) {
  state.actionDone = true;
  state.audio?.sfx(result?.quality === 'rough' ? 'rough' : 'success');
  $('btnWsClose').classList.add('hidden');
  $('btnTaskDone').classList.remove('hidden');
  refreshActionUI(true);
}

function handleActionSound(name, detail = {}) {
  const a = state.audio; if (!a) return;
  if (name === 'waterStart') { a.startLoop('water', detail.variant || ''); return; }
  if (name === 'waterStop') { a.stopLoop('water'); return; }
  if (name === 'hornStart') { a.startLoop('horn'); return; }
  if (name === 'hornStop') { a.stopLoop('horn'); return; }
  a.sfx(name, detail);
}

function updateSoundButton() {
  const btn = $('btnSound'); if (!btn) return;
  const muted = !state.audio || state.audio.muted || !state.audio.supported;
  btn.textContent = muted ? '🔇' : '🔊';
  btn.setAttribute('aria-pressed', String(muted));
  btn.setAttribute('aria-label', muted ? '开启音效' : '关闭音效');
  btn.title = muted ? '音效已关闭' : '音效已开启';
  btn.classList.toggle('is-muted', muted);
}

function toggleSound() {
  if (state.mode === 'play' && !state.workOpen) closeSheet();
  const a = state.audio; if (!a || !a.supported) return;
  a.unlock();
  const muted = a.toggleMuted();
  updateSoundButton();
  a.setAmbient(state.mode === 'play' && !state.workOpen);
  if (!muted) a.sfx('ui');
}

function refreshActionUI(force = false) {
  const engine = state.workEngine;
  if (!state.workOpen || !engine?.task) return;
  const info = engine.coach();
  const task = engine.task;
  // Completion is authoritative: a finished action always shows 100%, even if
  // an engine's internal gesture counters lag behind its completed flag.
  const pct = state.actionDone ? 100 : Math.round(info.progress * 100);
  const key = `${task.id}|${pct}|${info.step}|${info.hint}|${info.done}|${info.quality}|${info.stage}|${state.actionDone}`;
  if (!force && key === state._coachKey) return;
  state._coachKey = key;
  $('wsMeterFill').style.width = `${pct}%`;
  $('wsPercent').textContent = `${pct}%`;
  $('wsLiveHint').textContent = info.hint;
  $('wsLiveHint').className = `ws-live-hint${info.done ? (info.quality === 'good' ? ' good' : ' rough') : ''}`;
  document.querySelectorAll('#wsSteps li').forEach((li, i) => {
    li.classList.toggle('done', info.step > i);
    li.classList.toggle('active', !info.done && info.step === i);
  });
  $('wsMeterLabel').textContent = info.action === 'maintenance'
    ? (info.stage === 'rust' ? '① 除锈覆盖' : info.stage === 'paint' ? '② 刷漆覆盖' : '保养完成')
    : info.action === 'lashing' ? '张力 / 绑扎进度' : info.action === 'stamp' ? '交接章进度' : info.action === 'hold' && task.variant === 'pour' ? '注水进度' : info.action === 'hold' && task.variant === 'wash' ? '冲脸进度' : info.action === 'hold' && task.variant === 'horn' ? '鸣笛进度' : '动作进度';
  $('btnTaskDone').classList.toggle('hidden', !state.actionDone);
  $('btnWsClose').classList.toggle('hidden', state.actionDone);
  if (state.actionDone) {
    $('btnTaskDone').textContent = info.quality === 'good' ? '收工 · 干得漂亮 ▸' : '收工 · 回值班 ▸';
  }
  const banner = $('wsDoneBanner');
  if (engine === state.work3d && state.actionDone) {
    banner.classList.remove('hidden');
    banner.classList.toggle('rough', info.quality !== 'good');
    const reviewer = task.workType === 'personal' ? '个人状态调整' : (task.verifier && ROLES[task.verifier] ? `${ROLES[task.verifier].name}已验收` : '');
    banner.textContent = (info.quality === 'good' ? '✓ 动作到位' : '✓ 动作完成 · 还能更稳') + (reviewer ? ` · ${reviewer}` : '');
  } else {
    banner.classList.add('hidden');
  }
}

function finishTask() {
  const session = state.session;
  if (!state.workOpen || !state.actionDone || !session || !session.taskActive) return;
  const engine = state.workEngine;
  if (!engine) return;
  const outcome = session.resolveTask(engine.quality);
  if (!outcome) return;
  state.workOpen = false;
  state.actionDone = false;
  state._coachKey = '';
  engine.reset();
  state.workEngine = null;
  state.audio?.stopAllLoops();
  state.audio?.setDuck(false);
  state.audio?.sfx('collect');
  state.audio?.setAmbient(true);
  state.alertTaskId = null;
  $('wsDoneBanner').classList.add('hidden');
  $('actionCanvas').classList.remove('hidden');
  $('action3dCanvas').classList.add('hidden');
  $('workstation').classList.add('hidden');
  $('alertRail').classList.add('hidden');
  applyScene();
  updateHud();
  saveCheckpoint();
  showToast(`<b>${outcome.good ? '动作到位' : '动作完成'} · ${outcome.title}</b><br>${outcome.broadcast}`, 4800);
}

function closeWorkstationToBridge() {
  if (!state.workOpen || state.actionDone) return;
  state.workOpen = false;
  state._coachKey = '';
  state.workEngine?.close();
  state.workEngine = null;
  state.audio?.stopAllLoops();
  state.audio?.setDuck(false);
  $('wsDoneBanner').classList.add('hidden');
  $('workstation').classList.add('hidden');
  updateHud();
}

function skipBeat() {
  if (!state.session || state.mode !== 'play' || state.workOpen) return;
  state.session.skip();
  updateHud();
  saveCheckpoint();
}

// ---------------------------------------------------------------------------
// Camera / menu
// ---------------------------------------------------------------------------
function cycleCamera() {
  if (state.mode !== 'play' || state.workOpen) return;
  releaseAllInputs();
  const idx = CAMERA_MODES.findIndex((m) => m.id === state.cameraMode);
  const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
  state.cameraMode = next.id;
  applyScene();
  if (state.session && state.session.scene !== 'bridge') {
    showToast(`<b>镜头已选：${next.label}</b><br>下一次回到驾驶台时生效，当前空间保留专属镜头。`, 2600);
  } else {
    showToast(`<b>镜头：${next.label}</b>`, 1900);
  }
}

function openSheet() {
  if (state.workOpen) return;
  $('menuSheet').classList.remove('hidden');
  releaseAllInputs();
}
function closeSheet() { $('menuSheet').classList.add('hidden'); }

// v1.8 short guided checklist. Opt-in only (title link, menu entry, H key):
// it never auto-pops, so the landing flow and automated gesture runs are intact.
function openHowto() {
  closeSheet(); closePrepare(); closeProfile(); closeBag();
  $('howto').classList.remove('hidden');
  releaseAllInputs();
  state.audio?.sfx('ui');
}
function closeHowto() { $('howto').classList.add('hidden'); }

// v1.9 mode select: the vertical slice is the Career entry point; Co-op and
// Infinity are visible but disabled until the full game has a backend. Keeping
// the mode structure on the title (opt-in, never auto-pops) makes the intended
// full-game flow explicit without touching the deterministic gesture runs.
function openModes() {
  closeHowto();
  closeSheet();
  closePrepare();
  closeProfile();
  $('modeSelect').classList.remove('hidden');
  releaseAllInputs();
  state.audio?.sfx('ui');
}
function closeModes() { $('modeSelect').classList.add('hidden'); }

// ---------------------------------------------------------------------------
// v1.11: 上船准备 (budget loadout + voyage seed), 随身补给, 航海档案/练习
// ---------------------------------------------------------------------------
function currentPrepSeed() {
  return state.prep.seed || seedForVoyage(completedRuns());
}

function renderPrepare() {
  const prep = state.prep;
  const spent = prep.loadout.reduce((a, id) => a + (loadoutItem(id)?.cost || 0), 0);
  const left = LOADOUT_BUDGET - spent;
  $('prepSpent').textContent = String(spent);
  $('prepLeft').textContent = String(left);
  const sea = getSeaState(currentPrepSeed());
  $('prepSeedNow').textContent = `${sea.id} · ${sea.label}${prep.seed ? '' : '（自动轮换）'}`;
  $('prepSeeds').innerHTML = VOYAGE_SEEDS.map((s) => `<button type="button" data-seed="${s.id}" class="${s.id === currentPrepSeed() ? 'active' : ''}" title="${s.note}">${s.id} ${s.label}</button>`).join('');
  $('prepGrid').innerHTML = LOADOUT_ITEMS.map((it) => {
    const on = prep.loadout.includes(it.id);
    const afford = spent + it.cost <= LOADOUT_BUDGET || on;
    const cls = on ? 'on' : afford ? '' : 'off';
    return `<button type="button" class="prep-item ${cls}" data-prep="${it.id}" ${(!on && !afford) ? 'disabled' : ''}>`
      + `<span class="pi-top"><span class="pi-ico">${it.icon}</span><span class="pi-name">${it.name}</span><span class="pi-cost">¥${it.cost}</span></span>`
      + `<span class="pi-tag">${it.kind === 'use' ? `消耗 · ${it.uses} 次` : '被动 · 上船生效'}</span>`
      + `<span class="pi-desc">${it.desc}</span></button>`;
  }).join('');
}

function openPrepare() {
  if (state.mode !== 'title' && state.mode !== 'play') return;
  closeSheet(); closeHowto(); closeModes(); closeRoleBoard(); closeProfile(); closeBag();
  state.prep = readPrep();
  renderPrepare();
  $('prepare').classList.remove('hidden');
  releaseAllInputs();
  state.audio?.sfx('ui');
}

function closePrepare() { $('prepare')?.classList.add('hidden'); }

function togglePrepItem(id) {
  const item = loadoutItem(id); if (!item) return;
  const cur = state.prep.loadout;
  if (cur.includes(id)) {
    state.prep.loadout = cur.filter((x) => x !== id);
  } else {
    const spent = cur.reduce((a, x) => a + (loadoutItem(x)?.cost || 0), 0);
    if (spent + item.cost > LOADOUT_BUDGET) {
      $('prepTip').textContent = `预算 ¥${LOADOUT_BUDGET} 不够：${item.name} 还差 ¥${spent + item.cost - LOADOUT_BUDGET}`;
      state.audio?.sfx('rough');
      return;
    }
    state.prep.loadout = [...cur, id];
  }
  $('prepTip').textContent = item.quip;
  renderPrepare();
  state.audio?.sfx('ui');
}

function selectPrepSeed(id) {
  if (!VOYAGE_SEEDS.some((s) => s.id === id)) return;
  state.prep.seed = state.prep.seed === id ? null : id;
  renderPrepare();
  state.audio?.sfx('ui');
}

function clearPrepLoadout() {
  state.prep.loadout = [];
  $('prepTip').textContent = '空手上船最省预算，能拿「省到就是赚到」。';
  renderPrepare();
}

function startFromPrepare() {
  const loadout = normalizeLoadout(state.prep.loadout);
  const seed = state.prep.seed || null;
  writePrep({ loadout, seed });
  closePrepare();
  startRun({ prepare: false, loadout, seed: seed ?? seedForVoyage(completedRuns()) });
}

function openBag() {
  if (state.mode !== 'play' || state.workOpen || !state.session) return;
  closeSheet(); closeRoleBoard(); closeProfile();
  renderBagSheet();
  $('bagSheet').classList.remove('hidden');
  releaseAllInputs();
  state.audio?.sfx('ui');
}

function closeBag() { $('bagSheet')?.classList.add('hidden'); }

function renderBagSheet() {
  const s = state.session; if (!s) return;
  const list = $('bagList'); if (!list) return;
  const items = s.loadoutItems || [];
  if (!items.length) {
    list.innerHTML = '<div class="rec-empty">这趟是轻装上阵，没带装备。下次可在标题页「上船准备」里用 ¥150 预算配装。</div>';
    return;
  }
  // Consumables first so the usable buttons are always in view on short phones.
  const ordered = [...items].sort((a, b) => (a.kind === 'use' ? 0 : 1) - (b.kind === 'use' ? 0 : 1));
  list.innerHTML = ordered.map((it) => {
    const passive = it.kind !== 'use';
    const left = passive ? null : (s.bag[it.id] || 0);
    const label = passive ? '已生效' : left > 0 ? `用一次 · 剩 ${left}` : '用完了';
    return `<button type="button" class="bag-item${passive ? ' passive' : ''}" data-use="${it.id}" ${passive || left <= 0 ? 'disabled' : ''}>`
      + `<span class="bi-ico">${it.icon}</span>`
      + `<span class="bi-main"><span class="bi-name">${it.name}${passive ? ' · 被动' : ` · 剩 ${left}/${it.uses}`}</span><span class="bi-desc">${it.desc}</span></span>`
      + `<span class="bi-use">${label}</span></button>`;
  }).join('');
}

function useBagItem(id) {
  const s = state.session;
  if (!s || state.mode !== 'play') return null;
  const res = s.useItem(id);
  if (!res.ok) {
    if (res.reason === 'empty') { showToast(`<b>${res.name}</b> 已经用完了`, 1800); renderBagSheet(); }
    return res;
  }
  state.audio?.sfx('collect');
  showToast(`<b>${res.name} · 剩 ${res.left} 次</b><br>${res.quip || ''}`, 2600);
  updateHud();
  renderBagSheet();
  saveCheckpoint();
  return res;
}

function openProfile(tab = 'log') {
  if (state.workOpen) return;
  closeSheet(); closePrepare(); closeHowto(); closeModes(); closeRoleBoard(); closeBag();
  state.profileTab = tab === 'roster' ? 'roster' : 'log';
  renderProfile();
  $('profile').classList.remove('hidden');
  releaseAllInputs();
  state.audio?.sfx('ui');
}

function closeProfile() { $('profile')?.classList.add('hidden'); }

function achievementName(id) {
  return ACHIEVEMENTS.find((a) => a.id === id)?.name || id;
}

function renderProfile() {
  const p = readProfile();
  const unlocked = ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length;
  $('profileAchCount').textContent = `${unlocked} / ${ACHIEVEMENTS.length}`;
  $('profileAch').innerHTML = ACHIEVEMENTS.map((a) => `<div class="ach-item${p.achievements[a.id] ? '' : ' locked'}">`
    + `<span class="ach-ico">${a.icon}</span><div><b>${a.name}</b><small>${a.desc}</small></div></div>`).join('');
  $('profileRecCount').textContent = p.records.length ? `最近 ${p.records.length} 条` : '';
  $('profileRecords').innerHTML = p.records.length
    ? p.records.map((r) => `<div class="rec-row"><span class="rec-end${r.ending === 'legend' || r.ending === 'steady' ? ' legend' : ''}">${r.endingTitle || r.ending || '—'}</span>`
      + `<b>${r.seed}${r.seedName ? ' · ' + r.seedName : ''}</b><span>考 ${r.assessment} · 梗 ${r.meme}</span><span>¥${r.salary}</span></div>`).join('')
    : '<div class="rec-empty">还没有完整船期记录；跑完 8 班就会写进这里（只存本机）。</div>';
  $('practiceList').innerHTML = PRACTICE_TASKS.map((id) => {
    const t = TASKS[id];
    return `<button type="button" data-practice="${id}">${t.actionLabel}<small>${t.tag}</small></button>`;
  }).join('');
  setProfileTab(state.profileTab || 'log');
}

// v1.12: full ship manning roster. 19 posts across deck / engine / catering;
// each card shows certificate, berth count, supervisor, duties, quote and how
// many deterministic crew event cards are tied to the post.
function renderRoster() {
  const st = rosterStats();
  const set = (id, v) => { const el = $(id); if (el) el.textContent = String(v); };
  set('rosterTotal', st.total); set('rosterDeck', st.byDept.deck); set('rosterEngine', st.byDept.engine);
  set('rosterCatering', st.byDept.catering); set('rosterOptional', st.optional); set('rosterCards', st.cards);
  const list = $('rosterList'); if (!list) return;
  const cls = (m) => (m === '标准配员' ? 'std' : m === '常见配置' ? 'common' : m === '部分船型' ? 'opt' : 'auto');
  list.innerHTML = DEPARTMENTS.map((d) => {
    const ranks = rosterByDept(d.id);
    return `<section class="roster-dept" data-dept="${d.id}">`
      + `<div class="roster-dept-head"><b>${d.name}<small>${d.en}</small></b><span>${d.note} · ${ranks.length} 岗</span>`
      + `<button type="button" class="roster-view-3d" data-roster-view="${d.id}">看 3D 列队 →</button></div>`
      + '<div class="roster-grid">'
      + ranks.map((r) => {
        const sup = r.supervisor ? rankById(r.supervisor) : null;
        const cards = cardsForRank(r.id).length;
        const named = crewNameForRank(r.id);
        return `<article class="rank-card" data-rank="${r.id}" style="--rank-color:${r.color}">`
          + `<div class="rank-top"><b class="rank-title">${r.title}<small>${r.en}</small></b>`
          + `<span class="rank-tag ${cls(r.manning)}">${r.manning}</span></div>`
          + `<div class="rank-meta"><span>${d.name} · ${r.level}</span><span>${r.berth}</span><span>${r.cert}</span>`
          + `<span>${sup ? `上级 ${sup.title}` : '向船东/公司负责'}</span>${named ? `<span class="rank-named">在船：${named}</span>` : ''}</div>`
          + `<ul class="rank-duties">${r.duties.map((x) => `<li>${x}</li>`).join('')}</ul>`
          + `<div class="rank-foot"><span class="rank-quote">“${r.quote}”</span><span class="rank-cards">人物卡 ${cards}</span></div>`
          + (r.note ? `<div class="rank-note">${r.note}</div>` : '')
          + '</article>';
      }).join('')
      + '</div></section>';
  }).join('');
}

function setProfileTab(tab) {
  const t = tab === 'roster' ? 'roster' : 'log';
  state.profileTab = t;
  const log = $('profileBodyLog'), roster = $('profileRoster');
  if (log) log.classList.toggle('hidden', t !== 'log');
  if (roster) roster.classList.toggle('hidden', t !== 'roster');
  document.querySelectorAll('#profileTabs [data-ptab]').forEach((b) => {
    const on = b.dataset.ptab === t;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (t === 'roster') renderRoster();
}

function startPractice(taskId) {
  if (!PRACTICE_TASKS.includes(taskId)) return;
  closeProfile(); closeSheet();
  startRun({ practiceTask: taskId, prepare: false, loadout: [], seed: seedForVoyage(completedRuns()) });
}

function openRoleBoard() {
  if (state.workOpen || state.mode !== 'play') return;
  closeSheet(); closeBag(); closeProfile();
  updateRoleBoardNow();
  $('roleBoard').classList.remove('hidden');
  releaseAllInputs();
  state.audio?.sfx('ui');
}
function closeRoleBoard() { $('roleBoard').classList.add('hidden'); }

// v1.0: role cards keep their standing duties; this live line shows the
// current work/rest roster (who is on watch, working on site, or resting).
function updateRoleBoardNow() {
  const el = $('roleBoardNow'); if (!el) return;
  const beat = state.session?.beat;
  const sched = beat ? CREW_SCHEDULE[beat.id] : null;
  if (!sched) { el.textContent = '当前值守：尚未开班'; return; }
  const IDs = { '老轨': 'chiefEngineer', '大副': 'chiefMate', '老周': 'bosun', '阿岚': 'ratedSeafarer', '船长': 'captain' };
  el.textContent = `当前 ${beat.badge} 值守：` + Object.entries(IDs).map(([name, id]) => `${name} ${sched[id]?.brief || '—'}`).join('｜');
  el.title = Object.entries(IDs).map(([name, id]) => sched[id] ? `${name}：${sched[id].location} · ${sched[id].task}` : '').join('\n');
}

// ---------------------------------------------------------------------------
// Log card artwork (procedural 2D, not a 3D model asset)
// ---------------------------------------------------------------------------
function rr(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  let line = '';
  let lines = [];
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxWidth && line.length) {
      lines.push(line); line = ch;
      if (lines.length >= maxLines) break;
    } else line += ch;
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(i === lines.length - 1 && lines.length === maxLines ? l.slice(0, Math.max(0, l.length - 1)) + '…' : l, x, y + i * lineHeight));
}

function drawLogCard(summary) {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1920;
  const ctx = c.getContext('2d');
  // Ocean night background
  const bg = ctx.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, '#2f6b7e'); bg.addColorStop(0.54, '#2f6b7e'); bg.addColorStop(1, '#23566a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1080, 1920);
  // stylised waves
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    const yy = 1040 + i * 220;
    ctx.moveTo(-80, yy);
    for (let x = -80; x <= 1160; x += 80) {
      ctx.quadraticCurveTo(x + 40, yy + (i % 2 ? -58 : 58), x + 80, yy + Math.sin(x * .021 + i) * 24);
    }
    ctx.lineTo(1160, 1920); ctx.lineTo(-80, 1920); ctx.closePath();
    ctx.fillStyle = ['rgba(36,160,164,.16)', 'rgba(242,139,60,.09)', 'rgba(142,217,196,.10)', 'rgba(7,29,39,.35)', 'rgba(13,72,84,.46)'][i];
    ctx.fill();
  }
  // soft sun/orange glow
  const glow = ctx.createRadialGradient(860, 120, 10, 860, 120, 420);
  glow.addColorStop(0, 'rgba(242,139,60,.36)'); glow.addColorStop(1, 'rgba(242,139,60,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 1080, 640);

  // Header pill + title
  rr(ctx, 68, 86, 446, 68, 34); ctx.fillStyle = '#f58c52'; ctx.fill();
  ctx.fillStyle = '#2f4148'; ctx.font = '900 35px "Microsoft YaHei","PingFang SC",sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText('我的跑船躺平人生 · 航海日志卡', 96, 122);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff4dd'; ctx.font = '900 98px "Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
  ctx.fillText('风暴值班', 64, 270);
  ctx.fillStyle = '#ffe3b0'; ctx.font = '800 42px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(`合同第 ${summary.day} 天 / ${summary.totalDays} 天 · 实习水手`, 72, 336);

  // stamp
  ctx.save(); ctx.translate(874, 220); ctx.rotate(-0.13);
  rr(ctx, -120, -64, 240, 128, 28); ctx.lineWidth = 8;
  ctx.strokeStyle = summary.passed ? '#9be3cf' : '#ffd36e';
  ctx.fillStyle = summary.passed ? 'rgba(44,143,138,.22)' : 'rgba(240,100,73,.2)';
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = summary.passed ? '#d3f3ea' : '#ffe6b4'; ctx.textAlign = 'center';
  ctx.font = '900 42px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(summary.endingTitle || (summary.passed ? '考核通过' : '待改进'), 0, 2);
  ctx.font = '800 25px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(summary.passed ? '航次结算' : '软重来', 0, 42);
  ctx.restore();

  // main paper card
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 44; ctx.shadowOffsetY = 20;
  rr(ctx, 54, 382, 972, 1188, 58); ctx.fillStyle = '#fffaf0'; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#2fa39b'; ctx.font = '900 29px "Trebuchet MS","Microsoft YaHei",sans-serif';
  ctx.fillText(`P0 · 风暴夜首航 · 船期 ${summary.seed}${summary.seedName ? ' ' + summary.seedName : ''}`, 102, 450);
  ctx.fillStyle = '#33474f'; ctx.font = '900 55px "Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
  ctx.fillText('这一趟，你扛住了什么', 102, 526);

  const stats = [
    ['疲劳峰值', summary.fatiguePeak, '#f5ad58', '#ffeccf'],
    ['晕船峰值', summary.seasickPeak, '#3aa8a0', '#dff4ef'],
    ['心理最低', summary.sanityMin, '#ee8776', '#ffe4dc'],
  ];
  stats.forEach(([label, val, color, bgc], i) => {
    const x = 102 + i * 296;
    rr(ctx, x, 580, 268, 200, 30); ctx.fillStyle = bgc; ctx.fill();
    ctx.fillStyle = '#637c82'; ctx.font = '800 31px "Microsoft YaHei","PingFang SC",sans-serif';
    ctx.fillText(label, x + 24, 632);
    ctx.fillStyle = '#2f4148'; ctx.font = '900 88px "Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
    ctx.fillText(String(val), x + 24, 726);
    rr(ctx, x + 140, 702, 104, 14, 7); ctx.fillStyle = 'rgba(23,59,75,.12)'; ctx.fill();
    rr(ctx, x + 140, 702, Math.max(16, Math.round(104 * clamp(val, 0, 100) / 100)), 14, 7); ctx.fillStyle = color; ctx.fill();
  });
  ctx.strokeStyle = '#e3d2b4'; ctx.lineWidth = 3; ctx.setLineDash([10, 10]);
  ctx.beginPath(); ctx.moveTo(102, 832); ctx.lineTo(978, 832); ctx.stroke(); ctx.setLineDash([]);

  ctx.fillStyle = '#2fa39b'; ctx.font = '900 29px "Trebuchet MS","Microsoft YaHei",sans-serif';
  ctx.fillText('动手记录 · 岗位工作与个人调整', 102, 890);
  const labels = summary.actions.slice(0, 8).map((c) => (c.good ? '✓ ' : '· ') + (c.workType === 'personal' ? '[个人] ' : '[岗位] ') + c.label);
  const dense = labels.length > 6;
  ctx.font = `800 ${dense ? 26 : 30}px "Microsoft YaHei","PingFang SC",sans-serif`;
  labels.forEach((line, i) => {
    const y = (dense ? 927 : 940) + i * (dense ? 35 : 42);
    ctx.fillStyle = summary.actions[i]?.good ? '#2fa39b' : '#f58c52';
    ctx.beginPath(); ctx.arc(116, y - 9, dense ? 6.5 : 8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#33505c';
    ctx.fillText(line, 144, y);
  });

  // salary strip
  rr(ctx, 102, 1186, 876, 176, 36); ctx.fillStyle = '#2f5869'; ctx.fill();
  ctx.fillStyle = '#ffe6b4'; ctx.font = '800 30px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('航次结余（含考核浮动）', 140, 1244);
  ctx.fillStyle = '#fffaf0'; ctx.font = '900 78px "Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
  ctx.fillText(`¥ ${summary.salary.toLocaleString('en-US')}`, 136, 1328);
  ctx.textAlign = 'right'; ctx.fillStyle = '#9be3cf'; ctx.font = '800 32px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(summary.passed ? '考核通过' : '软重来', 940, 1244);
  ctx.fillStyle = '#ffd36e'; ctx.font = '800 30px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(`${summary.bonus >= 0 ? '+' : '−'}¥${Math.abs(summary.bonus)} 考核浮动`, 940, 1294);
  ctx.textAlign = 'left';

  // crew + seed row
  if (summary.eventHighlight) {
    ctx.fillStyle = '#b05c2b'; ctx.font = '900 23px "Microsoft YaHei","PingFang SC",sans-serif';
    wrapText(ctx, `本趟高光 · 节目效果 ${summary.meme} · ${summary.eventHighlight}`, 106, 1396, 868, 28, 1);
  }
  ctx.fillStyle = '#5c767e'; ctx.font = '800 30px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('同船的人', 106, 1414);
  ctx.fillStyle = '#33505c'; ctx.font = '800 26px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(summary.crew.slice(0, 3).join('  /  '), 106, 1452);
  ctx.fillText(summary.crew.slice(3, 6).join('  /  '), 106, 1486);
  ctx.fillStyle = '#84999c'; ctx.font = '700 23px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText(`${summary.endingTitle ? '结局「' + summary.endingTitle + '」' : ''}${summary.practice ? '单项加练' : `船期种子 ${summary.seed} · 合同倒计时 ${summary.daysRemaining} 天`}`, 106, 1520);
  if (summary.achievements?.length) {
    ctx.fillStyle = '#2fa39b'; ctx.font = '800 22px "Microsoft YaHei","PingFang SC",sans-serif';
    wrapText(ctx, `成就解锁 · ${summary.achievements.map((a) => achievementName(a)).join(' / ')}`, 106, 1552, 868, 26, 1);
  }

  // verdict
  rr(ctx, 54, 1592, 972, 260, 46); ctx.fillStyle = 'rgba(8,34,46,.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,241,210,.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#f58c52'; ctx.font = '900 28px "Trebuchet MS","Microsoft YaHei",sans-serif';
  ctx.fillText('老轨 / 航海日志判词', 102, 1648);
  ctx.fillStyle = '#fff4dd'; ctx.font = '900 50px "Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
  const verdictLines = summary.verdict.split('：');
  if (verdictLines.length === 2) {
    ctx.fillStyle = '#ffe6b4'; ctx.font = '800 31px "Microsoft YaHei","PingFang SC",sans-serif';
    ctx.fillText(verdictLines[0] + '：', 102, 1712);
    ctx.fillStyle = '#fff4dd'; ctx.font = '900 45px "Microsoft YaHei","PingFang SC",sans-serif';
    wrapText(ctx, verdictLines[1], 102, 1772, 860, 54, 2);
  } else {
    wrapText(ctx, summary.verdict, 102, 1720, 860, 54, 2);
  }
  ctx.fillStyle = 'rgba(232,244,235,.62)'; ctx.font = '700 24px "Microsoft YaHei","PingFang SC",sans-serif';
  ctx.fillText('全部 3D 模型由 Sculta Rattle 建模', 58, 1892);
  ctx.textAlign = 'right';
  ctx.fillText('我的跑船躺平人生 · P0 试玩', 1022, 1892);
  ctx.textAlign = 'left';
  return c;
}

function showSettlement() {
  const session = state.session;
  if (!session || !session.summary) return;
  if (state.settlementShownFor === session) return;
  state.settlementShownFor = session;
  recordRun(session.summary);
  $('alertRail').classList.add('hidden');
  $('workstation').classList.add('hidden');
  state.workOpen = false;
  state.actions?.reset();
  state.work3d?.reset();
  state.workEngine = null;
  state.audio?.stopAllLoops();
  state.audio?.setAmbient(false);
  state.audio?.setDuck(false);
  $('wsDoneBanner').classList.add('hidden');
  $('roleBoard').classList.add('hidden');
  $('eventCard')?.classList.add('hidden');
  $('warnRow')?.classList.add('hidden');
  $('bagSheet')?.classList.add('hidden');
  const s = session.summary;
  $('stamp').textContent = s.practice ? '单项加练' : s.earlyEnd ? '提前下船 · 软重来' : s.passed ? '考核通过' : '待改进 · 软重来';
  $('stamp').className = `stamp${s.passed ? ' pass' : ''}`;
  const note = $('settlementNote');
  if (note) {
    const achCount = (s.achievements || []).length;
    $('settlementTitle').textContent = s.practice ? '这一班，练手回来了。' : `这趟船，先到这儿 · ${s.endingTitle || ''}`;
    note.innerHTML = `<b>结局「${s.endingTitle || '—'}」</b> · 种子 ${s.seed}${s.seedName ? ' ' + s.seedName : ''} · 成就 ${achCount} 项 · 节目效果 ${s.meme}`
      + `<br>${s.practice ? '单项加练不计合同趟数，只练手感。' : s.earlyEnd ? '状态到临界点先下船歇着：不死亡、不清零资历，下趟再来。' : '未达目标按「软重来」处理：不死亡、不清零资历、不做羞辱播报。'}`;
  }
  const canvas = drawLogCard(s);
  $('logCardImage').src = canvas.toDataURL('image/png');
  $('logCardImage').dataset.canvas = '1';
  state._logCanvas = canvas;
  $('settlement').classList.remove('hidden');
  $('thirdControls').classList.add('hidden');
  releaseAllInputs();
}

function saveLogCard() {
  const canvas = state._logCanvas;
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `我的跑船躺平人生-航海日志卡-${state.session?.summary?.seed || 'WX-0412'}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
  showToast('<b>日志卡已导出</b> · 竖版 1080×1920 PNG', 2000);
}

// ---------------------------------------------------------------------------
// Gallery
// ---------------------------------------------------------------------------
function triFor(group) {
  return state.lib.entries.filter((e) => e.group === group).reduce((a, e) => a + e.triangles, 0);
}

function libEntries(group) {
  return state.lib.entries.filter((e) => e.group === group).length;
}

function openGallery(returnTo = 'title') {
  state.mode = 'gallery';
  state.galleryReturn = returnTo;
  releaseAllInputs();
  closeSheet();
  $('alertRail').classList.add('hidden');
  $('workstation').classList.add('hidden');
  state.workOpen = false;
  state.actions?.close();
  state.work3d?.close();
  state.workEngine = null;
  state.audio?.stopAllLoops();
  state.audio?.setAmbient(false);
  state.audio?.setDuck(false);
  $('wsDoneBanner').classList.add('hidden');
  $('roleBoard').classList.add('hidden');
  $('howto').classList.add('hidden');
  $('settlement').classList.add('hidden');
  $('outcomeToast').classList.add('hidden');
  $('thirdControls').classList.add('hidden');
  $('prepare')?.classList.add('hidden');
  $('profile')?.classList.add('hidden');
  $('bagSheet')?.classList.add('hidden');
  // Gallery shows the full default roster, never the roster of the last beat played.
  state.stage.setCrewBeat(null);
  state.galleryCrew = 'core';
  state.stage.setGalleryCrew('core');
  $('galleryUI')?.classList.remove('roster-lineup');
  showOnly(['galleryUI']);
  setGalleryTab('ship');
}

// v1.13: character gallery has two modes — the default six-core watch lineup
// (intern walk rig + 5 named NPCs, unchanged) and a department roster lineup
// showing all 19 posts as 3D crew with overhead name tags.
function characterGalleryInfo() {
  const gear = `character · ${libEntries('character')} 个 Sculta OBJ（含 13 件岗位装备）`;
  if (state.galleryCrew === 'deck') {
    return ['甲板部 10 岗 · 3D 列队', '弧形站位左→右：木工（黄帽+木围裙+工具袋）、舵工（蓝衫+对讲机）、三副（军官帽+珊瑚肩章+对讲机）、二副（军官帽金帽箍+肩章+对讲机）、水手长老周（黄帽+橙背心）、大副（白安全帽+金肩章）、船长（白帽金徽）、值班水手阿岚、实习水手、焊工（面罩+薄荷护目镜+皮围裙+工具袋）。', `${gear} · 甲板部 10 岗全员 3D 立绘 · Idle 限位与岗位微动作`];
  }
  if (state.galleryCrew === 'engine') {
    return ['轮机部 7 岗 · 3D 列队', '弧形站位左→右：实习机工（奶油帽+工具袋）、值班机工（黄安全帽+工具袋）、三管（薄荷安全帽+工具袋）、二管（蓝安全帽+工具袋）、大管（白安全帽+肩章+工具袋）、老轨（橙安全帽+工具袋）、电机员 ETO（紫安全帽+对讲机+紫工具袋）。', `${gear} · 轮机部 7 岗全员 3D 立绘 · Idle 限位与岗位微动作`];
  }
  if (state.galleryCrew === 'catering') {
    return ['事务部 2 岗 · 3D 列队', '左→右：大厨（高筒厨师帽+奶白围裙）、大台（领结+青绿围裙+托盘）；与驾驶台/机舱/甲板共用同一套 Q 版 Sculta 刚体骨架、色板与头顶名牌。', `${gear} · 事务部 2 岗 3D 立绘 · Idle 限位与岗位微动作`];
  }
  return ['六名值班核心 + 全船 19 岗 3D 立绘', '你（橙帽奶白衫·实习水手）、阿岚（奶油帽橙衫·值班水手）、老轨（橙安全帽+工具袋·轮机长）、大副（白安全帽+金肩章·甲板部负责人）、老周（黄安全帽+橙背心·水手长）、船长（白帽金徽+金肩章·全船总指挥）。同一套 Q 版 Sculta 身体骨架，无软蒙皮；头顶始终显示名字+职位。右上可切换甲板部 10 / 轮机部 7 / 事务部 2 的 3D 列队，全船 19 岗均有 3D 立绘（二副/三副/大管/二管/三管/ETO/木工/焊工/舵工/值班机工/实习机工/大厨/大台），配员册与人物事件卡见标题页「航海档案 → 全船配员」。', `${gear} · Idle/Walk/Carry 三态限位不变`];
}

function renderGalleryInfo() {
  const info = state.galleryTab === 'character' ? characterGalleryInfo() : {
    ship: ['整船外观 · 215 m 级 Q 化集装箱船 + 离泊港区', '橙色圆角船壳、奶油上建、四艘橙色救生艇、圆角集装箱与甲板栏杆、船首护栏/锚/绞缆机；背景是 3D 离泊港区：岸壁码头、三台岸桥、南北堆场、两座带装卸雨棚与通风帽的仓库、调度塔、五座高杆灯、罐区、三辆集卡、防波堤灯塔、两艘拖轮与带窗带天际线的远景港城。整船与机舱、驾驶台、工位共用同一套色板与倒角语言。', `ship · ${triFor('ship').toLocaleString()} + 港口 ${triFor('port').toLocaleString()} 个三角面 · ${libEntries('ship')} 个整船 OBJ + ${libEntries('port')} 个港口 OBJ · 船首朝向 +Y`],
    engine: ['机舱剖面 · 主机与辅机统一套系', '橙色六缸缸盖、深青主机、奶油锅炉/辅机/储气罐、黄色检修吊轨与扶手、薄荷管线；为验收方便切开了右侧与前侧。', `engine · ${triFor('engine').toLocaleString()} 个三角面 · ${libEntries('engine')} 个 Sculta OBJ`],
    bridge: ['P0 主空间 · 驾驶台', '圆润大表盘、粗拨杆、橙色舵轮、警示灯、咖啡杯、左控制台的双筒望远镜与暖色顶灯；A 层仪表随船轻晃，B 层 HUD 钉屏不晃。', `bridge · ${triFor('bridge').toLocaleString()} 个三角面 · ${libEntries('bridge')} 个 Sculta OBJ · 6.8 × 6.0 × 2.95 m`],
    corridor: ['P0 连接空间 · 走廊', '奶油下墙 + 薄荷上墙、珊瑚色舱门、青色扶手与圆舷窗；左墙挂着灭火器，右墙有救生圈与值班公告板，所有物件来自同一色板与圆角语言。', `corridor · ${triFor('corridor').toLocaleString()} 个三角面 · ${libEntries('corridor')} 个 Sculta OBJ · 1.7 × 8.0 × 2.45 m`],
    cabin: ['P0 生活空间 · 宿舍', '铺位、木桌、圆窗、豆芽盆、泡面、家人照片与橙色海报；墙上挂钟、书桌上方搁板与书、床头柜台灯、圆凳、挂毛巾与航线图，汇款/生活感反哺心理 SAN 的落点。', `cabin · ${triFor('cabin').toLocaleString()} 个三角面 · ${libEntries('cabin')} 个 Sculta OBJ · 4.2 × 4.1 × 2.35 m`],
  }[state.galleryTab];
  $('galleryInfo').innerHTML = `<b>${info[0]}</b>${info[1]}<small>${info[2]}</small>`;
}

function resetGalleryRigWalk() {
  const g = state.galleryRig;
  g.mode = 'walk'; g.x = -1.1; g.dir = 1; g.targetYaw = -Math.PI / 2; g.currentYaw = -Math.PI / 2; g.pause = 0;
  state.stage.rig.setMode('idle');
  state.stage.rig.reset('idle');
  state.stage.rig.root.position.set(g.x, 0, state.stage.stageBaseZ);
  state.stage.rig.root.rotation.set(0, 0, g.currentYaw);
  document.querySelectorAll('#characterActions button').forEach((b) => b.classList.toggle('active', b.dataset.rig === 'walk'));
}

function setGalleryTab(tab) {
  state.galleryTab = tab;
  document.querySelectorAll('#galleryTabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  const isChar = tab === 'character';
  $('characterActions').classList.toggle('hidden', !isChar);
  $('crewDeptTabs')?.classList.toggle('hidden', !isChar);
  const viewMap = { ship: 'ship', engine: 'engine', bridge: 'bridge-photo', corridor: 'corridor', cabin: 'cabin', character: 'stage' };
  if (isChar) {
    state.galleryCrew = 'core';
    $('galleryUI')?.classList.remove('roster-lineup');
    state.stage.setView('stage', { rigMode: 'walk' });
    state.stage.setGalleryCrew('core');
    resetGalleryRigWalk();
  } else {
    $('galleryUI')?.classList.remove('roster-lineup');
    state.stage.setView(viewMap[tab], tab === 'ship' ? { pan: SHIP_PAN.gallery } : undefined);
  }
  document.querySelectorAll('#crewDeptTabs button').forEach((b) => b.classList.toggle('active', b.dataset.crew === state.galleryCrew));
  renderGalleryInfo();
}

function setGalleryCrew(filter) {
  const f = ['core', 'deck', 'engine', 'catering'].includes(filter) ? filter : 'core';
  state.galleryCrew = f;
  if (state.galleryTab !== 'character') return f;
  state.stage.setGalleryCrew(f);
  $('galleryUI')?.classList.toggle('roster-lineup', f !== 'core');
  $('characterActions')?.classList.toggle('hidden', f !== 'core');
  document.querySelectorAll('#crewDeptTabs button').forEach((b) => b.classList.toggle('active', b.dataset.crew === f));
  if (f === 'core') resetGalleryRigWalk();
  else if (state.stage.rig) state.stage.rig.root.visible = false;
  renderGalleryInfo();
  return f;
}

// Entry from 航海档案 → 全船配员: jump straight to that department's 3D lineup.
function openRosterGallery(deptId = 'deck') {
  closeProfile?.();
  closeSheet?.();
  openGallery('title');
  setGalleryTab('character');
  setGalleryCrew(deptId);
}

function setGalleryRig(mode) {
  const g = state.galleryRig;
  g.mode = mode;
  if (mode !== 'idle') {
    g.targetYaw = g.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.pause = 0.12;
  }
  document.querySelectorAll('#characterActions button').forEach((b) => b.classList.toggle('active', b.dataset.rig === mode));
}

function galleryBack() {
  if (state.galleryReturn === 'play' && state.session && !state.session.finished) {
    state.mode = 'play';
    state.audio?.setDuck(false);
    state.audio?.setAmbient(true);
    showOnly(['hud']);
    applyScene();
    updateHud();
  } else {
    openTitle();
  }
}

function shortestAngle(a) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
function hasPointerKey(key) {
  for (const rec of activePointers.values()) if (rec.key === key) return true;
  return false;
}

// v1.14 third-person input: fixed left virtual joystick, right-hand drag look
// pad and hold-to-sprint. Every pointer is tracked by pointerId so a thumb on
// the stick and a finger dragging the view never steal each other's gesture.
const JOY_RADIUS = 36;
const JOY_DEAD = 0.14;
const LOOK_YAW_MAX = 0.62;
const LOOK_PITCH_MIN = -0.22;
const LOOK_PITCH_MAX = 0.26;
function clampLook() {
  const l = state.look;
  l.tYaw = clamp(l.tYaw, -LOOK_YAW_MAX, LOOK_YAW_MAX);
  l.tPitch = clamp(l.tPitch, LOOK_PITCH_MIN, LOOK_PITCH_MAX);
}
function resetJoystick() {
  const p = state.player; if (!p) return;
  if (p.joy.id !== null) { try { $('joystick')?.releasePointerCapture?.(p.joy.id); } catch { /* best-effort */ } }
  p.joy.x = 0; p.joy.y = 0; p.joy.mag = 0; p.joy.id = null; p.joy.active = false;
  $('joystick')?.classList.remove('active');
  const knob = $('btnForward');
  if (knob) { knob.classList.remove('down'); knob.style.transform = ''; }
}
function endLookDrag() {
  const l = state.look; if (!l) return;
  if (l.id !== null) { try { $('lookPad')?.releasePointerCapture?.(l.id); } catch { /* best-effort */ } }
  l.id = null; l.active = false;
  $('lookPad')?.classList.remove('active');
}
function initJoystick() {
  const joy = $('joystick'), knob = $('btnForward'); if (!joy || !knob) return;
  const apply = (e) => {
    const p = state.player; if (!p) return;
    const r = joy.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    const k = len > JOY_RADIUS ? JOY_RADIUS / len : 1;
    const kx = dx * k, ky = dy * k;
    knob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;
    const nx = kx / JOY_RADIUS, ny = -ky / JOY_RADIUS; // +y = forward (push up)
    const raw = Math.min(1, Math.hypot(nx, ny));
    if (raw < JOY_DEAD) {
      p.joy.x = 0; p.joy.y = 0; p.joy.mag = 0;
      knob.classList.remove('down');
      return;
    }
    const mag = Math.min(1, (raw - JOY_DEAD) / (1 - JOY_DEAD));
    const inv = 1 / raw;
    p.joy.x = nx * inv * mag; p.joy.y = ny * inv * mag; p.joy.mag = mag;
    knob.classList.toggle('down', p.joy.y > 0.02);
  };
  const down = (e) => {
    if (state.mode !== 'play' || state.cameraMode !== 'third' || state.workOpen) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (state.player.joy.id !== null) return;
    e.preventDefault();
    state.player.joy.id = e.pointerId; state.player.joy.active = true;
    joy.classList.add('active');
    try { joy.setPointerCapture(e.pointerId); } catch { /* best-effort */ }
    apply(e);
  };
  const move = (e) => { if (state.player.joy.id !== e.pointerId) return; e.preventDefault(); apply(e); };
  const up = (e) => { if (state.player.joy.id !== e.pointerId) return; resetJoystick(); };
  joy.addEventListener('pointerdown', down);
  joy.addEventListener('pointermove', move);
  joy.addEventListener('pointerup', up);
  joy.addEventListener('pointercancel', up);
  joy.addEventListener('contextmenu', (e) => e.preventDefault());
}
function initLookPad() {
  const pad = $('lookPad'); if (!pad) return;
  pad.addEventListener('pointerdown', (e) => {
    const l = state.look;
    if (state.mode !== 'play' || state.cameraMode !== 'third' || state.workOpen || l.id !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    l.id = e.pointerId; l.active = true; l.lastX = e.clientX; l.lastY = e.clientY;
    pad.classList.add('active');
    try { pad.setPointerCapture(e.pointerId); } catch { /* best-effort */ }
  });
  pad.addEventListener('pointermove', (e) => {
    const l = state.look; if (l.id !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - l.lastX, dy = e.clientY - l.lastY;
    l.lastX = e.clientX; l.lastY = e.clientY;
    l.tYaw -= dx * 0.0034;
    l.tPitch -= dy * 0.0022;
    clampLook();
  });
  const up = (e) => { if (state.look.id !== e.pointerId) return; endLookDrag(); };
  pad.addEventListener('pointerup', up);
  pad.addEventListener('pointercancel', up);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
}

function releaseAllInputs() {
  for (const [id, rec] of [...activePointers]) {
    try { if (rec.el.hasPointerCapture?.(id)) rec.el.releasePointerCapture(id); } catch { /* already released */ }
    rec.el.classList.remove('down');
  }
  activePointers.clear();
  if (state.player) {
    const k = state.player.keys;
    k.up = false; k.down = false; k.left = false; k.right = false; k.sprint = false;
  }
  resetJoystick();
  endLookDrag();
  $('btnSprint')?.classList.remove('down');
}

function bindUI() {
  $('btnStart').addEventListener('click', () => { if (readSave()) resumeRun(); else startRun(); });
  $('btnNewRun').addEventListener('click', () => { clearSave(); startRun(); });
  // v1.11: optional preparation / sea log / bag / event reaction. Opt-in only:
  // #btnStart keeps its original one-tap landing behaviour.
  $('btnPrepare')?.addEventListener('click', openPrepare);
  $('btnMeta')?.addEventListener('click', openProfile);
  $('btnPrepClose')?.addEventListener('click', closePrepare);
  // v1.13: gallery roster department tabs + roster-page jump to 3D lineup.
  $('crewDeptTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-crew]'); if (b) setGalleryCrew(b.dataset.crew);
  });
  $('rosterList')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-roster-view]'); if (b) openRosterGallery(b.dataset.rosterView);
  });
  $('btnPrepStart')?.addEventListener('click', startFromPrepare);
  $('btnPrepClear')?.addEventListener('click', clearPrepLoadout);
  $('prepare')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-prep]')) { closePrepare(); return; }
    const seed = e.target.closest('[data-seed]'); if (seed) { selectPrepSeed(seed.dataset.seed); return; }
    const item = e.target.closest('[data-prep]'); if (item) togglePrepItem(item.dataset.prep);
  });
  $('btnProfileClose')?.addEventListener('click', closeProfile);
  $('profileTabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-ptab]'); if (tab) setProfileTab(tab.dataset.ptab);
  });
  $('profile')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-profile]')) { closeProfile(); return; }
    const prac = e.target.closest('[data-practice]'); if (prac) startPractice(prac.dataset.practice);
  });
  $('btnBag')?.addEventListener('click', openBag);
  $('bagSheet')?.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-bag]')) { closeBag(); return; }
    const use = e.target.closest('[data-use]'); if (use) useBagItem(use.dataset.use);
  });
  $('btnEventReact')?.addEventListener('click', reactEvent);
  $('btnHowto').addEventListener('click', openHowto);
  $('btnMenuHowto').addEventListener('click', openHowto);
  $('btnHowtoClose').addEventListener('click', closeHowto);
  document.querySelectorAll('[data-close-howto]').forEach((el) => el.addEventListener('click', closeHowto));
  $('btnModes').addEventListener('click', openModes);
  $('btnModesClose').addEventListener('click', closeModes);
  document.querySelectorAll('[data-close-modes]').forEach((el) => el.addEventListener('click', closeModes));
  $('btnModeCareer').addEventListener('click', () => { closeModes(); if (readSave()) resumeRun(); else startRun(); });
  $('btnGallery').addEventListener('click', () => openGallery('title'));
  $('btnGalleryBack').addEventListener('click', galleryBack);
  $('btnSkip').addEventListener('click', skipBeat);
  $('btnOpenTask').addEventListener('click', openWorkstation);
  $('btnWsClose').addEventListener('click', closeWorkstationToBridge);
  $('btnTaskDone').addEventListener('click', finishTask);
  $('btnCamera').addEventListener('click', cycleCamera);
  $('btnMenu').addEventListener('click', openSheet);
  $('btnRoles').addEventListener('click', openRoleBoard);
  $('btnMenuRoles').addEventListener('click', openRoleBoard);
  $('btnRoleClose').addEventListener('click', closeRoleBoard);
  $('roleBoard').addEventListener('click', (e) => { if (e.target === $('roleBoard')) closeRoleBoard(); });
  $('btnMenuGallery').addEventListener('click', () => openGallery('play'));
  $('btnCycleCameraSheet').addEventListener('click', () => { closeSheet(); cycleCamera(); });
  $('btnRestartRun').addEventListener('click', () => { closeSheet(); startRun(); });
  $('btnPauseTitle').addEventListener('click', () => { closeSheet(); openTitle(); });
  $('btnFullscreen').addEventListener('click', () => { closeSheet(); enterLandscapeFullscreen(); });
  $('btnRotateContinue').addEventListener('click', () => {
    state.portraitGateDismissed = true;
    updateOrientationMode();
    state.lastTime = performance.now() / 1000;
  });
  $('btnSaveLog').addEventListener('click', saveLogCard);
  $('btnRunAgain').addEventListener('click', startRun);
  $('btnToTitle').addEventListener('click', openTitle);
  document.querySelectorAll('[data-close-sheet]').forEach((el) => el.addEventListener('click', closeSheet));
  $('galleryTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (btn) setGalleryTab(btn.dataset.tab);
  });
  $('characterActions').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-rig]');
    if (btn) setGalleryRig(btn.dataset.rig);
  });
  const hold = (el, key) => {
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      activePointers.set(e.pointerId, { el, key });
      el.classList.add('down');
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer capture is best-effort */ }
    };
    const up = (e) => {
      const rec = activePointers.get(e.pointerId);
      if (!rec || rec.el !== el) return;
      activePointers.delete(e.pointerId);
      el.classList.toggle('down', hasPointerKey(key));
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  };
  initJoystick();
  initLookPad();
  hold($('btnSprint'), 'sprint');
  window.addEventListener('keydown', (e) => {
    if (state.mode === 'play' && state.cameraMode === 'third' && !state.workOpen) {
      const k = state.player.keys;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { k.up = true; e.preventDefault(); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { k.down = true; e.preventDefault(); }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { k.left = true; e.preventDefault(); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { k.right = true; e.preventDefault(); }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { k.sprint = true; e.preventDefault(); }
    }
    if (e.code === 'KeyC' && state.mode === 'play') cycleCamera();
    if (e.code === 'KeyH' && !state.workOpen) {
      if ($('howto').classList.contains('hidden')) openHowto(); else closeHowto();
    }
    if (e.code === 'KeyM' && state.mode === 'title' && !state.workOpen) {
      if ($('modeSelect').classList.contains('hidden')) openModes(); else closeModes();
    }
    if (e.code === 'Escape') {
      if (!$('profile').classList.contains('hidden')) { closeProfile(); return; }
      if (!$('prepare').classList.contains('hidden')) { closePrepare(); return; }
      if (!$('bagSheet').classList.contains('hidden')) { closeBag(); return; }
      if (!$('modeSelect').classList.contains('hidden')) { closeModes(); return; }
      if (!$('howto').classList.contains('hidden')) { closeHowto(); return; }
      if (state.mode === 'play') {
        if (state.workOpen) closeWorkstationToBridge();
        else if (!$('roleBoard').classList.contains('hidden')) closeRoleBoard();
        else if ($('menuSheet').classList.contains('hidden')) openSheet(); else closeSheet();
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = state.player?.keys; if (!k) return;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') k.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') k.down = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') k.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') k.right = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') k.sprint = false;
  });
  window.addEventListener('blur', releaseAllInputs);
  document.addEventListener('visibilitychange', () => {
    state.lastTime = performance.now() / 1000;
    if (document.hidden) {
      releaseAllInputs();
      saveCheckpoint();
    } else if (state.mode === 'play' && state.session && !state.session.finished && !state.workOpen && $('roleBoard').classList.contains('hidden') && $('bagSheet').classList.contains('hidden')) {
      // Returning from background never fast-forwards the shift: pause behind the menu sheet.
      openSheet();
    }
  });
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function updatePlay(dt) {
  const session = state.session;
  if (!session) return;
  if (session.finished) {
    updateHud();
    return;
  }
  const sheetOpen = !$('menuSheet').classList.contains('hidden') || !$('roleBoard').classList.contains('hidden') || !$('howto').classList.contains('hidden') || !$('modeSelect').classList.contains('hidden') || !$('bagSheet')?.classList.contains('hidden');
  if (sheetOpen) {
    state._liveParams = { pointerMoving: false, alert: session.hidden.alert, stageRigMode: undefined };
    return;
  }
  const p = state.player;
  const isThird = session.scene === 'bridge' && state.cameraMode === 'third';
  let moving = false;
  let sprinting = false;
  if (isThird) {
    // v1.14: free walk is allowed while the work alert is pending — the player
    // still has to enter the workstation and finish the hands-on gesture.
    const k = p.keys;
    // Analog stick magnitude + digital keyboard axes (keyboard wins if held).
    let ix = p.joy.x, iy = p.joy.y;
    const kx = (k.right ? 1 : 0) - (k.left ? 1 : 0);
    const ky = (k.up ? 1 : 0) - (k.down ? 1 : 0);
    if (kx || ky) { const kl = Math.hypot(kx, ky); ix = kx / kl; iy = ky / kl; }
    let mag = Math.min(1, Math.hypot(ix, iy));
    if (mag < 0.02) { ix = 0; iy = 0; mag = 0; }
    sprinting = !!(k.sprint || hasPointerKey('sprint')) && mag > 0.05;
    const maxSpeed = sprinting ? 1.72 : 1.08;
    const targetSpeed = maxSpeed * mag;
    const tvx = mag > 0 ? (ix / mag) * targetSpeed : 0;
    const tvy = mag > 0 ? (iy / mag) * targetSpeed : 0;
    // Velocity smoothing: responsive start, short glide on release.
    const a = 1 - Math.exp(-dt * (mag > 0 ? 9.5 : 12.5));
    p.vx += (tvx - p.vx) * a;
    p.vy += (tvy - p.vy) * a;
    if (mag === 0 && Math.hypot(p.vx, p.vy) < 0.025) { p.vx = 0; p.vy = 0; }
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    if (nx < -0.55 || nx > 0.55) p.vx = 0;
    if (ny < -0.12 || ny > 0.82) p.vy = 0;
    p.x = clamp(nx, -0.55, 0.55);
    p.y = clamp(ny, -0.12, 0.82);
    p.speed = Math.hypot(p.vx, p.vy);
    if (mag > 0.05) p.targetYaw = Math.atan2(-ix, iy);
    const diff = shortestAngle(p.targetYaw - p.yaw);
    p.yaw += diff * Math.min(1, dt * 14);
    moving = p.speed > 0.12;
    if (moving) {
      p.bobPhase += p.speed * dt * 5.2;
      p.stepDist += p.speed * dt;
      const stride = sprinting ? 0.82 : 0.62;
      if (p.stepDist >= stride) {
        p.stepDist -= stride;
        p.stepAlt = -p.stepAlt;
        state.audio?.sfx('step', { pitch: sprinting ? 6 : 0 });
        try { navigator.vibrate?.(sprinting ? 10 : 5); } catch { /* optional haptics */ }
      }
    } else {
      p.stepDist = Math.min(p.stepDist, 0.4);
    }
    state.stage.setLookOffset(state.look.tYaw, state.look.tPitch);
  } else {
    const k = p.keys;
    k.up = false; k.down = false; k.left = false; k.right = false; k.sprint = false;
    p.vx = 0; p.vy = 0; p.speed = 0;
  }
  if (session.beatIndex !== state.lastBeat) {
    state.lastBeat = session.beatIndex;
    applyScene();
  }
  const sceneNow = session.scene;
  if (sceneNow !== state.lastScene) applyScene();
  session.tick(dt);
  if (session.beatIndex !== state.lastBeat || session.scene !== state.lastScene) {
    state.lastBeat = session.beatIndex;
    applyScene();
  }
  syncAlert();
  updateHud();
  state._liveParams = {
    pointerMoving: moving,
    alert: session.hidden.alert,
    stageRigMode: undefined,
    camBob: isThird ? Math.min(1.5, p.speed / 1.08) : 0,
    camPhase: p.bobPhase,
    sprinting,
  };
  if (isThird) state.stage.setCharacterY(p.y, p.yaw, p.x);
  // Dial targets follow live state values instead of decorative random noise.
  state.stage.setDialTargets([
    -0.72 + (session.stats.seasick / 100) * 0.5,
    0.15 + (session.stats.fatigue / 100) * 0.75,
    (session.stats.seasick / 100 - 0.45) * 1.25,
    -0.5 + (session.hidden.hull / 130) * 0.78,
  ]);
}

function updateGallery(dt) {
  const g = state.galleryRig;
  if (state.galleryTab === 'character') {
    // v1.13 department roster lineup: static 3D posts with micro-motions; the
    // walking intern rig is hidden so it never overlaps the lineup.
    if (state.galleryCrew !== 'core') {
      state.stage.rig.root.visible = false;
      state._liveParams = { stageRigMode: 'idle' };
      state.stage.setDialTargets([0.18 + Math.sin(performance.now() / 1200) * 0.15, 0.32, -0.22, -0.35]);
      return;
    }
    let displayedMode = g.mode;
    if (g.mode === 'idle') {
      displayedMode = 'idle';
    } else {
      if (g.pause > 0) {
        g.pause -= dt;
        displayedMode = 'idle';
      } else {
        displayedMode = g.mode;
        g.x += g.dir * (g.mode === 'carry' ? 0.87 : 1.02) * dt;
        if (g.x >= 1.15) {
          g.x = 1.15; g.dir = -1; g.targetYaw = Math.PI / 2; g.pause = 0.28;
        } else if (g.x <= -1.15) {
          g.x = -1.15; g.dir = 1; g.targetYaw = -Math.PI / 2; g.pause = 0.28;
        }
      }
    }
    const diff = shortestAngle(g.targetYaw - g.currentYaw);
    g.currentYaw += diff * Math.min(1, dt * 14);
    state.stage.rig.root.position.set(g.x, 0, state.stage.stageBaseZ);
    state.stage.rig.root.rotation.set(0, 0, g.currentYaw);
    state.stage.rig.root.visible = true;
    state._liveParams = { stageRigMode: displayedMode };
    state.stage.setDialTargets([0.18 + Math.sin(performance.now() / 1200) * 0.15, 0.32, -0.22, -0.35]);
  } else {
    state._liveParams = {};
    state.stage.setDialTargets([-0.45, 0.25, 0.15, -0.3]);
  }
}

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = clamp(now - state.lastTime, 0, 0.05);
  state.lastTime = now;
  // A portrait phone with rotation lock gets a clear rotate prompt; while it
  // is up the simulation is frozen rather than running unseen behind it.
  if (!$('rotateGate').classList.contains('hidden')) {
    requestAnimationFrame(frame);
    return;
  }
  try {
    if (state.mode === 'play') {
      if (state.workOpen) {
        if (state.workEngine) {
          state.workEngine.update(dt, now);
          refreshActionUI();
        }
        state._liveParams = { pointerMoving: false, alert: state.session?.hidden.alert ?? 0, stageRigMode: undefined };
      } else {
        updatePlay(dt);
      }
    }
    else if (state.mode === 'gallery') updateGallery(dt);
    if (state.mode === 'play' && state.session && state.stage) state.stage.setCrewBeat(state.session.beat.id);
    const params = state.mode === 'play' ? { ...(state._liveParams || {}), pointerMoving: (state.session && state.session.scene === 'bridge' && state.cameraMode === 'third' && state._liveParams?.pointerMoving) } : { ...(state._liveParams || {}) };
    // The workstation covers the 3D view in this P0 slice; keep the frozen
    // Three frame behind it instead of burning GPU on an invisible render.
    if (state.stage && !state.workOpen) state.stage.update(dt, now, params);
    updateCrewLabels();
    updateGalleryCrewLabels();
    updateWorkCrewLabels();
  } catch (err) {
    console.error(err);
    fatal(`运行错误：${err.message}`);
    return;
  }
  requestAnimationFrame(frame);
}

// Expose a small deterministic surface for browser smoke tests and the team.
window.__poachuan = {
  state, startRun, resumeRun, openTitle, openGallery, setGalleryTab, setGalleryCrew, openRosterGallery, setGalleryRig, skipBeat,
  cycleCamera, drawLogCard, releaseAllInputs, enterLandscapeFullscreen,
  openWorkstation, closeWorkstationToBridge, finishTask, openSheet, closeSheet,
  openHowto, closeHowto, openModes, closeModes, saveCheckpoint, clearSave, readSave,
  TASKS, RIG, LIMITS,
  // v1.11: prep / event / bag / profile surface for tests and tooling.
  openPrepare, closePrepare, togglePrepItem, selectPrepSeed, clearPrepLoadout, startFromPrepare,
  openBag, closeBag, useBagItem, reactEvent,
  openProfile, closeProfile, setProfileTab, renderRoster, startPractice, readProfile, readPrep, recordRun,
  LOADOUT_BUDGET, LOADOUT_ITEMS, VOYAGE_SEEDS, ACHIEVEMENTS, PRACTICE_TASKS,
  ROSTER, DEPARTMENTS, rosterByDept, rankById, crewNameForRank, cardsForRank, rosterStats,
};

boot();
