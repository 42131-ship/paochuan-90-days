// Landscape-first UI + input lifecycle smoke test (Edge/Chromium + CDP).
// Start `python -m http.server 8765 --bind 127.0.0.1` inside demo/ first.
// Covers: landscape layouts, rotate gate, gallery, on-site alert cue, hands-on
// lashing with real touch, close-and-resume, first-person look + stick move,
// camera re-centre, pause freeze. Full eight-action run is in actions-smoke.mjs.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = path.join(ROOT, 'demo', '.artifacts');
fs.mkdirSync(SHOTS, { recursive: true });
const DEMO_URL = process.env.DEMO_URL || 'http://127.0.0.1:8765/';
const PORT = Number(process.env.CDP_PORT || 9335);
const profile = path.join(SHOTS, 'browser-smoke-profile-' + Date.now());
const edge = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--headless=new',
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl',
  '--window-size=880,430', 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitPort() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) return; } catch {}
    await sleep(150);
  }
  throw new Error('Edge CDP did not start');
}
await waitPort();
const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const tab = tabs.find((t) => t.type === 'page');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0; const pending = new Map(); const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') logs.push('[console.error] ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
  if (msg.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') logs.push(`[log.error] ${msg.params.entry.text} ${msg.params.entry.url || ''}`);
};
function send(method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
}
async function evalJS(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function waitFor(expression, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evalJS(expression).catch(() => false)) return true;
    await sleep(80);
  }
  return false;
}
async function rect(selector) {
  return evalJS(`(() => { const e=document.querySelector(${JSON.stringify(selector)}); if(!e) return null; const b=e.getBoundingClientRect(); return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height}; })()`);
}
async function realClick(selector) {
  const b = await rect(selector);
  if (!b) throw new Error('realClick: missing ' + selector);
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const inside = await evalJS(`(() => { const e=document.elementFromPoint(${x},${y}); return !!(e && e.closest(${JSON.stringify(selector)})); })()`);
  if (!inside) throw new Error('realClick: target is covered or outside viewport ' + selector);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(100);
}
const setViewport = async (width, height, dpr = 1.5) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
  await sleep(520);
};
const touch = async (type, points) => send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 6, radiusY: 6, force: 1 })) });
const results = [];
const check = (name, cond, extra = '') => { results.push({ name, pass: !!cond, extra }); console.log(cond ? 'PASS' : 'FAIL', name, extra); };
const inViewport = (b, w, h, pad = 0) => !!b && b.left >= -pad && b.top >= -pad && b.right <= w + pad && b.bottom <= h + pad;
const W = 844, H = 390;
let canvasRect = null;
// v1.17 POV canvas is full-bleed with object-fit: cover; map logical 960×540 → screen.
const mapPoint = (lx, ly) => {
  const sc = Math.max(canvasRect.width / 960, canvasRect.height / 540) || 1;
  return {
    x: canvasRect.left + (canvasRect.width - 960 * sc) / 2 + lx * sc,
    y: canvasRect.top + (canvasRect.height - 540 * sc) / 2 + ly * sc,
  };
};
async function refreshCanvasRect() { canvasRect = await rect('#action3dCanvas'); }
try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await setViewport(W, H, 1.5);
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url: DEMO_URL + '?smoke=' + Date.now() });
  for (let i = 0; i < 120; i++) {
    if (await evalJS("!!(window.__poachuan && window.__poachuan.state.mode === 'title')").catch(() => false)) break;
    await sleep(200);
  }
  await sleep(500);

  // ---------- landscape title ----------
  const boot = await evalJS(`({land:matchMedia('(orientation: landscape)').matches, app:document.getElementById('app').getBoundingClientRect().toJSON(), innerW:innerWidth, innerH:innerHeight, scrollW:document.documentElement.scrollWidth, scrollH:document.documentElement.scrollHeight, gate:!document.getElementById('rotateGate').classList.contains('hidden'), fatal:document.getElementById('fatal').textContent, oldChoiceUi:!!document.getElementById('eventLayer') || document.querySelectorAll('.option-btn').length>0})`);
  check('loads directly in phone landscape (844x390), no rotate gate, no choice-card UI in DOM', boot.land && boot.gate === false && boot.fatal === '' && boot.oldChoiceUi === false && Math.round(boot.app.width) === W && Math.round(boot.app.height) === H && boot.scrollW <= W && boot.scrollH <= H, JSON.stringify({ app: [Math.round(boot.app.width), Math.round(boot.app.height)], scroll: [boot.scrollW, boot.scrollH] }));
  const titleLayout = await evalJS(`(() => { const a=document.getElementById('btnStart').getBoundingClientRect(), g=document.getElementById('btnGallery').getBoundingClientRect(); return {start:[a.left,a.top,a.right,a.bottom,a.height], gallery:[g.left,g.top,g.right,g.bottom,g.height], isSplit:getComputedStyle(document.querySelector('.title-top')).position==='absolute'}; })()`);
  check('title uses wide split layout with >=44px primary target', titleLayout.isSplit && titleLayout.start[4] >= 44 && titleLayout.gallery[2] <= W * 0.48 && titleLayout.start[0] >= 20, JSON.stringify({ startH: +titleLayout.start[4].toFixed(1), galleryRight: +titleLayout.gallery[2].toFixed(1) }));
  const renderInfo = await evalJS("(() => { const r=window.__poachuan.state.stage.renderer.info; return {calls:r.render.calls, triangles:r.render.triangles, geometries:r.memory.geometries, width:document.getElementById('scene').width, height:document.getElementById('scene').height}; })()");
  check('render budget sane (landscape buffers)', renderInfo.triangles > 1000 && renderInfo.triangles < 70000 && renderInfo.calls < 50 && renderInfo.geometries >= 13 && renderInfo.width > renderInfo.height, JSON.stringify(renderInfo));

  // ---------- rotate prompt ----------
  await setViewport(390, 844, 1.5);
  const gateShown = await waitFor("document.getElementById('rotateGate').offsetParent !== null && window.__poachuan.state.layoutLandscape === false", 3000);
  check('portrait phone gets rotate prompt', gateShown);
  await realClick('#btnRotateContinue');
  check('portrait fallback can be dismissed (no dead end)', await evalJS("document.getElementById('rotateGate').classList.contains('hidden') && window.__poachuan.state.portraitGateDismissed === true"));
  await setViewport(W, H, 1.5);
  const restored = await waitFor("document.getElementById('rotateGate').offsetParent === null && window.__poachuan.state.layoutLandscape === true && window.__poachuan.state.portraitGateDismissed === false", 3000);
  check('back to landscape hides gate and restores layout', restored);

  // ---------- gallery (regression) ----------
  await realClick('#btnGallery');
  await sleep(250);
  check('gallery opens via real coordinate click', await evalJS("window.__poachuan.state.mode === 'gallery'"));
  const tabs = await evalJS("[...document.querySelectorAll('#galleryTabs button')].map(b=>{const r=b.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})");
  check('six gallery tabs fit one landscape row with >=40px hits', tabs.length === 6 && tabs.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H && b.h >= 40) && tabs.every((b, i) => i === 0 || b.x >= tabs[i - 1].x + tabs[i - 1].w));
  for (const tab of ['ship', 'engine', 'bridge', 'corridor', 'cabin', 'character']) {
    await sleep(120);
    await realClick(`#galleryTabs [data-tab="${tab}"]`);
    await sleep(180);
    check('gallery tab ' + tab, (await evalJS("window.__poachuan.state.galleryTab")) === tab);
  }
  await sleep(300);
  const galleryLayout = await evalJS(`(() => { const R=(s)=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};}; const i=R('.gallery-info'), a=R('.rig-actions'); return {info:i,actions:a,btnH:document.querySelector('.rig-actions button').getBoundingClientRect().height,overlap:!(a.left>=i.right||a.right<=i.left||a.bottom<=i.top||a.top>=i.bottom)}; })()`);
  check('gallery info bottom-left, rig actions bottom-right, no overlap, >=44px hits', !galleryLayout.overlap && galleryLayout.info.left <= 16 && galleryLayout.actions.right >= W - 16 && inViewport(galleryLayout.info, W, H) && inViewport(galleryLayout.actions, W, H) && galleryLayout.btnH >= 44, JSON.stringify({ info: [Math.round(galleryLayout.info.left), Math.round(galleryLayout.info.bottom)], actions: [Math.round(galleryLayout.actions.right), Math.round(galleryLayout.actions.bottom)], btnH: Math.round(galleryLayout.btnH) }));
  await realClick('#characterActions [data-rig="carry"]');
  check('rig carry button works (crate visible)', await waitFor("window.__poachuan.state.galleryRig.mode === 'carry' && window.__poachuan.state.stage.rig.crate.visible", 4000));
  await realClick('#btnGalleryBack');
  await sleep(250);
  check('gallery back to title', await evalJS("window.__poachuan.state.mode === 'title'"));

  // ---------- start -> on-site alert (no modal choice) ----------
  await realClick('#btnStart');
  await sleep(200);
  check('start button enters run', await evalJS("window.__poachuan.state.mode === 'play' && window.__poachuan.state.session.beat.id === 'shift1'"));
  check('fresh run starts in first-person inside own crew cabin before any alert', await evalJS("window.__poachuan.state.cabinIntro === true && window.__poachuan.state.stage.view === 'cabin-first' && !document.getElementById('cabinIntro').classList.contains('hidden') && document.getElementById('alertRail').classList.contains('hidden') && window.__poachuan.state.session.beatElapsed === 0"));
  const cabinPrompt = await evalJS("(()=>{const b=document.getElementById('btnInteract');return {hidden:b.classList.contains('hidden'),id:b.dataset.interact,kind:b.dataset.kind,text:document.getElementById('interactText').textContent,room:window.__poachuan.state.roomKey};})()");
  check('cabin spawn shows nearby door prompt from the room collision/nav data', !cabinPrompt.hidden && cabinPrompt.id === 'cabinDoor' && cabinPrompt.kind === 'door' && /推门/.test(cabinPrompt.text) && cabinPrompt.room === 'cabin', JSON.stringify(cabinPrompt));
  await realClick('#btnLeaveCabin');
  await sleep(160);
  check('pushing the cabin door enters the bridge first-person and starts the shift', await evalJS("window.__poachuan.state.cabinIntro === false && window.__poachuan.state.stage.view === 'bridge' && document.getElementById('cabinIntro').classList.contains('hidden')"));
  const alertShown = await waitFor("window.__poachuan.state.session.taskActive && !document.getElementById('alertRail').classList.contains('hidden')", 8000);
  check('incident triggers a right-side work alert, not a modal question', alertShown && await evalJS("document.querySelectorAll('.option-btn').length === 0 && document.getElementById('evOptions') === null"));
  const alertLayout = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};}; return {rail:r('#alertRail'),title:document.getElementById('alertTitle').textContent,need:document.getElementById('alertNeed').textContent,line:document.getElementById('alertLine').textContent,skipDisabled:document.getElementById('btnSkip').disabled,skipText:document.getElementById('btnSkip').textContent,status:r('.status-row'),broadcast:r('.broadcast')}; })()`);
  // Since v0.7 the right rail also shows the duty chain (dispatcher → on-site → verifier), so it is taller; it must still stay in the right column and leave the central 3D view clear.
  check('alert sits top-right below buttons, readable, leaves center view clear', alertLayout.rail.left > W * 0.6 && alertLayout.rail.top >= 50 && alertLayout.rail.top < 80 && alertLayout.rail.right >= W - 16 && alertLayout.rail.bottom < H * 0.70 && alertLayout.title.includes('货箱') && alertLayout.need.includes('绑扎') && alertLayout.skipDisabled === true && /警报/.test(alertLayout.skipText), JSON.stringify({ rail: [Math.round(alertLayout.rail.left), Math.round(alertLayout.rail.top), Math.round(alertLayout.rail.width), Math.round(alertLayout.rail.bottom)], need: alertLayout.need }));
  check('HUD still visible behind alert (status left, broadcast center-right)', alertLayout.status.left <= 16 && alertLayout.broadcast.left > W * 0.42 && alertLayout.rail.top >= alertLayout.broadcast.bottom);

  // ---------- open hands-on workstation via the alert button ----------
  await realClick('#btnOpenTask');
  const wsOpen = await waitFor("window.__poachuan.state.workOpen && !document.getElementById('workstation').classList.contains('hidden')", 4000);
  check('tapping alert opens Sculta 3D hands-on workstation (lashing)', wsOpen && await evalJS("window.__poachuan.state.workEngine === window.__poachuan.state.work3d && window.__poachuan.state.work3d.state.kind === 'lashing'"));
  await sleep(300); await refreshCanvasRect();
  const wsLayout = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};}; const c=getComputedStyle(document.querySelector('#action3dCanvas')); return {shell:r('.ws-shell'),stage:r('.ws-stage'),canvas:r('#action3dCanvas'),coach:r('.ws-coach'),reticle:r('.ws-reticle'),fit:c.objectFit,steps:document.querySelectorAll('#wsSteps li').length,close:r('#btnWsClose'),doneHidden:document.getElementById('btnTaskDone').classList.contains('hidden'),title:document.getElementById('wsTitle').textContent}; })()`);
  check('first-person POV workstation fills screen: canvas covers viewport (object-fit cover), reticle centred, compact bottom bar, 2 steps kept in DOM', inViewport(wsLayout.shell, W, H) && wsLayout.canvas.width >= W - 2 && wsLayout.canvas.height >= H - 2 && wsLayout.fit === 'cover' && wsLayout.stage.width >= W - 2 && Math.abs((wsLayout.reticle.left + wsLayout.reticle.width / 2) - W / 2) < 2 && Math.abs((wsLayout.reticle.top + wsLayout.reticle.height / 2) - H / 2) < 2 && inViewport(wsLayout.coach, W, H) && wsLayout.coach.bottom <= H + 1 && wsLayout.coach.height < H * 0.45 && wsLayout.steps === 2 && wsLayout.doneHidden === true, JSON.stringify({ canvas: [Math.round(wsLayout.canvas.width), Math.round(wsLayout.canvas.height)], fit: wsLayout.fit, coachH: Math.round(wsLayout.coach.height) }));

  // Nothing is rewarded before an actual gesture happens.
  const before = await evalJS("({actions:window.__poachuan.state.session.actions.length,assessment:window.__poachuan.state.session.assessment,taskActive:window.__poachuan.state.session.taskActive})");
  await evalJS("document.getElementById('btnSkip').click()");
  check('skip/choice cannot bypass pending work: no reward before gesture', before.actions === 0 && before.assessment === 0 && await evalJS("window.__poachuan.state.session.taskActive === true && window.__poachuan.state.session.actions.length === 0"));

  // Partial rope route, then go back to bridge: progress must persist and re-open.
  const getTargets = () => evalJS("(()=>{const s=window.__poachuan.state.work3d.state;return {start:s.startScreen,cps:s.checkpoints.map(c=>({x:c.sx,y:c.sy})),tp:s.tensionPoints,hs:s.handleScreen};})()");
  let TG = await getTargets();
  await touch('touchStart', [mapPoint(TG.start.sx, TG.start.sy)]);
  await sleep(60);
  await touch('touchMove', [mapPoint(TG.cps[0].x, TG.cps[0].y)]);
  await sleep(80);
  await touch('touchEnd', []);
  await sleep(120);
  const partial = await evalJS("({next:window.__poachuan.state.work3d.state.next,phase:window.__poachuan.state.work3d.state.phase,done:window.__poachuan.state.work3d.completed})");
  check('real touch drag threads the first lashing guide ring', partial.next === 1 && partial.phase === 'route' && partial.done === false, JSON.stringify(partial));
  await realClick('#btnWsClose');
  await sleep(150);
  check('“先回驾驶台” keeps real work pending; alert returns with continue cue', await evalJS("window.__poachuan.state.workOpen === false && window.__poachuan.state.session.taskActive === true && window.__poachuan.state.session.actions.length === 0 && !document.getElementById('alertRail').classList.contains('hidden') && document.getElementById('alertCtaText').textContent.includes('继续')"));
  await realClick('#btnOpenTask');
  await sleep(250); await refreshCanvasRect();
  TG = await getTargets();
  check('reopening resumes the same lashing progress (no reset)', await evalJS("window.__poachuan.state.work3d.state.next === 1 && window.__poachuan.state.work3d.state.phase === 'route'"));

  // Finish route through rings 2/3 with real touch, then ratchet tension.
  await touch('touchStart', [mapPoint(TG.cps[0].x, TG.cps[0].y)]);
  await sleep(50);
  await touch('touchMove', [mapPoint(TG.cps[1].x, TG.cps[1].y)]); await sleep(60);
  await touch('touchMove', [mapPoint(TG.cps[2].x, TG.cps[2].y)]); await sleep(80);
  await touch('touchEnd', []);
  await sleep(120);
  const routed = await evalJS("({phase:window.__poachuan.state.work3d.state.phase,next:window.__poachuan.state.work3d.state.next,points:window.__poachuan.state.work3d.state.points.length})");
  check('dragging strap through all three guide rings enters ratchet tension phase', routed.phase === 'tension' && routed.next === 3 && routed.points === 4, JSON.stringify(routed));
  await touch('touchStart', [mapPoint(TG.hs.sx, TG.hs.sy)]);
  for (const p of [TG.tp.right, TG.tp.left, TG.tp.right, TG.tp.left, TG.tp.right]) { await touch('touchMove', [mapPoint(p.sx, p.sy)]); await sleep(70); }
  await touch('touchEnd', []);
  const lashDone = await waitFor("window.__poachuan.state.work3d.completed", 4000);
  const lashState = await evalJS("({phase:window.__poachuan.state.work3d.state.phase,tension:window.__poachuan.state.work3d.state.tension,quality:window.__poachuan.state.work3d.quality,actionDone:window.__poachuan.state.actionDone,actions:window.__poachuan.state.session.actions.length,assessment:window.__poachuan.state.session.assessment})");
  check('ratchet pulls tension to 100%, locks strap, grades good — reward still waits for collect', lashDone && lashState.phase === 'locked' && lashState.tension === 100 && lashState.quality === 'good' && lashState.actionDone === true && lashState.actions === 0 && lashState.assessment === 0, JSON.stringify(lashState));
  const doneLayout = await evalJS("(() => {const b=document.getElementById('btnTaskDone').getBoundingClientRect(); return {h:b.height,w:b.width,top:b.top,bottom:b.bottom,right:b.right,hidden:document.getElementById('btnTaskDone').classList.contains('hidden'),closeHidden:document.getElementById('btnWsClose').classList.contains('hidden'),hint:document.getElementById('wsLiveHint').textContent,percent:document.getElementById('wsPercent').textContent};})()");
  check('completion state shows green result + large collect button inside landscape', doneLayout.hidden === false && doneLayout.closeHidden === true && doneLayout.h >= 38 && inViewport({ left: doneLayout.right - doneLayout.w, top: doneLayout.top, right: doneLayout.right, bottom: doneLayout.bottom }, W, H) && doneLayout.percent === '100%', JSON.stringify(doneLayout));

  await realClick('#btnTaskDone');
  await waitFor("!window.__poachuan.state.workOpen", 4000);
  const collected = await evalJS("(() => {const s=window.__poachuan.state.session; return {actions:s.actions.length,assessment:s.assessment,fatigue:s.stats.fatigue,seasick:s.stats.seasick,sanity:s.stats.sanity,taskActive:s.taskActive,taskResolved:s.taskResolved,alertHidden:document.getElementById('alertRail').classList.contains('hidden'),skipDisabled:document.getElementById('btnSkip').disabled,skipText:document.getElementById('btnSkip').textContent.trim(),broadcast:s.broadcast,toast:!document.getElementById('outcomeToast').classList.contains('hidden')};})()");
  check('collecting writes real action result to stats/assessment/broadcast and unlocks next shift', collected.actions === 1 && collected.assessment === 1 && collected.fatigue === 51 && collected.seasick === 42 && collected.sanity === 73 && collected.taskActive === false && collected.taskResolved === true && collected.alertHidden === true && collected.skipDisabled === false && /下一班/.test(collected.skipText) && collected.broadcast.includes('绑带吃上劲'), JSON.stringify({ stats: [collected.fatigue, collected.seasick, collected.sanity], assessment: collected.assessment, skip: collected.skipText }));

  // ---------- v1.17 first-person only: look + move + camera reset (no third/photo modes) ----------
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(180);
  const fpCrew = await evalJS("(()=>{const st=window.__poachuan.state.stage;const t=[...document.querySelectorAll('.crew-tag:not(.hidden)')].map(e=>({role:e.dataset.role,name:e.querySelector('.crew-name')?.textContent,tag:e.querySelector('.crew-role')?.textContent}));return {tags:t,playerRigVisible:st.rig.root.visible,cameraMode:window.__poachuan.state.cameraMode,fpView:st.fpView,fpYaw:st.fpPose.yaw};})()");
  check('first-person only: no player avatar, cameraMode stays first, on-watch mate + captain visible on bridge, reset centres look', fpCrew.cameraMode === 'first' && fpCrew.fpView === true && fpCrew.playerRigVisible === false && fpCrew.tags.some((x) => x.role === 'chiefMate') && fpCrew.tags.some((x) => x.role === 'captain') && !fpCrew.tags.some((x) => x.role === 'intern') && Math.abs(fpCrew.fpYaw) < 0.02, JSON.stringify(fpCrew));
  const fpCtl = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};}; return {controls:r('#thirdControls'),fwd:r('#btnForward'),skip:r('#btnSkip'),lookHidden:document.getElementById('lookPad').classList.contains('hidden'),label:document.querySelector('.walk-label')?.innerText||''}; })()`);
  check('first-person controls: 58px stick bottom-left, look pad active, controls clear of skip button', fpCtl.fwd.width >= 56 && fpCtl.fwd.height >= 56 && fpCtl.controls.left <= 20 && fpCtl.controls.right < fpCtl.skip.left && fpCtl.lookHidden === false && /第一人称/.test(fpCtl.label) && inViewport(fpCtl.controls, W, H));
  // Drag on the transparent look pad → first-person yaw/pitch change and camera pose follows.
  await touch('touchStart', [{ x: W * 0.62, y: H * 0.42 }]);
  await sleep(60);
  await touch('touchMove', [{ x: W * 0.62 - 46, y: H * 0.42 - 14 }]);
  await sleep(60);
  await touch('touchEnd', []);
  await sleep(260);
  const looked = await evalJS("({tYaw:window.__poachuan.state.look.tYaw,tPitch:window.__poachuan.state.look.tPitch,yaw:window.__poachuan.state.stage.fpPose.yaw,pitch:window.__poachuan.state.stage.fpPose.pitch})");
  check('real touch drag on look pad turns the first-person camera (yaw/pitch clamped)', looked.tYaw > 0.10 && looked.tPitch > 0.02 && Math.abs(looked.yaw - looked.tYaw) < 0.08 && Math.abs(looked.pitch - looked.tPitch) < 0.08 && looked.tYaw <= 0.62 + 1e-6 && looked.tPitch <= 0.26 + 1e-6, JSON.stringify(looked));
  const y0 = await evalJS("window.__poachuan.state.player.y");
  const fx = fpCtl.fwd.left + fpCtl.fwd.width / 2, fy = fpCtl.fwd.top + fpCtl.fwd.height / 2;
  await touch('touchStart', [{ x: fx, y: fy }]);
  await sleep(150);
  await touch('touchMove', [{ x: fx - 12, y: fy - 16 }]);
  const advanced = await waitFor(`window.__poachuan.state.player.y > ${y0 + 0.08}`, 6000);
  const held = await evalJS("({down:document.getElementById('btnForward').classList.contains('down'),x:window.__poachuan.state.player.x,y:window.__poachuan.state.player.y,fwd:window.__poachuan.state.stage.fpPose.fwd})");
  check('touch hold on stick moves the first-person camera inside room bounds (no third-person body)', advanced && held.down && held.y > y0 + 0.08 && held.y <= 0.40 + 1e-6 && Math.abs(held.fwd - held.y) < 0.05 && Math.abs(held.x) <= 0.52 + 1e-6, `${y0.toFixed(2)} -> ${held.y.toFixed(2)}`);
  await setViewport(390, 844, 1.5);
  await waitFor("document.getElementById('rotateGate').offsetParent !== null", 2500);
  const rot = await evalJS("({gate:!document.getElementById('rotateGate').classList.contains('hidden'),down:document.getElementById('btnForward').classList.contains('down'),t:window.__poachuan.state.session.beatElapsed})");
  await sleep(420);
  const rotT = await evalJS("window.__poachuan.state.session.beatElapsed");
  check('mid-hold rotation releases stick and freezes shift behind rotate gate', rot.gate && rot.down === false && rot.t === rotT, JSON.stringify({ down: rot.down, frozen: rot.t === rotT }));
  await touch('touchCancel', []);
  await setViewport(W, H, 1.5);
  await waitFor("document.getElementById('rotateGate').offsetParent === null && window.__poachuan.state.layoutLandscape", 2500);
  check('landscape return keeps first-person controls interactive', await evalJS("window.__poachuan.state.cameraMode === 'first' && !document.getElementById('thirdControls').classList.contains('hidden') && document.getElementById('rotateGate').classList.contains('hidden')"));
  // Camera button now only re-centres the first-person view; there is no third/photo mode.
  await touch('touchStart', [{ x: W * 0.62, y: H * 0.42 }]); await sleep(40);
  await touch('touchMove', [{ x: W * 0.62 - 40, y: H * 0.42 }]); await sleep(40); await touch('touchEnd', []);
  await sleep(180);
  const beforeReset = await evalJS("({tYaw:window.__poachuan.state.look.tYaw,photo:document.getElementById('hud').classList.contains('photo')})");
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(180);
  const afterReset = await evalJS("({tYaw:window.__poachuan.state.look.tYaw,mode:window.__poachuan.state.cameraMode,photo:document.getElementById('hud').classList.contains('photo'),toast:document.getElementById('outcomeToast').textContent})");
  check('camera button re-centres first-person view only (never photo/third), HUD stays visible', beforeReset.tYaw > 0.08 && afterReset.tYaw === 0 && afterReset.mode === 'first' && afterReset.photo === false && /第一人称视角已归中/.test(afterReset.toast), JSON.stringify({ beforeReset, afterReset }));
  // v1.18 real-solid collision + bridge window interaction: approach the console, hold forward, stop at its edge.
  await evalJS("(()=>{const s=window.__poachuan.state;s.player.x=0;s.player.y=3.24;s.player.vx=0;s.player.vy=0;})()");
  await sleep(140);
  await touch('touchStart', [{ x: fx, y: fy }]);
  await sleep(60);
  await touch('touchMove', [{ x: fx, y: fy - 18 }]);
  await waitFor("window.__poachuan.state.player.y > 3.255", 5000);
  await sleep(500);
  await touch('touchEnd', []); await sleep(160);
  const navCheck = await evalJS("(()=>{const p=window.__poachuan;const lp=p.state.stage.firstPersonLocalPoint();const b=document.getElementById('btnInteract');return {lp,offY:p.state.player.y,interact:p.state.interact?.id||null,btnHidden:b.classList.contains('hidden'),text:document.getElementById('interactText').textContent};})()");
  check('bridge console collision stops forward walk and nearby window prompt appears', navCheck.offY <= 3.27 + 1e-3 && navCheck.lp.y <= 1.12 + 1e-3 && navCheck.lp.y > 0.5 && navCheck.interact === 'bridgeWindow' && !navCheck.btnHidden && /前窗/.test(navCheck.text), JSON.stringify(navCheck));
  const peekRes = await evalJS("(()=>{document.getElementById('btnInteract').click();const c=document.getElementById('peekCaption');return {id:window.__poachuan.state.peek?.id||null,hidden:c.classList.contains('hidden'),text:c.textContent};})()");
  check('bridge window interaction shows outside caption without pausing the shift', peekRes.id === 'bridgeWindow' && peekRes.hidden === false && /驾驶台前窗/.test(peekRes.text), JSON.stringify(peekRes));

  // ---------- pause menu freeze ----------
  await realClick('#btnMenu');
  await sleep(180);
  const p0 = await evalJS("({t:window.__poachuan.state.session.beatElapsed,open:!document.getElementById('menuSheet').classList.contains('hidden')})");
  await sleep(420);
  const p1 = await evalJS("window.__poachuan.state.session.beatElapsed");
  check('pause sheet really freezes shift timer', p0.open && p0.t === p1, `${p0.t.toFixed(3)} -> ${p1.toFixed(3)}`);
  await realClick('#menuSheet .btn-primary');
  const resumed = await waitFor(`window.__poachuan.state.session.beatElapsed > ${p1 + 0.02}`, 3000);
  check('closing pause sheet resumes shift', resumed);

  // ---------- advance to next beat: a new alert appears on time, no choice ----------
  await evalJS("window.__poachuan.skipBeat()");
  await evalJS("window.__poachuan.skipBeat()");
  await waitFor("window.__poachuan.state.session.beat.id === 'storm' && window.__poachuan.state.session.taskActive", 4000);
  const nextAlert = await evalJS("({beat:window.__poachuan.state.session.beat.id,title:document.getElementById('alertTitle').textContent,need:document.getElementById('alertNeed').textContent,rail:!document.getElementById('alertRail').classList.contains('hidden'),noOptions:document.querySelectorAll('.option-btn').length===0})");
  check('next beat raises a different work alert (emergency steering wheel), still no options', nextAlert.beat === 'storm' && nextAlert.rail && /舵机/.test(nextAlert.title) && /手轮/.test(nextAlert.need) && nextAlert.noOptions, JSON.stringify({ title: nextAlert.title, need: nextAlert.need }));

  // ---------- other landscape sizes ----------
  await setViewport(915, 412, 1.0);
  const android = await evalJS("(() => { const r=document.getElementById('app').getBoundingClientRect(); return {w:r.width,h:r.height,scrollW:document.documentElement.scrollWidth,innerW:innerWidth,alert:!document.getElementById('alertRail').classList.contains('hidden'),railRight:document.getElementById('alertRail').getBoundingClientRect().right}; })()");
  check('915x412 landscape keeps full viewport and alert inside', android.scrollW <= android.innerW + 1 && Math.round(android.w) === 915 && Math.round(android.h) === 412 && android.railRight <= 915, JSON.stringify(android));
  await setViewport(896, 414, 1.0);
  const iphone11 = await evalJS("(() => { const r=document.getElementById('app').getBoundingClientRect(); return {w:r.width,h:r.height,land:matchMedia('(orientation: landscape)').matches,gate:document.getElementById('rotateGate').classList.contains('hidden')}; })()");
  check('896x414 landscape restores full-viewport layout', iphone11.land && iphone11.gate && Math.round(iphone11.w) === 896 && Math.round(iphone11.h) === 414);
  const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(path.join(SHOTS, 'smoke-landscape.png'), Buffer.from(s.data, 'base64'));

  check('no runtime console errors', logs.length === 0, logs.slice(0, 4).join(' | '));
  const failed = results.filter((r) => !r.pass);
  console.log(`SMOKE SUMMARY ${results.length - failed.length}/${results.length} passed`);
  if (failed.length) process.exitCode = 1;
} catch (err) {
  console.error('SMOKE ERROR', err);
  console.log(logs.join('\n'));
  process.exitCode = 1;
} finally {
  try { ws.close(); } catch {}
  edge.kill();
}
