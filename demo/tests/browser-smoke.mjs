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
  '--window-size=412,915', 'about:blank',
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
    await sleep(100);
  }
  return false;
}
async function realClick(selector) {
  const r = await evalJS(`(() => { const e=document.querySelector(${JSON.stringify(selector)}); if(!e) return null; const b=e.getBoundingClientRect(); return {x:b.left+b.width/2,y:b.top+b.height/2}; })()`);
  if (!r) throw new Error('realClick: missing ' + selector);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(100);
}
const results = [];
const check = (name, cond, extra = '') => { results.push({ name, pass: !!cond, extra }); console.log(cond ? 'PASS' : 'FAIL', name, extra); };
try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1.5, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await send('Page.navigate', { url: DEMO_URL + '?smoke=' + Date.now() });
  for (let i = 0; i < 100; i++) {
    if (await evalJS("!!(window.__poachuan && window.__poachuan.state.mode === 'title')").catch(() => false)) break;
    await sleep(200);
  }
  await sleep(500);
  check('load title', await evalJS("document.getElementById('titleScreen').offsetParent !== null && document.getElementById('fatal').textContent === ''"));
  const renderInfo = await evalJS("(() => { const r=window.__poachuan.state.stage.renderer.info; return {calls:r.render.calls, triangles:r.render.triangles, geometries:r.memory.geometries, textures:r.memory.textures, width:document.getElementById('scene').width, height:document.getElementById('scene').height}; })()");
  check('render budget sane', renderInfo.triangles > 1000 && renderInfo.triangles < 70000 && renderInfo.calls < 50 && renderInfo.geometries >= 13, JSON.stringify(renderInfo));

  // Real DOM clicks: gallery tabs
  await realClick('#btnGallery');
  await sleep(350);
  check('gallery opens via click', await evalJS("window.__poachuan.state.mode === 'gallery' && !document.getElementById('galleryUI').classList.contains('hidden')"));
  for (const tab of ['ship', 'engine', 'bridge', 'corridor', 'cabin', 'character']) {
    await sleep(200);
    await evalJS(`document.querySelector('#galleryTabs [data-tab="${tab}"]').click()`);
    await sleep(220);
    const v = await evalJS("window.__poachuan.state.galleryTab");
    check('gallery tab ' + tab, v === tab);
  }
  await evalJS("document.querySelector('#characterActions [data-rig=\"idle\"]').click()");
  await sleep(150);
  check('rig button idle', (await evalJS("window.__poachuan.state.galleryRig.mode")) === 'idle');
  await evalJS("document.querySelector('#characterActions [data-rig=\"carry\"]').click()");
  await sleep(900);
  check('rig button carry shows crate', await evalJS("window.__poachuan.state.galleryRig.mode === 'carry' && window.__poachuan.state.stage.rig.crate.visible"));
  await evalJS("document.getElementById('btnGalleryBack').click()");
  await sleep(250);
  check('gallery back to title', await evalJS("window.__poachuan.state.mode === 'title'"));

  // Start via click
  await realClick('#btnStart');
  await sleep(250);
  check('start button enters run', await evalJS("window.__poachuan.state.mode === 'play' && window.__poachuan.state.session.beat.id === 'shift1'"));
  const eventReady = await waitFor("window.__poachuan.state.session.eventOpen && document.querySelectorAll('#evOptions .option-btn').length === 2");
  check('event modal shown', eventReady);
  const before = await evalJS("(() => {const s=window.__poachuan.state.session; return {fatigue:s.stats.fatigue,seasick:s.stats.seasick,assessment:s.assessment};})()");
  await realClick('#evOptions [data-option="A"]');
  await sleep(350);
  const after = await evalJS("(() => {const s=window.__poachuan.state.session; return {fatigue:s.stats.fatigue,seasick:s.stats.seasick,assessment:s.assessment,open:s.eventOpen,toast:!document.getElementById('outcomeToast').classList.contains('hidden')};})()");
  check('DOM option A updates stats & toast', after.fatigue > before.fatigue && after.seasick > before.seasick && after.assessment === before.assessment + 1 && !after.open && after.toast, JSON.stringify(after));

  // Camera cycle via click, third person, hold pointer event
  await evalJS("document.getElementById('btnCamera').click()");
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(500);
  check('third person controls visible', await evalJS("window.__poachuan.state.cameraMode === 'third' && !document.getElementById('thirdControls').classList.contains('hidden')"));
  const y0 = await evalJS("window.__poachuan.state.player.y");
  await evalJS("document.getElementById('btnForward').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:7,pointerType:'touch'}))");
  // Software WebGL in headless CI can dip below 20 fps; poll until the player
  // actually advances instead of assuming wall-clock frame throughput.
  const advanced = await waitFor(`window.__poachuan.state.player.y > ${y0 + 0.15}`, 5000);
  await evalJS("document.getElementById('btnForward').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:7,pointerType:'touch'}))");
  const y1 = await evalJS("window.__poachuan.state.player.y");
  check('hold walk button moves inside safe bounds', advanced && y1 > y0 + 0.15 && y1 <= 0.82, `${y0.toFixed(2)} -> ${y1.toFixed(2)}`);
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(160);
  check('photo mode hides HUD chrome', await evalJS("document.getElementById('hud').classList.contains('photo') && window.__poachuan.state.cameraMode === 'photo'"));
  await evalJS("document.getElementById('btnCamera').click()");
  await sleep(160);
  check('cycle camera back to first', await evalJS("window.__poachuan.state.cameraMode === 'first'"));

  // Fast complete run via UI skip/choice buttons (real DOM clicks)
  let guard = 0; let lastBeat = '';
  while (guard++ < 40) {
    const st = await evalJS("({finished:window.__poachuan.state.session.finished,eventOpen:window.__poachuan.state.session.eventOpen,beat:window.__poachuan.state.session.beat.id,hidden:document.getElementById('settlement').classList.contains('hidden')})");
    if (st.finished) break;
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
    if (st.eventOpen) { await evalJS("document.querySelector('#evOptions [data-option=\"A\"]').click()"); await sleep(160); }
    else {
      await evalJS("document.getElementById('btnSkip').click()");
      await sleep(160);
      await waitFor("window.__poachuan.state.session.eventOpen || window.__poachuan.state.session.finished", 6000);
    }
  }
  const end = await evalJS("(() => {const s=window.__poachuan.state.session; const c=window.__poachuan.state._logCanvas; return {finished:s.finished,summary:s.summary,settlementVisible:!document.getElementById('settlement').classList.contains('hidden'),logW:c?.width,logH:c?.height,src:document.getElementById('logCardImage').src.startsWith('data:image/png')};})()");
  check('run finishes with settlement and 1080x1920 log card', end.finished && end.summary?.passed && end.settlementVisible && end.logW === 1080 && end.logH === 1920 && end.src, JSON.stringify({ passed: end.summary?.passed, salary: end.summary?.salary, dims: [end.logW, end.logH] }));
  const blobOk = await evalJS("new Promise(res=>window.__poachuan.state._logCanvas.toBlob(b=>res(!!b && b.size>100000),'image/png'))");
  check('log card PNG export blob works', blobOk);
  // run again resets cleanly
  await evalJS("document.getElementById('btnRunAgain').click()");
  await sleep(300);
  check('run again resets clean state', await evalJS("(() => { const a=window.__poachuan; return a.state.mode==='play' && a.state.session.beat.id==='shift1' && !a.state.session.finished && a.state.session.stats.fatigue===42 && document.getElementById('settlement').classList.contains('hidden'); })()"));
  // Landscape/short viewport sanity: no horizontal overflow of core controls
  await send('Emulation.setDeviceMetricsOverride', { width: 915, height: 412, deviceScaleFactor: 1, mobile: true });
  await sleep(350);
  const landscape = await evalJS("(() => {const r=document.getElementById('app').getBoundingClientRect(); const b=document.getElementById('btnSkip').getBoundingClientRect(); return {w:r.width,h:r.height,scrollW:document.documentElement.scrollWidth,innerW:innerWidth,skipRight:b.right<=innerWidth,skipBottom:b.bottom<=innerHeight};})()");
  check('landscape viewport keeps controls reachable', landscape.skipRight && landscape.skipBottom && landscape.scrollW <= landscape.innerW + 1, JSON.stringify(landscape));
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
