import assert from 'node:assert/strict';
import {
  ROOM_NAV, PLAYER_RADIUS, NPC_RADIUS, PEEK_TEXT, DOOR_TEXT,
  fpBasis, localPoint, navBlocked, nearestHotspot, moveWithCollision,
} from '../src/nav.js';

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };

// View definitions mirrored from stage.js (base + landscape wide).
const CABIN_VIEW = { camLocal: [-1.02, -1.62, 1.55], lookLocal: [0.26, 1.78, 1.06] };
const CABIN_WIDE = { camLocal: [-1.06, -1.66, 1.55], lookLocal: [0.24, 1.74, 1.06] };
const BRIDGE_VIEW = { camLocal: [0, -2.25, 1.66], lookLocal: [0, 2.5, 1.25] };
const BRIDGE_WIDE = { camLocal: [0, -2.15, 1.64], lookLocal: [0, 2.55, 1.25] };
const CORRIDOR_VIEW = { camLocal: [0, -3.05, 1.56], lookLocal: [0, 3.0, 1.32] };
const CORRIDOR_WIDE = { camLocal: [0, -3.15, 1.56], lookLocal: [0, 3.0, 1.32] };

// 1. Basis vectors: localPoint matches the stage's right/forward convention.
{
  const b = fpBasis(BRIDGE_VIEW);
  const p0 = localPoint(b, 0, 0);
  ok(Math.abs(p0.x) < 1e-9 && Math.abs(p0.y + 2.25) < 1e-9, 'bridge origin is camera base');
  const pf = localPoint(b, 0, 0.5);
  ok(pf.y > p0.y + 0.49 && Math.abs(pf.x) < 1e-6, 'forward advances +Y in bridge');
  const pr = localPoint(b, 0.5, 0);
  ok(pr.x > p0.x + 0.49 && Math.abs(pr.y - p0.y) < 1e-6, 'right advances +X in bridge');
  const cb = fpBasis(CABIN_VIEW);
  const c0 = localPoint(cb, 0, 0);
  ok(Math.abs(c0.x + 1.02) < 1e-9 && Math.abs(c0.y + 1.62) < 1e-9, 'cabin origin is camera base');
  const cf = localPoint(cb, 0, 1.0);
  ok(cf.x > c0.x + 0.3 && cf.y > c0.y + 0.9, 'cabin forward moves diagonally into room (+X,+Y)');
}

// 2. Start positions are standable in every room (base + wide).
for (const [name, view, navKey] of [
  ['cabin base', CABIN_VIEW, 'cabin'], ['cabin wide', CABIN_WIDE, 'cabin'],
  ['bridge base', BRIDGE_VIEW, 'bridge'], ['bridge wide', BRIDGE_WIDE, 'bridge'],
  ['corridor base', CORRIDOR_VIEW, 'corridor'], ['corridor wide', CORRIDOR_WIDE, 'corridor'],
]) {
  const b = fpBasis(view);
  const p0 = localPoint(b, 0, 0);
  ok(navBlocked(ROOM_NAV[navKey], p0.x, p0.y) === null, `${name}: spawn is clear`);
}

// 3. Real solids block movement.
ok(navBlocked(ROOM_NAV.cabin, 1.4, 0.3) !== null, 'cabin bed blocks');
ok(navBlocked(ROOM_NAV.cabin, -1.2, 1.7) !== null, 'cabin desk blocks');
ok(navBlocked(ROOM_NAV.cabin, -1.15, 1.1) !== null, 'cabin stool blocks');
ok(navBlocked(ROOM_NAV.cabin, -0.2, 1.0) === null, 'cabin floor between desk and bed is walkable');
ok(navBlocked(ROOM_NAV.bridge, 0, 1.35) !== null, 'bridge console blocks');
ok(navBlocked(ROOM_NAV.bridge, 0, -1.0) === null, 'bridge floor clear');
ok(navBlocked(ROOM_NAV.bridge, 3.0, 0) === 'bounds', 'bridge walls via area bounds');
ok(navBlocked(ROOM_NAV.corridor, 0, 0) === null, 'corridor centre clear');
ok(navBlocked(ROOM_NAV.corridor, 0.8, 0) === 'bounds', 'corridor walls via area bounds');
// NPC circles (dynamic) block and can be disabled when hidden.
ok(navBlocked(ROOM_NAV.corridor, -0.42, 0.15, [{ x: -0.42, y: 0.15 }]) !== null, 'visible NPC blocks');
ok(navBlocked(ROOM_NAV.corridor, -0.42, 0.15, []) === null, 'no NPC circle leaves cell free');
ok(navBlocked(ROOM_NAV.corridor, -0.42, 0.80, [{ x: -0.42, y: 0.15 }]) === null, 'NPC only blocks within radius');
ok(PLAYER_RADIUS > 0.1 && NPC_RADIUS > PLAYER_RADIUS);

// 4. Collision stops at console edge instead of passing through (bridge forward walk).
{
  const b = fpBasis(BRIDGE_VIEW);
  let x = 0, fwd = 0;
  for (let i = 0; i < 600; i++) {
    const r = moveWithCollision(ROOM_NAV.bridge, b, x, fwd, 0, 0.02, []);
    x = r.x; fwd = r.fwd;
    if (r.blockedFwd) break;
  }
  const lp = localPoint(b, x, fwd);
  ok(lp.y <= 1.12 + 1e-6 && lp.y > 1.05, `bridge walk stops before console (localY=${lp.y.toFixed(3)})`);
  ok(navBlocked(ROOM_NAV.bridge, 0, lp.y + 0.05) !== null, 'next step would hit comfort/console boundary');
}

// 5. Sliding along a wall keeps the free axis (cabin: walk into desk while sliding +X).
{
  const b = fpBasis(CABIN_VIEW);
  let x = 0, fwd = 0;
  // Move toward the desk diagonally; forward gets blocked by the desk, right stays free until bed.
  for (let i = 0; i < 400; i++) {
    const r = moveWithCollision(ROOM_NAV.cabin, b, x, fwd, 0.015, 0.02, []);
    x = r.x; fwd = r.fwd;
  }
  const lp = localPoint(b, x, fwd);
  ok(navBlocked(ROOM_NAV.cabin, lp.x, lp.y) === null, 'slid position stays valid');
  ok(lp.y < 1.26 + 1e-6, 'desk stops forward progress');
}

// 6. Reachability: BFS on 4cm grid from spawn reaches every window/door hotspot radius.
function reachable(nav, b, targetHotspot, circles = []) {
  const start = localPoint(b, 0, 0);
  const step = 0.04;
  const seen = new Set();
  const q = [[Math.round(start.x / step), Math.round(start.y / step)]];
  const key = (i, j) => `${i}|${j}`;
  const inRadius = (lx, ly) => Math.hypot(lx - targetHotspot.x, ly - targetHotspot.y) <= targetHotspot.r;
  seen.add(key(q[0][0], q[0][1]));
  while (q.length) {
    const [i, j] = q.shift();
    const lx = i * step, ly = j * step;
    if (inRadius(lx, ly)) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      const k = key(ni, nj);
      if (seen.has(k)) continue;
      if (navBlocked(nav, ni * step, nj * step, circles)) continue;
      seen.add(k); q.push([ni, nj]);
    }
  }
  return false;
}
for (const [navKey, view, viewName] of [
  ['cabin', CABIN_VIEW, 'cabin base'], ['cabin', CABIN_WIDE, 'cabin wide'],
  ['bridge', BRIDGE_VIEW, 'bridge base'], ['bridge', BRIDGE_WIDE, 'bridge wide'],
  ['corridor', CORRIDOR_VIEW, 'corridor base'], ['corridor', CORRIDOR_WIDE, 'corridor wide'],
]) {
  const b = fpBasis(view);
  for (const h of ROOM_NAV[navKey].hotspots) {
    ok(reachable(ROOM_NAV[navKey], b, h), `${viewName}: hotspot ${h.id} is reachable without clipping`);
  }
}

// 7. Spawn proximity: in the cabin the door prompt is immediately in range; in bridge spawn no prompt.
{
  const cb = fpBasis(CABIN_VIEW); const cp = localPoint(cb, 0, 0);
  ok(nearestHotspot(ROOM_NAV.cabin, cp.x, cp.y)?.id === 'cabinDoor', 'cabin spawn shows door prompt');
  const bb = fpBasis(BRIDGE_VIEW); const bp = localPoint(bb, 0, 0);
  ok(nearestHotspot(ROOM_NAV.bridge, bp.x, bp.y) === null, 'bridge spawn has no prompt');
  // Standing at the console edge gives the bridge window prompt; rear-left corner gives rear door.
  ok(nearestHotspot(ROOM_NAV.bridge, 0, 1.10)?.id === 'bridgeWindow', 'bridge helm gives window prompt');
  ok(nearestHotspot(ROOM_NAV.bridge, -2.3, -2.5)?.id === 'bridgeRearDoor', 'bridge rear-left gives door prompt');
  ok(nearestHotspot(ROOM_NAV.corridor, -0.55, -2.25)?.id === 'corridorPorthole', 'corridor porthole prompt');
  ok(nearestHotspot(ROOM_NAV.corridor, -0.5, -1.55)?.id === 'corridorLeftDoor', 'corridor left door prompt');
  ok(nearestHotspot(ROOM_NAV.corridor, 0.55, 0.2)?.id === 'corridorRightDoor', 'corridor right door prompt');
  // Window cannot be reached from the far side of the bed (transparent wall shortcut).
  ok(nearestHotspot(ROOM_NAV.cabin, 1.5, 0.5) === null, 'no prompt inside furniture');
}

// 8. Copy/data integrity.
for (const id of ['cabinWindow', 'corridorPorthole', 'bridgeWindow']) ok(PEEK_TEXT[id]?.length > 15, `peek copy ${id}`);
for (const id of ['cabinDoor', 'corridorLeftDoor', 'corridorRightDoor', 'bridgeRearDoor']) ok(DOOR_TEXT[id]?.length > 8, `door copy ${id}`);
for (const [key, nav] of Object.entries(ROOM_NAV)) {
  ok(nav.area.x1 > nav.area.x0 && nav.area.y1 > nav.area.y0, `${key} area valid`);
  for (const h of nav.hotspots) ok(Number.isFinite(h.x) && Number.isFinite(h.y) && h.r > 0 && typeof h.label === 'string');
}

console.log(`nav tests passed: ${checks} assertions`);
