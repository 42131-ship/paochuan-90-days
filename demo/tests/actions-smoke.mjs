// End-to-end hands-on actions test: every beat is completed with REAL touch
// gestures (not button options) on the Canvas2D workstation.
// Start the demo HTTP server first. Optional: CDP_PORT, EDGE_PATH, DEMO_URL.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.join(ROOT, 'demo', '.artifacts');
fs.mkdirSync(SHOTS, { recursive: true });
const DEMO_URL = process.env.DEMO_URL || 'http://127.0.0.1:8765/';
const PORT = Number(process.env.CDP_PORT || 9342);
const profile = path.join(SHOTS, 'actions-smoke-profile-' + Date.now());
const edge = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new',
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--window-size=880,430', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {} await sleep(150); }
const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result); return; }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') logs.push('[console.error] ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
  if (msg.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') logs.push(`[log.error] ${msg.params.entry.text} ${msg.params.entry.url || ''}`);
};
function send(method, params = {}) { const id = ++seq; return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); }); }
async function evalJS(expression) { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }
async function waitFor(expr, timeout = 15000) { const t = Date.now(); while (Date.now() - t < timeout) { if (await evalJS(expr).catch(() => false)) return true; await sleep(65); } return false; }
async function rect(selector) { return evalJS(`(() => { const e=document.querySelector(${JSON.stringify(selector)}); if(!e) return null; const b=e.getBoundingClientRect(); return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height}; })()`); }
async function realClick(selector) {
  const b = await rect(selector);
  if (!b) throw new Error('realClick: missing ' + selector);
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const inside = await evalJS(`(() => { const e=document.elementFromPoint(${x},${y}); return !!(e && e.closest(${JSON.stringify(selector)})); })()`);
  if (!inside) throw new Error('realClick: target covered ' + selector);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(90);
}
let rectCanvas = null;
// v1.17 full-bleed POV canvas uses CSS object-fit: cover; map logical 960x540 → screen with cover crop.
const map = (x, y) => {
  const sc = Math.max(rectCanvas.width / 960, rectCanvas.height / 540) || 1;
  return {
    x: rectCanvas.left + (rectCanvas.width - 960 * sc) / 2 + x * sc,
    y: rectCanvas.top + (rectCanvas.height - 540 * sc) / 2 + y * sc,
  };
};
async function touch(type, pts) { await send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 6, radiusY: 6, force: 1 })) }); }
const results = [];
const check = (name, cond, extra = '') => { results.push({ name, pass: !!cond, extra }); console.log(cond ? 'PASS' : 'FAIL', name, extra); };

async function openTask() {
  const active = await evalJS("window.__poachuan.state.session.taskActive");
  if (!active) await evalJS("window.__poachuan.skipBeat()");
  await waitFor("window.__poachuan.state.session.taskActive && !document.getElementById('alertRail').classList.contains('hidden')", 6000);
  await realClick('#btnOpenTask');
  await waitFor("window.__poachuan.state.workOpen && !document.getElementById('workstation').classList.contains('hidden')", 5000);
  await sleep(180);
  const visibleCanvas = await evalJS("document.querySelector('.ws-stage canvas:not(.hidden)').id");
  rectCanvas = await rect(visibleCanvas === 'action3dCanvas' ? '#action3dCanvas' : '#actionCanvas');
}
async function wheel(capture, label) {
  const s = await evalJS("(()=>{const e=window.__poachuan.state.workEngine;const s=e.state;const c=s.centerScreen||s.center;return {cx:c.sx??c.x,cy:c.sy??c.y,r:s.radiusPx||s.radius,turns:s.turns||s.targetTurns,is3d:e===window.__poachuan.state.work3d}})()");
  const a0 = -Math.PI / 2;
  const r = s.r * (s.is3d ? 0.92 : 1);
  await touch('touchStart', [map(s.cx + Math.cos(a0) * r, s.cy + Math.sin(a0) * r)]); await sleep(30);
  // One tiny counter-clockwise nudge: real reverse drag should play the low reverse sound and add waste.
  await touch('touchMove', [map(s.cx + Math.cos(a0 - 0.05) * r, s.cy + Math.sin(a0 - 0.05) * r)]); await sleep(20);
  const step = s.is3d ? 0.48 : 0.62; // below Work3D's 0.8 rad teleport guard
  const n = Math.ceil(s.turns * Math.PI * 2 / step);
  for (let i = 1; i <= n; i++) { const a = a0 + i * step; await touch('touchMove', [map(s.cx + Math.cos(a) * r, s.cy + Math.sin(a) * r)]); if (s.is3d) await sleep(16); }
  await touch('touchEnd', []);
  const ok = await waitFor("window.__poachuan.state.workEngine.completed", 3500);
  if (!ok) console.log('wheel not complete', await evalJS("({rot:window.__poachuan.state.workEngine.state.rotation,waste:window.__poachuan.state.workEngine.state.waste,grabbing:window.__poachuan.state.workEngine.state.grabbing})"));
  return ok;
}
async function stamp() {
  // Sculta 3D handover desk: press the resting brass stamp on the desk plane
  // (projected home anchor), drag across the tilted logbook page, release on
  // the signature-line seal target. All points come from the live camera.
  const s = await evalJS("(()=>{const s=window.__poachuan.state.work3d.state;return {sx:s.homeScreen.sx,sy:s.homeScreen.sy,tx:s.targetScreen.sx,ty:s.targetScreen.sy}})()");
  await touch('touchStart', [map(s.sx, s.sy)]); await sleep(50);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', [map(s.sx + (s.tx - s.sx) * i / 6, s.sy + (s.ty - s.sy) * i / 6)]); await sleep(18); }
  await sleep(90); await touch('touchEnd', []);
  return waitFor("window.__poachuan.state.work3d.completed", 6000);
}
async function hold() {
  const h = await evalJS("(()=>{const s=window.__poachuan.state.workEngine.state;if(s.handleScreen)return {x:s.handleScreen.sx,y:s.handleScreen.sy};if(s.wheelScreen)return {x:s.wheelScreen.sx,y:s.wheelScreen.sy};if(s.ringScreen)return {x:s.ringScreen.sx,y:s.ringScreen.sy};const h=s.hit;return {x:h.x,y:h.y}})()");
  await touch('touchStart', [map(h.x, h.y)]);
  const ok = await waitFor("window.__poachuan.state.workEngine.completed", 30000);
  await touch('touchEnd', []);
  return ok;
}
async function lash() {
  // Sculta 3D lashing: targets are camera-projected points of the 3D rings /
  // ratchet on the interaction plane. Touch is still real CDP touch.
  const T = await evalJS("(()=>{const s=window.__poachuan.state.work3d.state;return {start:s.startScreen,cps:s.checkpoints.map(c=>({x:c.sx,y:c.sy})),tp:s.tensionPoints,hs:s.handleScreen};})()");
  await touch('touchStart', [map(T.start.sx, T.start.sy)]); await sleep(50);
  for (const p of T.cps) { await touch('touchMove', [map(p.x, p.y)]); await sleep(60); }
  await touch('touchEnd', []); await sleep(130);
  await touch('touchStart', [map(T.hs.sx, T.hs.sy)]); await sleep(50);
  for (const p of [T.tp.right, T.tp.left, T.tp.right, T.tp.left, T.tp.right]) { await touch('touchMove', [map(p.sx, p.sy)]); await sleep(70); }
  await touch('touchEnd', []);
  return waitFor("window.__poachuan.state.work3d.completed", 4000);
}
async function panelPoint(px, py) {
  const q = await evalJS(`window.__poachuan.state.work3d.projectPanelToScreen(${px}, ${py})`);
  return map(q.sx, q.sy);
}
async function sweepPanel(rows, x0, x1) {
  let dir = 1;
  await touch('touchStart', [await panelPoint(x0, rows[0])]); await sleep(20);
  for (let r = 0; r < rows.length; r++) {
    const y = rows[r]; const endX = dir > 0 ? x1 : x0;
    await touch('touchMove', [await panelPoint(endX, y)]); await sleep(12);
    if (r < rows.length - 1) { await touch('touchMove', [await panelPoint(endX, rows[r + 1])]); await sleep(12); }
    dir *= -1;
  }
  await touch('touchMove', [await panelPoint(dir > 0 ? x0 : x1, rows[rows.length - 1])]); await sleep(12);
  await touch('touchEnd', []); await sleep(130);
}
async function maintenance() {
  // Sculta 3D panel: gestures hit the real front face via ray/plane, canvas px
  // 1024×512 maps to the Sculta mesh UVs. First real wire-brush sweep:
  await sweepPanel([110, 170, 230, 290, 350, 410], 65, 959);
  let st = await evalJS("({stage:window.__poachuan.state.work3d.state.stage,rc:window.__poachuan.state.work3d.state.rustCleared,rt:window.__poachuan.state.work3d.state.rustTotal,waste:window.__poachuan.state.work3d.state.wastedScrub})");
  if (st.stage === 'rust') { await sweepPanel([110, 170, 230, 290, 350, 410], 110, 920); }
  const rustDone = await waitFor("window.__poachuan.state.work3d.state.stage === 'paint'", 2500);
  if (!rustDone) console.log('rust stage not finished', await evalJS("({stage:window.__poachuan.state.work3d.state.stage,rc:window.__poachuan.state.work3d.state.rustCleared,rt:window.__poachuan.state.work3d.state.rustTotal,waste:window.__poachuan.state.work3d.state.wastedScrub})"));
  await sleep(160);
  // Then the real paint-brush sweep over the same Sculta panel:
  await sweepPanel([88, 148, 208, 268, 328, 388, 448], 65, 959);
  st = await evalJS("({stage:window.__poachuan.state.work3d.state.stage,pc:window.__poachuan.state.work3d.state.paintCleared,pt:window.__poachuan.state.work3d.state.paintTotal,over:window.__poachuan.state.work3d.state.overspray,waste:window.__poachuan.state.work3d.state.wastedScrub,completed:window.__poachuan.state.work3d.completed,quality:window.__poachuan.state.work3d.quality})");
  if (!st.completed) { await sleep(160); await sweepPanel([102, 160, 220, 280, 340, 400, 452], 110, 920); }
  return waitFor("window.__poachuan.state.work3d.completed", 3000);
}

try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url: DEMO_URL + '?actions=' + Date.now() });
  await waitFor("window.__poachuan && window.__poachuan.state.mode === 'title'", 25000);
  await realClick('#btnStart');
  await sleep(200);
  // v1.16: a fresh voyage wakes up in the first-person crew cabin; push the door before the watch starts.
  const cabinStart = await evalJS("window.__poachuan.state.mode === 'play' && window.__poachuan.state.cabinIntro === true && window.__poachuan.state.stage.view === 'cabin-first' && !document.getElementById('cabinIntro').classList.contains('hidden') && window.__poachuan.state.session.beatElapsed === 0");
  check('fresh run opens first-person inside own crew cabin, shift timer paused until leaving', cabinStart);
  await realClick('#btnLeaveCabin');
  await waitFor("window.__poachuan.state.cabinIntro === false && window.__poachuan.state.stage.view === 'bridge'", 3000);
  await sleep(150);
  // ---- v0.6: WebAudio unlocks on the first real gesture and drives all 8 work actions ----
  await waitFor("window.__poachuan.state.audio && window.__poachuan.state.audio.isRunning && window.__poachuan.state.audio.ambientActive", 3500);
  const so = await evalJS("(()=>{const a=window.__poachuan.state.audio;return {supported:a.supported,unlocked:a.unlocked,running:a.isRunning,ambient:a.ambientActive,total:a.totalVoices,aria:document.getElementById('btnSound').getAttribute('aria-pressed'),text:document.getElementById('btnSound').textContent,ui:a.sfxCounts.ui||0};})()");
  check('first gesture unlocks WebAudio; ambient bed starts; HUD sound button shows on', so.supported && so.unlocked && so.running && so.ambient && so.total >= 1 && so.aria === 'false' && so.text === '🔊' && so.ui >= 1, JSON.stringify(so));
  await realClick('#btnSound'); await sleep(120);
  const mutedState = await evalJS("(()=>{const a=window.__poachuan.state.audio;const before=a.totalVoices;a.sfx('ui');return {muted:a.muted,gain:a.master.gain.value,aria:document.getElementById('btnSound').getAttribute('aria-pressed'),text:document.getElementById('btnSound').textContent,before,after:a.totalVoices,mutedEvents:a.mutedEvents,ambient:a.ambientActive,loops:a.activeLoops(),stored:localStorage.getItem('pc90-muted-v1')};})()");
  check('HUD mute button silences master gain, blocks new voices, stops ambient, persists to localStorage and updates aria', mutedState.muted && Math.abs(mutedState.gain) < 1e-6 && mutedState.aria === 'true' && mutedState.text === '🔇' && mutedState.after === mutedState.before && mutedState.mutedEvents >= 1 && mutedState.ambient === false && mutedState.loops === 0 && mutedState.stored === '1', JSON.stringify(mutedState));
  await realClick('#btnSound'); await sleep(260);
  const unm = await evalJS("(()=>{const a=window.__poachuan.state.audio;return {muted:a.muted,gain:a.master.gain.value,aria:document.getElementById('btnSound').getAttribute('aria-pressed'),text:document.getElementById('btnSound').textContent,ambient:a.ambientActive,stored:localStorage.getItem('pc90-muted-v1')};})()");
  check('second tap unmutes, restores master gain/ambient and clears persisted flag', !unm.muted && unm.gain > 0.5 && unm.aria === 'false' && unm.text === '🔊' && unm.ambient === true && unm.stored === '0', JSON.stringify(unm));
  await realClick('#btnRoles'); await sleep(260);
  const board = await evalJS("(()=>{const b=document.getElementById('roleBoard');const sh=b.querySelector('.role-board-shell');const cards=[...document.querySelectorAll('#roleBoardGrid .role-card')];return {visible:!b.classList.contains('hidden'),cards:cards.length,roles:cards.map(c=>c.dataset.role),names:cards.map(c=>c.querySelector('h3').innerText.replace(/\\s+/g,' ')),scrollH:sh.scrollHeight,clientH:sh.clientHeight,overflow:getComputedStyle(sh).overflowY,tabs:!!b.querySelector('#roleBoardTabs'),footer:!!b.querySelector('.role-board-foot'),now:document.getElementById('roleBoardNow').textContent,duties:cards.every(c=>c.querySelectorAll('.role-block ul li').length>=2 && c.querySelector('.role-block.authority p')?.textContent.length>8)};})()");
  const rosterIds = await evalJS("window.__poachuan.ROSTER.map(r=>r.id)");
  check('HUD duty board lists all 19 roster posts with duties/authority, live roster line, and scrolls in landscape', board.visible && board.cards === 19 && JSON.stringify(board.roles) === JSON.stringify(rosterIds) && board.names.every(Boolean) && board.duties && board.tabs && board.overflow === 'auto' && board.scrollH >= board.clientH - 1 && board.footer && board.now.includes('值守') && board.now.includes('老轨 机舱值班') && board.now.includes('老周 甲板 · 带班绑扎') && board.now.includes('阿岚 甲板 · 搭手作业'), JSON.stringify({ cards: board.cards, scroll: [board.scrollH, board.clientH], overflow: board.overflow }));
  await realClick('#roleBoardTabs [data-rbdept="engine"]'); await sleep(140);
  const bEngine = await evalJS("({cards:document.querySelectorAll('#roleBoardGrid .role-card').length,depts:[...document.querySelectorAll('#roleBoardGrid .role-card')].map(c=>c.dataset.dept),count:document.getElementById('roleBoardCount').textContent})");
  await realClick('#roleBoardTabs [data-rbdept="catering"]'); await sleep(140);
  const bCatering = await evalJS("({cards:document.querySelectorAll('#roleBoardGrid .role-card').length,depts:[...document.querySelectorAll('#roleBoardGrid .role-card')].map(c=>c.dataset.dept)})");
  await realClick('#roleBoardTabs [data-rbdept="all"]'); await sleep(140);
  const bAll = await evalJS("document.querySelectorAll('#roleBoardGrid .role-card').length");
  check('duty board department tabs filter 19 -> engine 7 -> catering 2 -> all 19', bEngine.cards === 7 && bEngine.depts.every(d=>d==='engine') && /7 \/ 19/.test(bEngine.count) && bCatering.cards === 2 && bCatering.depts.every(d=>d==='catering') && bAll === 19, JSON.stringify({ bEngine: bEngine.cards, bCatering: bCatering.cards, bAll }));
  await realClick('#btnRoleClose'); await sleep(160);
  const boardClosed = await evalJS("document.getElementById('roleBoard').classList.contains('hidden')");
  check('duty board closes cleanly', boardClosed);
  await waitFor("window.__poachuan.state.stage.crewBeat === 'shift1' && document.querySelectorAll('.crew-tag:not(.hidden)').length === 2", 4000);
  const bridgeCrew = await evalJS("(()=>{const p=window.__poachuan;const st=p.state.stage;const tags=[...document.querySelectorAll('.crew-tag:not(.hidden)')].map(e=>({role:e.dataset.role,name:e.querySelector('.crew-name')?.textContent,tag:e.querySelector('.crew-role')?.textContent,x:e.style.left,y:e.style.top}));const npc=st.npcs;return {tags,npcCount:npc.size,visible:[...npc.values()].filter(a=>a.root.visible).map(a=>a.roleId),allRigged:[...npc.values()].every(a=>a.rig&&a.rig.parts.char_head_skin&&a.rig.root.visible),caps:{captainVisor:!!npc.get('captain').rig.head.getObjectByName('npc_captain_visor'),engineerHelmet:!!npc.get('chiefEngineer').rig.head.getObjectByName('helmet-chiefEngineer'),bosunVest:!!npc.get('bosun').rig.torso.getObjectByName('npc_hi_vis_vest')}};})()");
  const bridgeTag = (r, n, t) => bridgeCrew.tags.some((x) => x.role === r && x.name === n && x.tag === t && parseFloat(x.x) > 0 && parseFloat(x.y) > 0);
  check('shift1 bridge shows only its on-watch master + chief mate (engineer in engine room; bosun/Arlan on cargo deck)', bridgeCrew.npcCount === 5 && bridgeCrew.allRigged && JSON.stringify([...bridgeCrew.visible].sort()) === JSON.stringify(['captain','chiefMate']) && bridgeTag('chiefMate','大副','甲板部负责人') && bridgeTag('captain','船长','全船总指挥') && !bridgeCrew.tags.some((x) => x.role === 'chiefEngineer') && bridgeCrew.caps.captainVisor && bridgeCrew.caps.engineerHelmet && bridgeCrew.caps.bosunVest, JSON.stringify(bridgeCrew));
  const kinds = ['lash_cargo', 'emergency_steer', 'handover_stamp', 'meal_pour', 'separator_valve', 'wash_face', 'rust_paint', 'port_horn'];
  const expectAssessment = [1, 2, 3, 3, 4, 4, 5, 6];
  const expectStats = [[51, 42, 73], [56, 45, 75], [58, 45, 77], [48, 43, 83], [53, 45, 84], [45, 44, 88], [53, 46, 91], [56, 47, 94]];
  const dutyExpect = {
    lash_cargo: ['岗位职责', '甲板部', '大副', '老周', '验收'],
    emergency_steer: ['岗位职责', '轮机部', '老轨', '验收'],
    handover_stamp: ['岗位职责', '甲板部', '阿岚', '大副', '验收'],
    meal_pour: ['个人休息', '非岗位', '考核'],
    separator_valve: ['岗位职责', '轮机部', '老轨', '验收'],
    wash_face: ['个人休息', '非岗位', '考核'],
    rust_paint: ['岗位职责', '甲板部', '老周', '大副', '验收'],
    port_horn: ['岗位职责', '驾驶台', '船长', '老轨', '验收'],
  };
  const dutyResults = [];
  const presenceByTask = {};
  let cargoCrew = null;
  const stationCrewByTask = {};
  const beatForTask = { lash_cargo: 'shift1', emergency_steer: 'storm', handover_stamp: 'handover', meal_pour: 'meal', separator_valve: 'shift3', wash_face: 'night4', rust_paint: 'dawn', port_horn: 'port' };
  const viewForTask = { lash_cargo: 'bridge', emergency_steer: 'bridge', handover_stamp: 'bridge', meal_pour: 'cabin', separator_valve: 'bridge', wash_face: 'corridor', rust_paint: 'corridor', port_horn: 'ship' };
  for (let i = 0; i < kinds.length; i++) {
    const task = kinds[i];
    const expectedBeat = beatForTask[task], expectedView = viewForTask[task];
    await waitFor(`(()=>{const p=window.__poachuan,s=p.state.session,st=p.state.stage;return !p.state.workOpen && s.beat.id==='${expectedBeat}' && st.view==='${expectedView}' && st.crewBeat==='${expectedBeat}';})()`, 5000);
    await sleep(240);
    const pres = await evalJS("(()=>{const st=window.__poachuan.state.stage;const tags=[...document.querySelectorAll('#crewLabels .crew-tag:not(.hidden)')].map(e=>({role:e.dataset.role,name:e.querySelector('.crew-name')?.textContent,tag:e.querySelector('.crew-role')?.textContent}));return {view:st.view,beat:st.crewBeat,visible:[...st.npcs.values()].filter(a=>a.root.visible).map(a=>a.roleId).sort(),tags,layerHidden:document.getElementById('crewLabels').classList.contains('hidden')};})()");
    presenceByTask[task] = pres;
    await openTask();
    if (['lash_cargo', 'emergency_steer', 'separator_valve', 'rust_paint', 'handover_stamp', 'meal_pour', 'wash_face', 'port_horn'].includes(task)) {
      await sleep(260);
      stationCrewByTask[task] = await evalJS("(()=>{const e=window.__poachuan.state.work3d;const tags=[...document.querySelectorAll('#workCrewLabels .crew-tag:not(.hidden)')].map(e=>({role:e.dataset.role,name:e.querySelector('.crew-name')?.textContent,tag:e.querySelector('.crew-role')?.textContent,x:e.style.left,y:e.style.top}));return {open:e.open,kind:e.state?.kind,variant:e.state?.variant,visible:e.workCrew.filter(w=>w.actor.root.visible).map(w=>w.roleId),tags,layerVisible:!document.getElementById('workCrewLabels').classList.contains('hidden')};})()");
      if (task === 'lash_cargo') cargoCrew = stationCrewByTask[task];
    }
    const meta = await evalJS("({taskId:window.__poachuan.state.session.currentTask.id,kind:window.__poachuan.state.workEngine.state.kind,variant:window.__poachuan.state.workEngine.state.variant,steps:document.querySelectorAll('#wsSteps li').length,options:document.querySelectorAll('.option-btn').length,title:document.getElementById('wsTitle').textContent,beforeActions:window.__poachuan.state.session.actions.length,beforeDone:window.__poachuan.state.workEngine.completed})");
    check(`task ${i + 1} ${task}: on-site workbench with 2 steps and zero option buttons`, meta.taskId === task && meta.steps === 2 && meta.options === 0 && meta.beforeActions === i && meta.beforeDone === false, JSON.stringify({ kind: meta.kind, variant: meta.variant, title: meta.title }));
    const duty = await evalJS("({alert:document.getElementById('alertDuty').innerText,ws:document.getElementById('wsDutyChain').innerText,coach:document.getElementById('wsCoachText').innerText})");
    const dutyText = `${duty.alert} ${duty.ws}`;
    const isPersonal = task === 'meal_pour' || task === 'wash_face';
    const dutyOk = dutyExpect[task].every((k) => dutyText.includes(k)) && (isPersonal ? (!dutyText.includes('→') && !dutyText.includes('验收')) : (dutyText.includes('派工') && dutyText.includes('→'))) && (task !== 'handover_stamp' || (/值班交接章/.test(duty.coach) && !/拿起船长章/.test(duty.coach)));
    dutyResults.push({ task, pass: dutyOk, ws: duty.ws.replace(/\\s+/g, ' ').slice(0, 90) });
    if (task === 'wash_face') {
      const corridor = presenceByTask.wash_face;
      const okC = corridor.view === 'corridor' && JSON.stringify(corridor.visible) === JSON.stringify(['ratedSeafarer']) && corridor.tags.length === 1 && corridor.tags.some((x) => x.role === 'ratedSeafarer' && x.name === '阿岚' && x.tag === '值班水手') && !corridor.tags.some((x) => x.role === 'bosun');
      dutyResults.push({ task: 'corridor-crew', pass: okC, detail: corridor });
    }
    let ok = false;
    if (task === 'lash_cargo') ok = await lash();
    else if (task === 'emergency_steer' || task === 'separator_valve') ok = await wheel();
    else if (task === 'handover_stamp') ok = await stamp();
    else if (task === 'meal_pour' || task === 'wash_face' || task === 'port_horn') ok = await hold();
    else if (task === 'rust_paint') ok = await maintenance();
    await sleep(180);
    const done = await evalJS("({completed:window.__poachuan.state.workEngine.completed,quality:window.__poachuan.state.workEngine.quality,actionDone:window.__poachuan.state.actionDone,percent:document.getElementById('wsPercent').textContent,hint:document.getElementById('wsLiveHint').textContent,actions:window.__poachuan.state.session.actions.length,beforeDone:window.__poachuan.state.actionDone})");
    check(`task ${i + 1} ${task}: real gesture completes it at 100%, graded good, NOT yet rewarded before collect`, ok && done.completed && done.quality === 'good' && done.actionDone === true && done.percent === '100%' && done.actions === i, `${done.hint}`);
    await realClick('#btnTaskDone');
    await waitFor(`window.__poachuan.state.session.actions.length === ${i + 1} && window.__poachuan.state.workOpen === false`, 6000);
    const after = await evalJS("(()=>{const s=window.__poachuan.state.session;return {actions:s.actions.length,assessment:s.assessment,fatigue:s.stats.fatigue,seasick:s.stats.seasick,sanity:s.stats.sanity,taskActive:s.taskActive,taskResolved:s.taskResolved,skip:document.getElementById('btnSkip').disabled,fatal:document.getElementById('fatal').textContent};})()");
    const exp = expectStats[i];
    check(`task ${i + 1} ${task}: collected result writes stats/assessment and unlocks skip`, after.actions === i + 1 && after.assessment === expectAssessment[i] && after.fatigue === exp[0] && after.seasick === exp[1] && after.sanity === exp[2] && after.taskActive === false && after.skip === false && after.fatal === '', JSON.stringify({ assessment: after.assessment, stats: [after.fatigue, after.seasick, after.sanity] }));
    await evalJS("window.__poachuan.skipBeat()");
    if (i < kinds.length - 1) {
      await waitFor(`window.__poachuan.state.session.beat.id === '${['storm', 'handover', 'meal', 'shift3', 'night4', 'dawn', 'port'][i]}'`, 4000);
      check(`after task ${i + 1}, skip moves to next beat with no bypass`, await evalJS("window.__poachuan.state.session.actions[window.__poachuan.state.session.actions.length-1].good === true"));
    }
  }
  await waitFor("window.__poachuan.state.session.finished && !document.getElementById('settlement').classList.contains('hidden')", 8000);
  const fin = await evalJS("(()=>{const p=window.__poachuan;const s=p.state.session;const c=p.state._logCanvas;return {finished:s.finished,assessment:s.summary.assessment,salary:s.summary.salary,passed:s.summary.passed,goodCount:s.summary.goodCount,actions:s.summary.actions.map(a=>a.taskId+':'+a.quality),settlement:!document.getElementById('settlement').classList.contains('hidden'),logW:c.width,logH:c.height,src:document.getElementById('logCardImage').src.startsWith('data:image/png'),fatal:document.getElementById('fatal').textContent};})()");
  check('all 8 hands-on actions complete -> assessment +6, salary 7280, passed, log card 1080x1920 lists 8 actions', fin.finished && fin.assessment === 6 && fin.salary === 7280 && fin.passed && fin.goodCount === 8 && fin.actions.length === 8 && fin.actions.every((a) => a.endsWith(':good')) && fin.settlement && fin.logW === 1080 && fin.logH === 1920 && fin.src && fin.fatal === '', JSON.stringify({ assessment: fin.assessment, salary: fin.salary, goodCount: fin.goodCount }));
  const blobOk = await evalJS("new Promise(res=>window.__poachuan.state._logCanvas.toBlob(b=>res(!!b && b.size>100000),'image/png'))");
  check('action-log PNG export blob works', blobOk);
  const dataUrl = await evalJS("document.getElementById('logCardImage').src");
  fs.writeFileSync(path.join(SHOTS, 'actions-log-card.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
  const aud = await evalJS("(()=>{const a=window.__poachuan.state.audio;const need=['ui','alert','hook','ratchet','lock','scratch','paint','stageSwap','wheelTick','wheelReverse','stampUp','stampThud','bubble','ripple','hornSteam','collect','success'];return {total:a.totalVoices,active:a.activeVoices,counts:a.sfxCounts,loops:a.loopStarts,missing:need.filter(k=>!(a.sfxCounts[k]>0)),ambient:a.ambientActive,openLoops:a.activeLoops(),supported:a.supported};})()");
  check('all 8 actions trigger distinct synthesized sounds (hook/ratchet/scratch/paint/wheel/water/horn/stamp/Chimes); loops cleaned up', aud.supported && aud.missing.length === 0 && aud.total >= 50 && aud.loops.water >= 2 && aud.loops.horn >= 1 && aud.openLoops === 0 && aud.ambient === false, JSON.stringify({ total: aud.total, loops: aud.loops, missing: aud.missing, openLoops: aud.openLoops, counts: aud.counts }));
  check('all 8 beats display their duty chain in alert + workstation: dispatcher/executor/on-site/verifier or explicit personal-rest label', dutyResults.filter((r) => r.task !== 'corridor-crew').every((r) => r.pass), JSON.stringify(dutyResults.filter((r) => r.task !== 'corridor-crew' && !r.pass)));
  const corridorCrew = dutyResults.find((r) => r.task === 'corridor-crew');
  check('night-shift corridor shows only on-watch rated seafarer 阿岚; off-watch bosun 老周 is not standing in the corridor', !!corridorCrew && corridorCrew.pass, JSON.stringify(corridorCrew?.detail || {}));
  const cargoOk = !!cargoCrew && cargoCrew.open && cargoCrew.kind === 'lashing' && cargoCrew.layerVisible && JSON.stringify([...cargoCrew.visible].sort()) === JSON.stringify(['bosun','ratedSeafarer']) && cargoCrew.tags.length === 2 && cargoCrew.tags.some((x) => x.role === 'bosun' && x.name === '老周' && x.tag === '水手长 · 带班' && parseFloat(x.x) > 0 && parseFloat(x.y) > 0) && cargoCrew.tags.some((x) => x.role === 'ratedSeafarer' && x.name === '阿岚' && x.tag === '值班水手 · 搭手' && parseFloat(x.x) > 0 && parseFloat(x.y) > 0);
  check('lashing deck shows scheduled on-site crew 老周（水手长·带班）+ 阿岚（值班水手·搭手）with overhead duty tags', cargoOk, JSON.stringify(cargoCrew || {}));
  const stationExpect = {
    emergency_steer: { kind: 'wheel', variant: 'steering', crew: [{ role: 'chiefEngineer', name: '老轨', tag: '轮机长 · 授权旁站' }] },
    separator_valve: { kind: 'wheel', variant: 'separator', crew: [{ role: 'chiefEngineer', name: '老轨', tag: '轮机长 · 授权旁站' }] },
    rust_paint: { kind: 'maintenance', crew: [{ role: 'bosun', name: '老周', tag: '水手长 · 带班' }] },
    handover_stamp: { kind: 'handover', crew: [{ role: 'ratedSeafarer', name: '阿岚', tag: '值班水手 · 填写交接' }, { role: 'chiefMate', name: '大副', tag: '甲板部 · 复核' }] },
    meal_pour: { kind: 'pour', crew: [] },
    wash_face: { kind: 'wash', crew: [{ role: 'ratedSeafarer', name: '阿岚', tag: '值班水手 · 巡夜' }] },
    port_horn: { kind: 'horn', crew: [{ role: 'captain', name: '船长', tag: '船长 · 下令验收' }, { role: 'chiefEngineer', name: '老轨', tag: '轮机长 · 见证' }] },
  };
  const stationBad = [];
  for (const [task, exp] of Object.entries(stationExpect)) {
    const got = stationCrewByTask[task] || {};
    const wantRoles = exp.crew.map((x) => x.role).sort();
    const okS = got.open && got.kind === exp.kind && (!exp.variant || got.variant === exp.variant) && got.layerVisible && JSON.stringify([...(got.visible || [])].sort()) === JSON.stringify(wantRoles) && (got.tags || []).length === exp.crew.length && exp.crew.every((c) => (got.tags || []).some((x) => x.role === c.role && x.name === c.name && x.tag === c.tag && parseFloat(x.x) > 0 && parseFloat(x.y) > 0));
    if (!okS) stationBad.push({ task, expected: exp, got });
  }
  check('steering/separator show 老轨 on site; maintenance shows 老周; handover desk shows 阿岚（填写交接）+ 大副（复核）; wash bay shows 阿岚（值班水手 · 巡夜）; horn wing shows 船长（下令验收）+ 老轨（见证）; meal table shows no crew, all with overhead tags and no unrelated crew', stationBad.length === 0, JSON.stringify(stationBad));
  const presenceExpect = {
    lash_cargo: { beat: 'shift1', view: 'bridge', visible: ['captain','chiefMate'], tags: ['大副','船长'] },
    emergency_steer: { beat: 'storm', view: 'bridge', visible: ['captain','chiefEngineer','chiefMate'], tags: ['老轨','大副','船长'] },
    handover_stamp: { beat: 'handover', view: 'bridge', visible: ['captain','chiefMate','ratedSeafarer'], tags: ['阿岚','大副','船长'] },
    meal_pour: { beat: 'meal', view: 'cabin', visible: [], tags: [] },
    separator_valve: { beat: 'shift3', view: 'bridge', visible: ['captain','chiefEngineer','chiefMate'], tags: ['老轨','大副','船长'] },
    wash_face: { beat: 'night4', view: 'corridor', visible: ['ratedSeafarer'], tags: ['阿岚'] },
    rust_paint: { beat: 'dawn', view: 'corridor', visible: ['boss','ratedSeafarer'].map(s=>s==='boss'?'bosun':s), tags: ['老周','阿岚'] },
    port_horn: { beat: 'port', view: 'ship', visible: [], tags: [] },
  };
  const presenceBad = [];
  for (const [task, exp] of Object.entries(presenceExpect)) {
    const got = presenceByTask[task] || {};
    const okP = got.beat === exp.beat && got.view === exp.view && !got.layerHidden && JSON.stringify(got.visible) === JSON.stringify([...exp.visible].sort()) && got.tags.length === exp.tags.length && exp.tags.every((name) => got.tags.some((x) => x.name === name));
    if (!okP) presenceBad.push({ task, expected: exp, got });
  }
  check('8-beat work/rest roster matches actual main-scene NPC presence (bridge/corridor/cabin/ship), resting crew absent', presenceBad.length === 0, JSON.stringify(presenceBad));
  // Replay hygiene: "再跑一条船期" must hand back a fresh, unfinished lashing task.
  await realClick('#btnRunAgain');
  await sleep(160);
  await realClick('#btnLeaveCabin');
  await waitFor("window.__poachuan.state.mode === 'play' && window.__poachuan.state.session.taskActive && !document.getElementById('alertRail').classList.contains('hidden')", 10000);
  await realClick('#btnOpenTask');
  await sleep(220);
  const replay = await evalJS("(()=>{const p=window.__poachuan;const a=p.state.workEngine;return {fresh:!a.completed && a.task && a.task.id==='lash_cargo' && a.state.next===0 && a.state.tension===0,workOpen:p.state.workOpen,actions:p.state.session.actions.length,assessment:p.state.session.assessment};})()");
  check('“再跑一条船期” resets action workbench to a fresh unfinished lashing task', replay.fresh && replay.workOpen && replay.actions === 0 && replay.assessment === 0, JSON.stringify(replay));
  check('no runtime console errors', logs.length === 0, logs.slice(0, 4).join(' | '));
  const failed = results.filter((r) => !r.pass);
  console.log(`ACTIONS SUMMARY ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) process.exitCode = 1;
} catch (err) {
  console.error('ACTIONS ERROR', err);
  console.log(logs.slice(-12).join('\n'));
  process.exitCode = 1;
} finally {
  try { ws.close(); } catch {}
  edge.kill();
}
