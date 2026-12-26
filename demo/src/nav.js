// v1.18 第一人称实体碰撞与门窗互动（纯数据 + 纯函数，无 DOM / Three 依赖）。
// 所有坐标均为 Sculta 房间局部坐标（X 向右 / Y 向前 / Z 向上，单位米），
// 与 cabin_* / bridge_* / corridor_* 资产包围盒同一套坐标；main.js 把玩家
// 的偏移量 (x 横向 / fwd 前向) 经 Stage 同一套相机基向量换算到房间坐标后判定。
//
// 说明：玩家碰撞半径 0.18m；区域 bounds 已预留贴墙余量。热点 (hotspots) 是
// 门 / 窗的交互点，进入半径后 HUD 显示「互动 [E]」，点击或按 E 触发。

export const PLAYER_RADIUS = 0.18;
export const NPC_RADIUS = 0.36;

export const ROOM_NAV = Object.freeze({
  cabin: Object.freeze({
    area: Object.freeze({ x0: -1.92, x1: 1.98, y0: -1.76, y1: 1.86 }),
    solids: Object.freeze([
      // 床（cabin_bed_teal 0.93..1.91 × -0.78..1.40）
      Object.freeze({ name: '床', x0: 0.93, x1: 1.91, y0: -0.78, y1: 1.40 }),
      // 书桌（cabin_desk_wood/teal -1.96..-0.56 × 1.44..2.12）
      Object.freeze({ name: '书桌', x0: -1.96, x1: -0.56, y0: 1.44, y1: 2.12 }),
      // 圆凳（cabin_stool_seat -1.41..-0.95 × 0.93..1.39）
      Object.freeze({ name: '圆凳', x0: -1.41, x1: -0.95, y0: 0.93, y1: 1.39 }),
    ]),
    hotspots: Object.freeze([
      Object.freeze({ id: 'cabinDoor', kind: 'door', x: -1.35, y: -1.88, r: 0.62, label: '🚪 推门去驾驶台' }),
      Object.freeze({ id: 'cabinWindow', kind: 'window', x: -0.20, y: 2.06, r: 0.72, label: '🪟 看看舷窗外' }),
    ]),
  }),
  corridor: Object.freeze({
    area: Object.freeze({ x0: -0.62, x1: 0.62, y0: -3.30, y1: 0.95 }),
    solids: Object.freeze([]),
    hotspots: Object.freeze([
      Object.freeze({ id: 'corridorPorthole', kind: 'window', x: -0.76, y: -2.25, r: 0.85, label: '🪟 凑近舷窗看外面' }),
      Object.freeze({ id: 'corridorLeftDoor', kind: 'door', x: -0.74, y: -1.55, r: 0.72, label: '🚪 试推左舷舱门' }),
      Object.freeze({ id: 'corridorRightDoor', kind: 'door', x: 0.74, y: 0.20, r: 0.90, label: '🚪 试推右舷休息舱门' }),
    ]),
  }),
  bridge: Object.freeze({
    area: Object.freeze({ x0: -2.50, x1: 2.50, y0: -2.72, y1: 1.12 }),
    solids: Object.freeze([
      // 主操纵台 / 海图桌（bridge_console_body -2.68..2.68 × 1.37..2.32）
      Object.freeze({ name: '操纵台', x0: -2.68, x1: 2.68, y0: 1.37, y1: 2.32 }),
    ]),
    hotspots: Object.freeze([
      Object.freeze({ id: 'bridgeWindow', kind: 'window', x: 0, y: 2.90, r: 2.15, label: '🪟 扶着仪表台看前窗' }),
      Object.freeze({ id: 'bridgeRearDoor', kind: 'door', x: -2.62, y: -2.62, r: 1.05, label: '🚪 试推驾驶台后舱门' }),
    ]),
  }),
});

// 窗外说明（互动后显示 4 秒；不是过场，不暂停值班）。
export const PEEK_TEXT = Object.freeze({
  cabinWindow: '舷窗外 · 风暴夜：雨线横扫甲板，码头灯在雾里晕成两团光，能见度不足 0.5 海里。',
  corridorPorthole: '走廊舷窗外：浪头拍上主甲板，救生圈被震得轻晃，雨点砸得舷窗发白。',
  bridgeWindow: '驾驶台前窗：雨刮左右来回，船首灯在雾里一明一灭，海岸线只剩一条虚边。',
});

// 门后提示（宿舍门在开场时直接触发 leaveCabin；其余门只给出现场反馈）。
export const DOOR_TEXT = Object.freeze({
  cabinDoor: '舱门外就是驾驶台，推门去接班。',
  corridorLeftDoor: '左舷舱门锁着：值班期间不能串舱，回驾驶台盯仪表。',
  corridorRightDoor: '右舷舱门后是船员休息舱，交班后才能回去。',
  bridgeRearDoor: '驾驶台后门通往生活区走廊，值班中不能离岗。',
});

// 与 Stage 第一人称相机相同的水平基向量（viewDef.camLocal / lookLocal）。
export function fpBasis(viewDef) {
  if (!viewDef || !viewDef.camLocal || !viewDef.lookLocal) return null;
  const cx = viewDef.camLocal[0], cy = viewDef.camLocal[1];
  let dx = viewDef.lookLocal[0] - cx, dy = viewDef.lookLocal[1] - cy;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  // 屏幕右方向 = 前向顺时针 90°（与 Stage.updateCamera 的 right = fwd × up 等价）
  return { cx, cy, dx, dy, rx: dy, ry: -dx };
}

// 玩家偏移 (x 横向 / fwd 前向，米) → 房间局部坐标 {x, y}
export function localPoint(basis, x, fwd) {
  if (!basis) return null;
  const ox = Number(x) || 0, of = Number(fwd) || 0;
  return { x: basis.cx + basis.rx * ox + basis.dx * of, y: basis.cy + basis.ry * ox + basis.dy * of };
}

// 真实实体碰撞：区域边界 + 家具 AABB + 动态圆（NPC）。
// 返回 null 表示可站立；否则返回阻挡原因（便于测试与调试）。
export function navBlocked(nav, lx, ly, circles = []) {
  if (!nav) return null;
  const a = nav.area;
  if (lx < a.x0 || lx > a.x1 || ly < a.y0 || ly > a.y1) return 'bounds';
  for (const s of nav.solids || []) {
    if (s.r) {
      if (Math.hypot(lx - s.x, ly - s.y) < s.r + PLAYER_RADIUS) return s.name || 'solid';
    } else {
      const cx = Math.min(s.x1, Math.max(s.x0, lx));
      const cy = Math.min(s.y1, Math.max(s.y0, ly));
      if (Math.hypot(lx - cx, ly - cy) < PLAYER_RADIUS) return s.name || 'solid';
    }
  }
  for (const c of circles) {
    if (!c || c.visible === false) continue;
    if (Math.hypot(lx - c.x, ly - c.y) < (c.r || NPC_RADIUS) + PLAYER_RADIUS) return c.name || 'npc';
  }
  return null;
}

// 最近的可交互门/窗热点（超出半径返回 null）。
export function nearestHotspot(nav, lx, ly) {
  if (!nav) return null;
  let best = null, bestD = Infinity;
  for (const h of nav.hotspots || []) {
    const d = Math.hypot(lx - h.x, ly - h.y);
    if (d <= h.r && d < bestD) { best = h; bestD = d; }
  }
  return best;
}

// 单轴移动（先横后前，碰撞分轴滑动）：返回新的 offset 与是否被挡。
export function moveWithCollision(nav, basis, x, fwd, dx, df, circles = []) {
  const inBounds = (ox, of) => {
    const p = localPoint(basis, ox, of);
    return p ? !navBlocked(nav, p.x, p.y, circles) : true;
  };
  let nx = x, nf = fwd, blockedX = false, blockedFwd = false;
  const tx = x + dx;
  if (inBounds(tx, fwd)) nx = tx; else blockedX = true;
  const tf = fwd + df;
  if (inBounds(nx, tf)) nf = tf; else blockedFwd = true;
  return { x: nx, fwd: nf, blockedX, blockedFwd };
}
