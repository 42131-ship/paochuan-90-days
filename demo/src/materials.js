import * as THREE from '../vendor/three.module.min.js';

// v1.18 「暖绘本工装手办」色板：在 v1.15 基础上去饱和、压暗一档，减少塑料玩具感。
// 几何仍全部来自 Sculta Rattle OBJ；这里只决定每个命名色组的 PBR 外观。
// 口径：暖粉彩低反差、哑光搪胶/缎面漆（金属度≈0）、暗部靠柔和自发光抬亮，
// 不再使用近黑深青与镜面金属。逐模型改色走下方 MODEL_PALETTE_OVERRIDES。
export const PALETTE = {
  // 船体与品牌色
  hull_orange: 0xd9773f,
  hull_red: 0xc85d46,
  // 墙与中性
  cream: 0xf1e4cb,
  // 青绿系
  trim_teal: 0x2c7f7a,
  engine_teal: 0x3a7782,
  // 集装箱水果色
  container_coral: 0xd9614e,
  coral: 0xd9614e,
  container_yellow: 0xe6b84f,
  accent: 0xe9bd5e,
  container_blue: 0x4f8fb5,
  container_teal: 0x3a9d95,
  container_cream: 0xe9d8b4,
  mint: 0x8fcfc0,
  stage_mint: 0x7fc2af,
  // 深色（抬亮 + 偏蓝莓/可可，近黑不再出现）
  dash_navy: 0x30495c,
  floor_slate: 0x718f93,
  console_gold: 0xd9b877,
  wood_warm: 0xb98252,
  // v1.15 新增
  floor_wood: 0xb98b5f,
  wall_sage: 0xa8c3b1,
  wall_butter: 0xead6ae,
  cocoa: 0x5b4536,
  leaf_green: 0x7fae78,
  // 角色
  skin: 0xe7b992,
  blush: 0xd98d7c,
  hair: 0x4e3a2e,
  boots: 0x4a3d33,
  overalls: 0x2d6671,
  shirt: 0xd96a3c,
  eye_white: 0xf7f1e6,
  ink: 0x232b30,
  gauge_cream: 0xfff6de,
  needle_orange: 0xff7a4a,
  lamp_orange: 0xff9b5a,
  warm_light: 0xffe3a0,
  photo_gold: 0xf8da8e,
  sprout_green: 0x7bb174,
  glass_navy: 0x356379,
  glass_clear: 0xd2e7e4,
};

// v1.15 逐模型改色（模型 id → 色板 key）。不改 OBJ / index.json：
// assets.js:loadAssetLibrary 读库时套到 lib.byId[id].color 上，所有运行时材质、
// 船员附件着色与 3D 工位都走同一份结果。
export const MODEL_PALETTE_OVERRIDES = Object.freeze({
  // 蜂蜜枫木地板与木甲板/木栈道（室内比金属地更有「家」的温度）
  bridge_floor: 'floor_wood',
  corridor_floor: 'floor_wood',
  work_cargo_deck: 'floor_wood',
  work_maint_floor: 'floor_wood',
  work_steer_floor: 'floor_wood',
  work_sep_floor: 'floor_wood',
  work_hand_floor: 'floor_wood',
  work_meal_floor: 'floor_wood',
  work_wash_floor: 'floor_wood',
  work_horn_deck: 'floor_wood',
  port_quay: 'floor_wood',
  // 分场景墙面（湖水深青 → 黄油 / 鼠尾草）
  work_meal_wall: 'wall_butter',
  work_wash_wall: 'wall_sage',
  work_hand_wall: 'wall_butter',
  // 小件点缀
  work_maint_mat: 'leaf_green',
  work_meal_mat: 'leaf_green',
  work_wash_mat: 'accent',
  work_cargo_bollard: 'dash_navy',
  work_bg_teal_bars: 'dash_navy',
  work_bg_coral_bars: 'dash_navy',
  port_land: 'leaf_green',
});

// 哑光搪胶 / 缎面漆：金属度几乎归零，靠粗糙度区分塑料、木、布与黄铜。
const PBR = {
  hull_orange: { roughness: 0.56, metalness: 0.02 },
  hull_red: { roughness: 0.58, metalness: 0.02 },
  cream: { roughness: 0.84, metalness: 0.0 },
  trim_teal: { roughness: 0.56, metalness: 0.04 },
  engine_teal: { roughness: 0.68, metalness: 0.04 },
  container_coral: { roughness: 0.58, metalness: 0.03 },
  coral: { roughness: 0.58, metalness: 0.03 },
  container_yellow: { roughness: 0.58, metalness: 0.03 },
  accent: { roughness: 0.52, metalness: 0.04 },
  container_blue: { roughness: 0.56, metalness: 0.03 },
  container_teal: { roughness: 0.56, metalness: 0.03 },
  container_cream: { roughness: 0.78, metalness: 0.0 },
  mint: { roughness: 0.58, metalness: 0.02 },
  stage_mint: { roughness: 0.86, metalness: 0.0 },
  dash_navy: { roughness: 0.52, metalness: 0.05, emissive: 0x243a4c, emissiveIntensity: 0.35 },
  floor_slate: { roughness: 0.78, metalness: 0.03 },
  console_gold: { roughness: 0.64, metalness: 0.02 },
  wood_warm: { roughness: 0.76, metalness: 0.0 },
  floor_wood: { roughness: 0.8, metalness: 0.0 },
  wall_sage: { roughness: 0.86, metalness: 0.0 },
  wall_butter: { roughness: 0.86, metalness: 0.0 },
  cocoa: { roughness: 0.68, metalness: 0.0 },
  leaf_green: { roughness: 0.82, metalness: 0.0 },
  skin: { roughness: 0.74, metalness: 0.0 },
  blush: { roughness: 0.8, metalness: 0.0 },
  hair: { roughness: 0.66, metalness: 0.0, emissive: 0x241a13, emissiveIntensity: 0.16 },
  boots: { roughness: 0.62, metalness: 0.02 },
  overalls: { roughness: 0.84, metalness: 0.0 },
  shirt: { roughness: 0.82, metalness: 0.0 },
  eye_white: { roughness: 0.36, metalness: 0.0, emissive: 0xf3ead8, emissiveIntensity: 0.12 },
  ink: { roughness: 0.42, metalness: 0.0 },
  gauge_cream: { roughness: 0.68, metalness: 0.0, emissive: 0xfff3d2, emissiveIntensity: 0.28 },
  needle_orange: { roughness: 0.44, metalness: 0.02, emissive: 0x7a2c10, emissiveIntensity: 0.4 },
  lamp_orange: { roughness: 0.38, metalness: 0.02, emissive: 0xff7f3d, emissiveIntensity: 1.9 },
  warm_light: { roughness: 0.5, metalness: 0.0, emissive: 0xffd88a, emissiveIntensity: 1.7 },
  photo_gold: { roughness: 0.66, metalness: 0.0, emissive: 0xffd88a, emissiveIntensity: 0.22 },
  sprout_green: { roughness: 0.74, metalness: 0.0 },
  glass_navy: { roughness: 0.22, metalness: 0.02, emissive: 0x2f6a86, emissiveIntensity: 0.42 },
};

export function createMaterials() {
  const out = {};
  for (const [key, color] of Object.entries(PALETTE)) {
    if (key === 'glass_clear') {
      out[key] = new THREE.MeshPhysicalMaterial({
        color, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0,
        depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.5,
      });
      continue;
    }
    const p = PBR[key] || {};
    out[key] = new THREE.MeshStandardMaterial({
      color,
      roughness: p.roughness ?? 0.6,
      metalness: p.metalness ?? 0.02,
      emissive: p.emissive ?? 0x000000,
      emissiveIntensity: p.emissiveIntensity ?? 0,
      envMapIntensity: 0.55,
    });
    out[key].name = key;
  }
  return out;
}
