import * as THREE from '../vendor/three.module.min.js';

// Unified palette for the whole ship kit. Geometry comes from Sculta Rattle;
// these are the PBR looks applied to its named colour groups at runtime.
export const PALETTE = {
  hull_orange: 0xf28b3c,
  hull_red: 0xd9683c,
  cream: 0xfff1d2,
  trim_teal: 0x2c8f8a,
  engine_teal: 0x1f606c,
  container_coral: 0xf06449,
  coral: 0xf06449,
  container_yellow: 0xffd166,
  accent: 0xffd36e,
  container_blue: 0x3d7ea6,
  container_teal: 0x2ca6a0,
  container_cream: 0xf5e5b8,
  mint: 0x8ed9c4,
  stage_mint: 0x73cdb6,
  dash_navy: 0x173b4b,
  floor_slate: 0x224754,
  console_gold: 0xf2d08f,
  wood_warm: 0xcc8f54,
  skin: 0xf2be8a,
  blush: 0xef8a72,
  hair: 0x7a5844,
  boots: 0x173746,
  overalls: 0x1f8a8a,
  shirt: 0xf07a3a,
  eye_white: 0xfffdf2,
  ink: 0x16262e,
  gauge_cream: 0xfff6d9,
  needle_orange: 0xff6a3d,
  lamp_orange: 0xff8b3d,
  warm_light: 0xffe29a,
  photo_gold: 0xf6d47a,
  sprout_green: 0x8bcb6a,
  glass_navy: 0x123b4b,
  glass_clear: 0xc6eee7,
};

const PBR = {
  hull_orange: { roughness: 0.42, metalness: 0.06 },
  hull_red: { roughness: 0.48, metalness: 0.04 },
  cream: { roughness: 0.72, metalness: 0.0 },
  trim_teal: { roughness: 0.42, metalness: 0.15 },
  engine_teal: { roughness: 0.46, metalness: 0.3 },
  container_coral: { roughness: 0.5, metalness: 0.12 },
  coral: { roughness: 0.5, metalness: 0.12 },
  container_yellow: { roughness: 0.5, metalness: 0.1 },
  accent: { roughness: 0.45, metalness: 0.1 },
  container_blue: { roughness: 0.48, metalness: 0.12 },
  container_teal: { roughness: 0.48, metalness: 0.12 },
  container_cream: { roughness: 0.62, metalness: 0.02 },
  mint: { roughness: 0.46, metalness: 0.12 },
  stage_mint: { roughness: 0.78, metalness: 0.0 },
  dash_navy: { roughness: 0.36, metalness: 0.18 },
  floor_slate: { roughness: 0.74, metalness: 0.05 },
  console_gold: { roughness: 0.56, metalness: 0.04 },
  wood_warm: { roughness: 0.68, metalness: 0.0 },
  skin: { roughness: 0.72, metalness: 0.0 },
  blush: { roughness: 0.76, metalness: 0.0 },
  hair: { roughness: 0.58, metalness: 0.0, emissive: 0x2a1a12, emissiveIntensity: 0.35 },
  boots: { roughness: 0.55, metalness: 0.05 },
  overalls: { roughness: 0.8, metalness: 0.0 },
  shirt: { roughness: 0.78, metalness: 0.0 },
  eye_white: { roughness: 0.36, metalness: 0.0, emissive: 0xfff8e5, emissiveIntensity: 0.28 },
  ink: { roughness: 0.38, metalness: 0.0 },
  gauge_cream: { roughness: 0.62, metalness: 0.0, emissive: 0xfff0c4, emissiveIntensity: 0.16 },
  needle_orange: { roughness: 0.36, metalness: 0.1, emissive: 0x6b1b08, emissiveIntensity: 0.35 },
  lamp_orange: { roughness: 0.32, metalness: 0.05, emissive: 0xff6b2c, emissiveIntensity: 1.8 },
  warm_light: { roughness: 0.5, metalness: 0.0, emissive: 0xffd37a, emissiveIntensity: 1.5 },
  photo_gold: { roughness: 0.6, metalness: 0.0, emissive: 0xffd37a, emissiveIntensity: 0.12 },
  sprout_green: { roughness: 0.68, metalness: 0.0 },
  glass_navy: { roughness: 0.2, metalness: 0.18, emissive: 0x0b2c38, emissiveIntensity: 0.45 },
};

export function createMaterials() {
  const out = {};
  for (const [key, color] of Object.entries(PALETTE)) {
    if (key === 'glass_clear') {
      out[key] = new THREE.MeshPhysicalMaterial({
        color, transparent: true, opacity: 0.13, roughness: 0.08, metalness: 0,
        depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.5,
      });
      continue;
    }
    const p = PBR[key] || {};
    out[key] = new THREE.MeshStandardMaterial({
      color,
      roughness: p.roughness ?? 0.55,
      metalness: p.metalness ?? 0.05,
      emissive: p.emissive ?? 0x000000,
      emissiveIntensity: p.emissiveIntensity ?? 0,
    });
    out[key].name = key;
  }
  return out;
}
