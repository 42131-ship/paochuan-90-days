// Consistent, role-distinguishable 3D crew (v0.8).
// Every named person uses the same Sculta Rattle rigid-segment body (char_*
// geometry, no soft skinning) plus Sculta-authored role accessories:
// captain peaked cap + gold braid/epaulettes, engineers' safety helmets,
// bosun hi-vis vest, chief engineer tool pouch. The intern (player avatar)
// gets a separate palette so it never reads as 阿岚.
//
// Multiplayer-ready boundary: CrewActor only needs (lib, materials, roleId)
// and exposes root/labelAnchor/update. A future remote player avatar is built
// by the same factory: { id, name: displayName, roleId } -> CrewActor + a
// projected name/role tag. Keep this module free of single-player state.
import * as THREE from '../vendor/three.module.min.js';
import { CharacterRig } from './character.js';
import { createModel } from './assets.js';
import { ROLES } from './game.js';
import { LIMITS } from './rigMath.js';

export const ROLE_TAGS = Object.freeze({
  intern: '实习水手',
  chiefEngineer: '轮机长',
  chiefMate: '甲板部负责人',
  bosun: '水手长',
  ratedSeafarer: '值班水手',
  captain: '全船总指挥',
});
export const CREW_ROLE_IDS = Object.freeze(['captain', 'chiefEngineer', 'chiefMate', 'bosun', 'ratedSeafarer']);

// v1.10 post micro-motions. They are additive offsets on the existing rigid
// rig (see rigMath.composePose), never a replacement pose and never a wider
// joint angle: totals stay clamped to LIMITS. The schedule is a pure function
// of the actor clock plus a per-role phase, so two runs of the same beat show
// the same motion (no Math.random, no Date).
export const MICRO_KINDS = Object.freeze(['none', 'look', 'scan', 'nod', 'attend']);
const ENTER_DUR = 0.42;

function smooth(u) {
  const t = Math.max(0, Math.min(1, u));
  return t * t * (3 - 2 * t);
}

function roleSeed(roleId) {
  let h = 2166136261;
  for (let i = 0; i < roleId.length; i++) { h ^= roleId.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
}

const PALETTES = {
  // 你（实习水手/卡带）：橙帽 + 奶白上衣 + 青绿背带裤，区别于阿岚的奶油帽+橙衣。
  intern: { cream: 'hull_orange', shirt: 'container_cream', overalls: 'trim_teal', accent: 'container_yellow' },
  // 阿岚 keep the original Sculta palette (cream cap, orange band/shirt, teal overalls).
  ratedSeafarer: {},
  // 船长：白帽(原 cream 帽体) + 深青帽箍/帽檐 + 金色帽徽/肩章 + 奶白衬衫 + 深青长裤。
  captain: { shirt: 'cream', overalls: 'dash_navy', boots: 'dash_navy', accent: 'accent' },
  // 老轨：深青衬衫 + 深青长裤 + 橙色安全帽 + 腰侧工具袋。
  chiefEngineer: { shirt: 'engine_teal', overalls: 'dash_navy', boots: 'dash_navy', accent: 'container_yellow' },
  // 大副：奶白衬衫 + 深青长裤 + 白色安全帽 + 金色肩章。
  chiefMate: { shirt: 'cream', overalls: 'dash_navy', boots: 'dash_navy', accent: 'accent' },
  // 老周：青绿背带裤 + 橙色高可视背心 + 黄色安全帽。
  bosun: { overalls: 'trim_teal', shirt: 'hull_orange', accent: 'container_yellow' },
};

export function crewMaterials(baseMaterials, roleId) {
  const overrides = PALETTES[roleId];
  if (!overrides || !Object.keys(overrides).length) return baseMaterials;
  const out = { ...baseMaterials };
  for (const [key, sourceKey] of Object.entries(overrides)) {
    if (baseMaterials[sourceKey]) out[key] = baseMaterials[sourceKey];
  }
  return out;
}

export class CrewActor {
  constructor(lib, baseMaterials, roleId) {
    if (!ROLES[roleId]) throw new Error(`Unknown crew role: ${roleId}`);
    this.roleId = roleId;
    this.role = ROLES[roleId];
    this.root = new THREE.Group();
    this.root.name = `crew-${roleId}`;
    this.materials = crewMaterials(baseMaterials, roleId);
    this.rig = new CharacterRig(lib, this.materials);
    this.rig.root.visible = true;
    this.rig.crate.visible = false;
    this.rig.setMode('idle');
    this.root.add(this.rig.root);
    this._addRoleCostume(lib);
    // Head-top anchor for the HTML name/role tag (world units after rig scale).
    this.labelAnchor = new THREE.Object3D();
    this.labelAnchor.position.set(0, 0, 2.18);
    this.rig.root.add(this.labelAnchor);
    this.micro = {
      kind: 'none', yaw: 0, pitch: 0,
      period: 4.4, duty: 0.42,
      offset: roleSeed(roleId) * 5.0,
      clock: 0, enterT: ENTER_DUR, fade: 1,
    };
  }

  _hideBaseCap() {
    for (const part of ['char_cap', 'char_cap_band']) {
      if (this.rig.parts[part]) this.rig.parts[part].visible = false;
    }
  }

  _helmet(lib, colorHex) {
    const base = this.materials.container_yellow || this.materials.accent;
    const mat = base.clone();
    mat.color.set(colorHex); mat.roughness = 0.38; mat.metalness = 0.06;
    mat.name = `helmet-${this.roleId}`;
    const mesh = new THREE.Mesh(lib.byId.npc_safety_helmet.geometry, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = `helmet-${this.roleId}`;
    return mesh;
  }

  _addRoleCostume(lib) {
    const head = this.rig.head, torso = this.rig.torso;
    const opt = { castShadow: true, receiveShadow: true };
    if (this.roleId === 'captain') {
      if (this.rig.parts.char_cap_band) this.rig.parts.char_cap_band.visible = false;
      head.add(createModel(lib, 'npc_captain_visor', this.materials, opt));
      head.add(createModel(lib, 'npc_captain_braid', this.materials, opt));
      torso.add(createModel(lib, 'npc_epaulettes', this.materials, opt));
    } else if (this.roleId === 'chiefMate') {
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xf4ecd8)); // white safety helmet
      torso.add(createModel(lib, 'npc_epaulettes', this.materials, opt));
    } else if (this.roleId === 'chiefEngineer') {
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xf28b3c)); // orange safety helmet
      torso.add(createModel(lib, 'npc_toolbelt_pouch', this.materials, opt));
    } else if (this.roleId === 'bosun') {
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xffd166)); // yellow safety helmet
      torso.add(createModel(lib, 'npc_hi_vis_vest', this.materials, opt));
    }
    // ratedSeafarer (阿岚) keeps Sculta cream cap + orange shirt + teal overalls.
  }

  /**
   * Post micro-motion for this actor: `kind` is one of MICRO_KINDS, `yaw` /
   * `pitch` are the target head offsets in radians (clamped to LIMITS), and
   * `period` / `duty` shape the on/off window so the crew looks at their work
   * now and then instead of standing like mannequins.
   */
  setMicro(cfg) {
    const m = this.micro;
    m.kind = MICRO_KINDS.includes(cfg?.kind) ? cfg.kind : 'none';
    m.yaw = Math.max(-LIMITS.headYawMax, Math.min(LIMITS.headYawMax, cfg?.yaw ?? 0));
    m.pitch = Math.max(-LIMITS.headMax, Math.min(LIMITS.headMax, cfg?.pitch ?? 0));
    m.period = Math.max(2.4, Math.min(9, cfg?.period ?? 4.4));
    m.duty = Math.max(0.25, Math.min(0.7, cfg?.duty ?? 0.42));
    return this;
  }

  /** Start the short entrance transition (turn-in + tag fade) for a new post. */
  playEnter() { this.micro.enterT = 0; return this; }

  update(dt, mode = 'idle') {
    const m = this.micro;
    const step = Math.min(Math.max(dt, 0), 0.05);
    m.clock += step;
    let w = 0;
    if (m.kind !== 'none') {
      const local = (m.clock + m.offset) % m.period;
      const span = m.period * m.duty;
      if (local < span) w = smooth(Math.sin(Math.PI * (local / span)));
    }
    let headX = m.pitch * w;
    let headY = m.yaw * w;
    let torsoY = m.yaw * 0.35 * w;
    if (m.kind === 'scan') headY = m.yaw * (0.55 * Math.sin(m.clock * 0.9 + m.offset) + 0.45);
    if (m.kind === 'nod') headX += Math.sin(m.clock * 7.0) * 0.03 * w;
    let enterYaw = 0;
    if (m.enterT < ENTER_DUR) {
      m.enterT = Math.min(ENTER_DUR, m.enterT + step);
      enterYaw = (1 - smooth(m.enterT / ENTER_DUR)) * -0.24;
    }
    m.fade = smooth(m.enterT / ENTER_DUR);
    this.rig.setAdditive({
      headX, headY: headY + enterYaw * 0.6, headZ: 0,
      torsoX: 0, torsoY: torsoY + enterYaw * 0.4, torsoZ: 0,
    });
    this.rig.update(dt, mode);
  }

  setVisible(v) { this.root.visible = !!v; }
}
