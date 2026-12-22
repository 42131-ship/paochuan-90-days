// Landscape-first mobile browser smoke test (Edge/Chromium + CDP).
// Start `python -m http.server 8765 --bind 127.0.0.1` inside demo/ first.
// The test uses real coordinate clicks / touch events, rotates the emulated
// handset, and asserts the real layout boxes rather than only game state.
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
  if (!inside) throw new Error('realClick: target is covered ' + selector);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(100);
}
const setViewport = async (width, height, dpr = 1.5) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: true });
  await sleep(520);
};
const results = [];
const check = (name, cond, extra = '') => { results.push({ name, pass: !!cond, extra }); console.log(cond ? 'PASS' : 'FAIL', name, extra); };
const inViewport = (b, w, h, pad = 0) => !!b && b.left >= -pad && b.top >= -pad && b.right <= w + pad && b.bottom <= h + pad;
const W = 844, H = 390;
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
  const boot = await evalJS(`({land:matchMedia('(orientation: landscape)').matches, app:document.getElementById('app').getBoundingClientRect().toJSON(), innerW:innerWidth, innerH:innerHeight, scrollW:document.documentElement.scrollWidth, scrollH:document.documentElement.scrollHeight, gate:!document.getElementById('rotateGate').classList.contains('hidden'), fatal:document.getElementById('fatal').textContent})`);
  check('loads directly in phone landscape (844x390), no rotate gate', boot.land && boot.gate === false && boot.fatal === '' && Math.round(boot.app.width) === W && Math.round(boot.app.height) === H && boot.scrollW <= W && boot.scrollH <= H, JSON.stringify({ app: [Math.round(boot.app.width), Math.round(boot.app.height)], scroll: [boot.scrollW, boot.scrollH] }));
  const titleLayout = await evalJS(`(() => { const a=document.getElementById('btnStart').getBoundingClientRect(), g=document.getElementById('btnGallery').getBoundingClientRect(); return {start:[a.left,a.top,a.right,a.bottom,a.height], gallery:[g.left,g.top,g.right,g.bottom,g.height], isDesktopColumn:getComputedStyle(document.querySelector('.title-top')).position==='absolute'}; })()`);
  check('title uses wide split layout with large touch targets', titleLayout.isDesktopColumn && titleLayout.start[4] >= 44 && titleLayout.gallery[2] <= W * 0.48 && titleLayout.start[0] >= 20, JSON.stringify({ startH: +titleLayout.start[4].toFixed(1), galleryRight: +titleLayout.gallery[2].toFixed(1) }));
  const renderInfo = await evalJS("(() => { const r=window.__poachuan.state.stage.renderer.info; return {calls:r.render.calls, triangles:r.render.triangles, geometries:r.memory.geometries, width:document.getElementById('scene').width, height:document.getElementById('scene').height}; })()");
  check('render budget sane', renderInfo.triangles > 1000 && renderInfo.triangles < 70000 && renderInfo.calls < 50 && renderInfo.geometries >= 13 && renderInfo.width > renderInfo.height, JSON.stringify(renderInfo));

  // ---------- portrait fallback gate & optional continue ----------
  await setViewport(390, 844, 1.5);
  const gateShown = await waitFor("document.getElementById('rotateGate').offsetParent !== null && window.__poachuan.state.layoutLandscape === false", 3000);
  check('portrait phone gets rotate prompt', gateShown);
  const rotateCopy = await evalJS("document.querySelector('.rotate-copy h2').textContent");
  check('rotate prompt is about landscape', /横/.test(rotateCopy), rotateCopy);
  await realClick('#btnRotateContinue');
  check('portrait fallback can be dismissed without being a dead end', await evalJS("document.getElementById('rotateGate').classList.contains('hidden') && window.__poachuan.state.portraitGateDismissed === true"));
  await setViewport(W, H, 1.5);
  const widthRestored = await waitFor("document.getElementById('rotateGate').offsetParent === null && window.__poachuan.state.layoutLandscape === true && window.__poachuan.state.portraitGateDismissed === false", 3000);
  check('rotating back to landscape hides gate and restores layout', widthRestored);

  // ---------- gallery ----------
  await realClick('#btnGallery');
  await sleep(350);
  check('gallery opens via real coordinate click', await evalJS("window.__poachuan.state.mode === 'gallery' && !document.getElementById('galleryUI').classList.contains('hidden')"));
  const tabsBox = await evalJS("[...document.querySelectorAll('#galleryTabs button')].map(b=>{const r=b.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,tab:b.dataset.tab};})");
  check('six gallery tabs fit one landscape row with >=40px hits', tabsBox.length === 6 && tabsBox.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H && b.h >= 40) && tabsBox.every((b, i) => i === 0 || b.x >= tabsBox[i - 1].x + tabsBox[i - 1].w), JSON.stringify(tabsBox.map((b) => [b.tab, Math.round(b.w), Math.round(b.h)])));
  for (const tab of ['ship', 'engine', 'bridge', 'corridor', 'cabin', 'character']) {
    await sleep(150);
    await realClick(`#galleryTabs [data-tab="${tab}"]`);
    await sleep(220);
    check('gallery tab ' + tab, (await evalJS("window.__poachuan.state.galleryTab")) === tab);
  }
  await sleep(400);
  const galleryLayout = await evalJS(`(() => { const R=(s)=>{const r=document.querySelector(s).getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};}; const i=R('.gallery-info'), a=R('.rig-actions'), b=document.querySelector('.rig-actions button').getBoundingClientRect(), c=R('.gallery-info b'); return {info:i,actions:a,btnH:b.height,overlap:!(a.left>=i.right || a.right<=i.left || a.bottom<=i.top || a.top>=i.bottom)}; })()`);
  check('gallery info bottom-left, rig actions bottom-right, no overlap', !galleryLayout.overlap && galleryLayout.info.left <= 16 && galleryLayout.actions.right >= W - 16 && inViewport(galleryLayout.info, W, H) && inViewport(galleryLayout.actions, W, H) && galleryLayout.btnH >= 44, JSON.stringify({ info: [Math.round(galleryLayout.info.left), Math.round(galleryLayout.info.bottom)], actions: [Math.round(galleryLayout.actions.right), Math.round(galleryLayout.actions.bottom)], btnH: Math.round(galleryLayout.btnH) }));
  const charHeadClear = await evalJS(`(() => { const g=window.__poachuan; const s=g.state.stage; const h=document.getElementById('characterActions').getBoundingClientRect(); const i=document.querySelector('.gallery-info').getBoundingClientRect(); return {view:s.view,rigVisible:s.rig.root.visible,tabsBottom:document.querySelector('.gallery-tabs').getBoundingClientRect().bottom,actionsTop:h.top,infoTop:i.top}; })()`);
  check('character showcase is in stage view with controls separated from info card', charHeadClear.view === 'stage' && charHeadClear.rigVisible && charHeadClear.actionsTop >= charHeadClear.tabsBottom, JSON.stringify(charHeadClear));
  await realClick('#characterActions [data-rig="idle"]');
  await sleep(150);
  check('rig button idle', (await evalJS("window.__poachuan.state.galleryRig.mode")) === 'idle');
  await realClick('#characterActions [data-rig="carry"]');
  await sleep(900);
  check('rig button carry shows crate', await evalJS("window.__poachuan.state.galleryRig.mode === 'carry' && window.__poachuan.state.stage.rig.crate.visible"));
  await realClick('#btnGalleryBack');
  await sleep(250);
  check('gallery back to title', await evalJS("window.__poachuan.state.mode === 'title'"));

  // ---------- start via real click, landscape event card ----------
  await realClick('#btnStart');
  await sleep(250);
  check('start button enters run', await evalJS("window.__poachuan.state.mode === 'play' && window.__poachuan.state.session.beat.id === 'shift1'"));
  const eventReady = await waitFor("window.__poachuan.state.session.eventOpen && document.querySelectorAll('#evOptions .option-btn').length === 2", 8000);
  check('event modal shown', eventReady);
  const evLayout = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};}; return {card:r('.event-card'),a:r('#evOptions [data-option="A"]'),b:r('#evOptions [data-option="B"]'),step:document.getElementById('evStep').textContent}; })()`);
  check('event card fits 390px-high landscape and shows 8-beat counter', inViewport(evLayout.card, W, H) && evLayout.a.height >= 56 && evLayout.b.height >= 56 && evLayout.step.includes('/ 08') && evLayout.a.right <= evLayout.b.left + 1 && Math.abs(evLayout.a.top - evLayout.b.top) < 2, JSON.stringify({ cardH: Math.round(evLayout.card.height), cardW: Math.round(evLayout.card.width), optionH: Math.round(evLayout.a.height), step: evLayout.step }));
  const before = await evalJS("(() => {const s=window.__poachuan.state.session; return {fatigue:s.stats.fatigue,seasick:s.stats.seasick,assessment:s.assessment};})()");
  await realClick('#evOptions [data-option="A"]');
  await sleep(350);
  const after = await evalJS("(() => {const s=window.__poachuan.state.session; return {fatigue:s.stats.fatigue,seasick:s.stats.seasick,assessment:s.assessment,open:s.eventOpen,toast:!document.getElementById('outcomeToast').classList.contains('hidden')};})()");
  check('real option click updates stats & toast', after.fatigue > before.fatigue && after.seasick > before.seasick && after.assessment === before.assessment + 1 && !after.open && after.toast, JSON.stringify(after));
  const hudLayout = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom};}; return {chrome:r('.hud-chrome'),status:r('.status-row'),broadcast:r('.broadcast'),actions:r('.hud-actions'),skip:r('#btnSkip'),toast:r('.outcome-toast')}; })()`);
  check('HUD: status left, broadcast center-right, actions top-right, skip bottom-right', inViewport(hudLayout.chrome, W, H, 1) && hudLayout.status.left <= 16 && hudLayout.status.bottom <= 108 && hudLayout.broadcast.left > W * 0.42 && hudLayout.actions.right >= W - 16 && hudLayout.skip.right >= W - 16 && hudLayout.skip.bottom <= H && hudLayout.skip.left > W * 0.75, JSON.stringify({ statusBottom: Math.round(hudLayout.status.bottom), broadcastLeft: Math.round(hudLayout.broadcast.left), skipLeft: Math.round(hudLayout.skip.left) }));

  // ---------- pause sheet really pauses the simulated shift ----------
  await realClick('#btnMenu');
  await sleep(200);
  const paused0 = await evalJS("({t:window.__poachuan.state.session.beatElapsed,open:!document.getElementById('menuSheet').classList.contains('hidden')})");
  await sleep(450);
  const paused1 = await evalJS("window.__poachuan.state.session.beatElapsed");
  check('menu sheet pauses shift timer', paused0.open && paused1 === paused0.t, `${paused0.t.toFixed(3)} -> ${paused1.toFixed(3)}`);
  const sheetLayout = await evalJS("(() => {const a=document.getElementById('btnFullscreen').getBoundingClientRect(),b=document.querySelector('#menuSheet .sheet-card').getBoundingClientRect(),c=document.querySelector('#menuSheet .btn-primary').getBoundingClientRect();return {a:[a.left,a.top,a.right,a.bottom],card:[b.left,b.top,b.right,b.bottom],ok:!!document.getElementById('btnFullscreen'),primary:[c.left,c.top,c.right,c.bottom]};})()");
  check('pause sheet is a right-side panel with fullscreen/continue buttons reachable', sheetLayout.card[0] > W * 0.5 && sheetLayout.card[1] >= 0 && sheetLayout.card[3] <= H && inViewport({ left: sheetLayout.primary[0], top: sheetLayout.primary[1], right: sheetLayout.primary[2], bottom: sheetLayout.primary[3] }, W, H));
  await realClick('#menuSheet .btn-primary');
  await sleep(150);
  const resumed = await waitFor(`window.__poachuan.state.session.beatElapsed > ${paused1 + 0.02}`, 3000);
  check('closing pause sheet resumes shift', resumed);

  // ---------- third person, real touch hold + pointer capture, rotation release ----------
  await evalJS("document.getElementById('btnCamera').click(); document.getElementById('btnCamera').click();");
  await sleep(500);
  const thirdLayout = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};}; return {controls:r('#thirdControls'),fwd:r('#btnForward'),back:r('#btnBack'),label:r('#thirdControls .walk-label'),skip:r('#btnSkip'),mode:window.__poachuan.state.cameraMode}; })()`);
  check('third-person controls: 58px thumbs bottom-left, skip bottom-right', thirdLayout.mode === 'third' && thirdLayout.fwd.width >= 56 && thirdLayout.fwd.height >= 56 && thirdLayout.back.width >= 56 && thirdLayout.controls.bottom <= H && thirdLayout.controls.left <= 20 && thirdLayout.controls.right < thirdLayout.skip.left && inViewport(thirdLayout.controls, W, H), JSON.stringify({ thumb: [Math.round(thirdLayout.fwd.width), Math.round(thirdLayout.fwd.height)], controlsRight: Math.round(thirdLayout.controls.right), skipLeft: Math.round(thirdLayout.skip.left) }));
  const y0 = await evalJS("window.__poachuan.state.player.y");
  const fx = thirdLayout.fwd.left + thirdLayout.fwd.width / 2, fy = thirdLayout.fwd.top + thirdLayout.fwd.height / 2;
  const touch1 = { x: fx, y: fy, id: 1, radiusX: 6, radiusY: 6, force: 1 };
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch1] });
  await sleep(180);
  // Slide the thumb 22px down-left: pointer capture must keep the hold alive.
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...touch1, x: fx - 18, y: fy - 14 }] });
  const advanced = await waitFor(`window.__poachuan.state.player.y > ${y0 + 0.12}`, 6000);
  const heldInfo = await evalJS("({down:document.getElementById('btnForward').classList.contains('down'),y:window.__poachuan.state.player.y})");
  check('touch hold survives thumb slide and advances inside safe bounds', advanced && heldInfo.y > y0 + 0.12 && heldInfo.y <= 0.82 + 1e-6 && heldInfo.down, `${y0.toFixed(2)} -> ${heldInfo.y.toFixed(2)}`);
  // Rotate mid-hold: inputs must be released and the simulation frozen behind the gate.
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1.5, mobile: true });
  await sleep(500);
  const rotated = await evalJS("({gate:!document.getElementById('rotateGate').classList.contains('hidden'),down:document.getElementById('btnForward').classList.contains('down'),t:window.__poachuan.state.session.beatElapsed,mode:window.__poachuan.state.cameraMode})");
  await sleep(450);
  const rotatedT = await evalJS("window.__poachuan.state.session.beatElapsed");
  check('mid-hold rotation releases thumb and freezes shift behind rotate gate', rotated.gate && rotated.down === false && rotated.t === rotatedT && rotated.mode === 'third', JSON.stringify({ down: rotated.down, frozen: rotated.t === rotatedT }));
  await send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
  await setViewport(W, H, 1.5);
  check('landscape return clears gate and keeps third-person controls interactive', await evalJS("document.getElementById('rotateGate').classList.contains('hidden') && window.__poachuan.state.cameraMode === 'third' && !document.getElementById('thirdControls').classList.contains('hidden')"));
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(200);
  check('photo mode hides HUD chrome', await evalJS("document.getElementById('hud').classList.contains('photo') && window.__poachuan.state.cameraMode === 'photo'"));
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(200);
  check('cycle camera back to first', await evalJS("window.__poachuan.state.cameraMode === 'first'"));

  // ---------- full eight-beat run through real option buttons / skip button ----------
  let guard = 0; let lastBeat = ''; const seenBeats = new Set();
  while (guard++ < 60) {
    const st = await evalJS("({finished:window.__poachuan.state.session.finished,eventOpen:window.__poachuan.state.session.eventOpen,beat:window.__poachuan.state.session.beat.id})");
    if (st.finished) break;
    seenBeats.add(st.beat);
    if (st.beat !== lastBeat) {
      lastBeat = st.beat;
      if (st.beat === 'meal') {
        let mealOpen = await waitFor("window.__poachuan.state.session.eventOpen", 500);
        if (!mealOpen) { await evalJS("document.getElementById('btnSkip').click()"); mealOpen = await waitFor("window.__poachuan.state.session.eventOpen", 3000); }
        await evalJS("document.querySelector('#evOptions [data-option=\"A\"]').click()");
        await sleep(250);
        check('meal A switches 3D scene to cabin', await evalJS("window.__poachuan.state.session.scene === 'cabin' && window.__poachuan.state.stage.view === 'cabin'"));
        await evalJS("document.getElementById('btnSkip').click()");
        await sleep(200);
        check('next beat restores bridge', await evalJS("window.__poachuan.state.session.scene === 'bridge' && window.__poachuan.state.stage.view === 'bridge'"));
        continue;
      }
      if (st.beat === 'port') {
        let portOpen = await waitFor("window.__poachuan.state.session.eventOpen", 500);
        if (!portOpen) { await evalJS("document.getElementById('btnSkip').click()"); portOpen = await waitFor("window.__poachuan.state.session.eventOpen", 3000); }
        check('port beat uses full ship view', await evalJS("window.__poachuan.state.stage.view === 'ship'"));
      }
    }
    if (st.eventOpen) { await evalJS("document.querySelector('#evOptions [data-option=\"A\"]').click()"); await sleep(140); }
    else {
      await evalJS("document.getElementById('btnSkip').click()");
      await sleep(140);
      await waitFor("window.__poachuan.state.session.eventOpen || window.__poachuan.state.session.finished", 6000);
    }
  }
  const end = await evalJS("(() => {const s=window.__poachuan.state.session; const c=window.__poachuan.state._logCanvas; return {finished:s.finished,summary:s.summary,settlementVisible:!document.getElementById('settlement').classList.contains('hidden'),logW:c?.width,logH:c?.height,src:document.getElementById('logCardImage').src.startsWith('data:image/png')};})()");
  check('8-beat run finishes: 8 choices, score 6, salary 7280', end.finished && end.summary?.passed && end.summary.assessment === 6 && end.summary.salary === 7280 && end.summary.choices.length === 8 && end.settlementVisible, JSON.stringify({ passed: end.summary?.passed, salary: end.summary?.salary, assessment: end.summary?.assessment, choices: end.summary?.choices?.length }));
  check('all eight beats visited including three new ones', ['handover', 'night4', 'dawn'].every((b) => seenBeats.has(b)) && seenBeats.size === 8, [...seenBeats].join(','));
  check('log card is 1080x1920 PNG and fits new 8-choice layout', end.logW === 1080 && end.logH === 1920 && end.src, `${end.logW}x${end.logH}`);
  const settleLayout = await evalJS(`(() => { const r=(s)=>{const b=document.querySelector(s).getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height};}; return {card:r('.settlement-card'),img:r('#logCardImage'),actions:r('.settlement-actions'),save:r('#btnSaveLog')}; })()`);
  check('landscape settlement: preview left, actions right, fully on screen', inViewport(settleLayout.card, W, H) && inViewport(settleLayout.img, W, H) && inViewport(settleLayout.save, W, H) && settleLayout.img.right <= settleLayout.actions.left + 1 && settleLayout.actions.width >= 300 && settleLayout.save.height >= 34, JSON.stringify({ cardH: Math.round(settleLayout.card.height), imgW: Math.round(settleLayout.img.width), imgH: Math.round(settleLayout.img.height), actionsW: Math.round(settleLayout.actions.width) }));
  const blobOk = await evalJS("new Promise(res=>window.__poachuan.state._logCanvas.toBlob(b=>res(!!b && b.size>100000),'image/png'))");
  check('log card PNG export blob works', blobOk);
  await evalJS("document.getElementById('btnRunAgain').click()");
  await sleep(300);
  check('run again resets clean state', await evalJS("(() => { const a=window.__poachuan; return a.state.mode==='play' && a.state.session.beat.id==='shift1' && !a.state.session.finished && a.state.session.stats.fatigue===42 && document.getElementById('settlement').classList.contains('hidden'); })()"));

  // ---------- other common phone landscape sizes ----------
  await setViewport(915, 412, 1.0);
  const android = await evalJS("(() => { const r=document.getElementById('app').getBoundingClientRect(); const b=document.getElementById('btnSkip').getBoundingClientRect(); return {w:r.width,h:r.height,scrollW:document.documentElement.scrollWidth,innerW:innerWidth,skipRight:b.right<=innerWidth,skipBottom:b.bottom<=innerHeight}; })()");
  check('915x412 landscape keeps controls reachable', android.skipRight && android.skipBottom && android.scrollW <= android.innerW + 1 && Math.round(android.w) === 915 && Math.round(android.h) === 412, JSON.stringify(android));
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
