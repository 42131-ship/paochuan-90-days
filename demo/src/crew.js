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
import { ROSTER, rankById } from './roster.js';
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

// v1.13: the 13 non-core roster posts get their own 3D actors in a separate
// layer. The six named core crew (ROLES / CREW_ROLE_IDS) stay untouched in
// CREW_SLOTS and CREW_SCHEDULE; these actors only stand in the roster gallery
// lineup (and cadetDeck mirrors the player intern in the deck lineup).
export const ROSTER_CREW_IDS = Object.freeze(ROSTER.filter((r) => !r.roleId).map((r) => r.id));
export const ROSTER_CAST_IDS = Object.freeze(['cadetDeck', ...ROSTER_CREW_IDS]);
export const ROSTER_CREW_NAMES = Object.freeze({
  secondMate: '二副', thirdMate: '三副', carpenter: '木工', qm: '舵工', welder: '焊工',
  secondEngineer: '大管', thirdEngineer: '二管', fourthEngineer: '三管', eto: '电机员',
  oiler: '值班机工', cadetEngine: '实习机工', cook: '大厨', steward: '大台', cadetDeck: '实习水手',
});
export const ROSTER_CREW_TAGS = Object.freeze({
  secondMate: '海图导航', thirdMate: '救生消防', carpenter: '木作测量',
  qm: '手操舵', welder: '电焊气割', secondEngineer: '主机推进',
  thirdEngineer: '辅机燃油', fourthEngineer: '泵系防污染',
  eto: '电气自动化', oiler: '机舱巡检', cadetEngine: '跟班轮岗',
  cook: '伙食厨房', steward: '生活服务', cadetDeck: '跟班学习',
});

// Resolve either a core ROLES key or a roster post id into the identity used by
// name tags and suit palettes. Returns null for unknown ids.
export function crewIdentity(roleId) {
  if (ROLES[roleId]) {
    return {
      roleId, core: true,
      name: roleId === 'intern' ? '你' : ROLES[roleId].name,
      tag: ROLE_TAGS[roleId] || ROLES[roleId].short,
      color: ROLES[roleId].color,
      role: ROLES[roleId],
    };
  }
  const rank = rankById(roleId);
  if (!rank) return null;
  return {
    roleId, core: false,
    name: ROSTER_CREW_NAMES[roleId] || rank.short,
    tag: ROSTER_CREW_TAGS[roleId] || rank.title,
    color: rank.color,
    rank,
  };
}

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
  // v1.15 动森式配色：暖可可短靴 + 珊瑚/杏橙/黄油/薄荷/天蓝/葡萄紫，全船合影是一套色。
  // 你（实习水手/卡带）：杏橙帽 + 香草奶油上衣 + 蜜桃青背带裤，区别于阿岚的奶油帽+橙衣。
  intern: { cream: 'hull_orange', shirt: 'container_cream', overalls: 'trim_teal', accent: 'container_yellow' },
  // 阿岚 keep the original Sculta palette (cream cap, orange band/shirt, teal overalls).
  ratedSeafarer: {},
  // 船长：白帽(原 cream 帽体) + 蓝莓帽箍/帽檐 + 金色帽徽/肩章 + 香草衬衫 + 蓝莓长裤。
  captain: { shirt: 'cream', overalls: 'dash_navy', boots: 'cocoa', accent: 'accent' },
  // 老轨：湖水青衬衫 + 蓝莓长裤 + 杏橙安全帽 + 腰侧工具袋。
  chiefEngineer: { shirt: 'engine_teal', overalls: 'dash_navy', boots: 'cocoa', accent: 'container_yellow' },
  // 大副：香草衬衫 + 蓝莓长裤 + 白色安全帽 + 金色肩章。
  chiefMate: { shirt: 'cream', overalls: 'dash_navy', boots: 'cocoa', accent: 'accent' },
  // 老周：蜜桃青背带裤 + 杏橙高可视背心 + 黄油安全帽。
  bosun: { overalls: 'trim_teal', shirt: 'hull_orange', accent: 'container_yellow' },
  // v1.13 全船配员 13 岗 + 列队替身：与六名核心同骨架、按部门/职务区分衣色。
  cadetDeck: { shirt: 'engine_teal', overalls: 'trim_teal', accent: 'container_yellow' },
  secondMate: { shirt: 'cream', overalls: 'container_blue', boots: 'cocoa', accent: 'accent' },
  thirdMate: { shirt: 'cream', overalls: 'dash_navy', boots: 'cocoa', accent: 'container_coral' },
  carpenter: { shirt: 'container_cream', overalls: 'trim_teal', accent: 'wood_warm' },
  qm: { shirt: 'container_blue', overalls: 'trim_teal', accent: 'container_yellow' },
  welder: { shirt: 'container_teal', overalls: 'dash_navy', boots: 'cocoa', accent: 'hull_red' },
  secondEngineer: { shirt: 'engine_teal', overalls: 'dash_navy', boots: 'cocoa', accent: 'accent' },
  thirdEngineer: { shirt: 'trim_teal', overalls: 'dash_navy', boots: 'cocoa', accent: 'container_yellow' },
  fourthEngineer: { shirt: 'engine_teal', overalls: 'trim_teal', accent: 'mint' },
  eto: { shirt: 'container_cream', overalls: 'dash_navy', boots: 'cocoa', accent: 'container_blue' },
  oiler: { shirt: 'trim_teal', overalls: 'floor_slate', accent: 'container_yellow' },
  cadetEngine: { shirt: 'engine_teal', overalls: 'trim_teal', accent: 'container_yellow' },
  cook: { shirt: 'cream', overalls: 'dash_navy', boots: 'cocoa', accent: 'container_coral' },
  steward: { shirt: 'cream', overalls: 'container_teal', boots: 'cocoa', accent: 'wood_warm' },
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

// v1.16 上船物资盘点：实习水手「你」的四套可换配色（对应参考图 3 的换色面板）。
// 只换 cap(cream) / shirt / overalls / accent 四个色道，脸、头发、靴子保持同一套。
export const OUTFIT_PRESETS = Object.freeze({
  apricot: { label: '杏橙水手', short: '杏橙', color: '#f58c52', cream: 'hull_orange', shirt: 'container_cream', overalls: 'trim_teal', accent: 'container_yellow' },
  berry: { label: '莓果汽水', short: '莓果', color: '#f8715c', cream: 'container_coral', shirt: 'container_cream', overalls: 'dash_navy', accent: 'container_yellow' },
  mint: { label: '薄荷海风', short: '薄荷', color: '#9de5d1', cream: 'mint', shirt: 'container_cream', overalls: 'engine_teal', accent: 'container_yellow' },
  sky: { label: '晴空蓝调', short: '晴空', color: '#57a5d3', cream: 'container_blue', shirt: 'container_cream', overalls: 'dash_navy', accent: 'container_coral' },
});

const OUTFIT_PARTS = new Set([
  'char_cap', 'char_cap_band', 'char_shirt', 'char_upperarm', 'char_torso', 'char_bib',
  'char_thigh', 'char_shin', 'char_collar', 'char_torso_detail', 'char_boot_cuff',
]);

/** Recolour a CharacterRig's intern outfit (cap/shirt/overalls/accent) in place. */
export function applyOutfitToRig(rig, baseMaterials, outfitId) {
  const preset = OUTFIT_PRESETS[outfitId] || OUTFIT_PRESETS.apricot;
  const recoloured = {};
  for (const channel of ['cream', 'shirt', 'overalls', 'accent']) {
    const src = baseMaterials[preset[channel]] || baseMaterials[channel];
    if (!src) continue;
    const mat = src.clone();
    mat.name = channel;
    recoloured[channel] = mat;
  }
  for (const [partId, mesh] of Object.entries(rig.parts || {})) {
    if (!OUTFIT_PARTS.has(partId) || !mesh.material) continue;
    const key = mesh.material.name;
    if (recoloured[key]) mesh.material = recoloured[key];
  }
  rig.outfitId = outfitId;
  return preset;
}

export class CrewActor {
  constructor(lib, baseMaterials, roleId) {
    const identity = crewIdentity(roleId);
    if (!identity) throw new Error(`Unknown crew role: ${roleId}`);
    this.roleId = roleId;
    this.role = identity.role || null;
    this.identity = identity;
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
    this.labelAnchor.position.set(0, 0, roleId === 'cook' ? 2.52 : 2.22);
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
    mat.color.set(colorHex); mat.roughness = 0.5; mat.metalness = 0.02;
    mat.name = `helmet-${this.roleId}`;
    const mesh = new THREE.Mesh(lib.byId.npc_safety_helmet.geometry, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = `helmet-${this.roleId}`;
    return mesh;
  }

  // Sculta model with a per-role tinted material clone (same geometry/colour
  // group, different job colour — e.g. wood apron vs cream apron).
  _tint(lib, id, colorHex) {
    const entry = lib.byId[id];
    if (!entry) throw new Error(`Unknown model id: ${id}`);
    const base = this.materials[entry.color] || this.materials.accent;
    const mat = base.clone();
    mat.color.set(colorHex);
    mat.name = `${id}-${this.roleId}`;
    const mesh = new THREE.Mesh(entry.geometry, mat);
    mesh.name = id;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  _addRoleCostume(lib) {
    const head = this.rig.head, torso = this.rig.torso;
    const opt = { castShadow: true, receiveShadow: true };
    const gear = (id, parent, colorHex) => parent.add(colorHex ? this._tint(lib, id, colorHex) : createModel(lib, id, this.materials, opt));
    // Keep the base cream cap but drop its contrast band for officer caps.
    const hideCapBand = () => { if (this.rig.parts.char_cap_band) this.rig.parts.char_cap_band.visible = false; };
    if (this.roleId === 'captain') {
      hideCapBand();
      gear('npc_captain_visor', head);
      gear('npc_captain_braid', head);
      gear('npc_epaulettes', torso);
    } else if (this.roleId === 'chiefMate') {
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xfff6e4)); // white safety helmet
      gear('npc_epaulettes', torso);
    } else if (this.roleId === 'chiefEngineer') {
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xf58c52)); // orange safety helmet
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'bosun') {
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xffd46b)); // yellow safety helmet
      gear('npc_hi_vis_vest', torso);
    } else if (this.roleId === 'secondMate') {
      // 二副：驾驶台军官帽（帽檐+金帽箍）+ 金肩章 + 肩挂对讲机。
      hideCapBand();
      gear('npc_captain_visor', head);
      gear('npc_captain_braid', head);
      gear('npc_epaulettes', torso);
      gear('npc_shoulder_radio', torso, 0x466a86);
    } else if (this.roleId === 'thirdMate') {
      // 三副：军官帽檐 + 珊瑚肩章（救生消防标识）+ 对讲机。
      hideCapBand();
      gear('npc_captain_visor', head);
      gear('npc_epaulettes', torso);
      gear('npc_shoulder_radio', torso, 0x466a86);
    } else if (this.roleId === 'qm') {
      // 舵工：奶油帽 + 蓝衬衫 + 肩挂对讲机。
      gear('npc_shoulder_radio', torso, 0x466a86);
    } else if (this.roleId === 'carpenter') {
      // 木工：黄安全帽 + 木色围裙 + 工具袋。
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xffd46b));
      gear('npc_apron', torso, 0xd69a63);
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'welder') {
      // 焊工：面罩+薄荷护目镜片 + 皮围裙 + 工具袋。
      this._hideBaseCap();
      gear('npc_welding_mask', head, 0x3e5b71);
      gear('npc_welding_lens', head, 0x9de5d1);
      gear('npc_apron', torso, 0xe56f53);
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'secondEngineer') {
      // 大管：白安全帽 + 肩章 + 工具袋。
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xfff6e4));
      gear('npc_epaulettes', torso);
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'thirdEngineer') {
      // 二管：天蓝安全帽 + 工具袋。
      this._hideBaseCap();
      head.add(this._helmet(lib, 0x57a5d3));
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'fourthEngineer') {
      // 三管：薄荷安全帽 + 工具袋。
      this._hideBaseCap();
      head.add(this._helmet(lib, 0x9de5d1));
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'eto') {
      // 电机员 ETO：葡萄紫安全帽 + 对讲机 + 紫色工具袋。
      this._hideBaseCap();
      head.add(this._helmet(lib, 0x9c8ad6));
      gear('npc_shoulder_radio', torso, 0x6f5fb0);
      gear('npc_toolbelt_pouch', torso, 0x9c8ad6);
    } else if (this.roleId === 'oiler') {
      // 值班机工：黄安全帽 + 工具袋。
      this._hideBaseCap();
      head.add(this._helmet(lib, 0xffd46b));
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'cadetEngine') {
      // 实习机工：奶油帽 + 青绿工装 + 工具袋。
      gear('npc_toolbelt_pouch', torso);
    } else if (this.roleId === 'cook') {
      // 大厨：高筒厨师帽 + 奶白围裙。
      this._hideBaseCap();
      gear('npc_chef_toque', head);
      gear('npc_apron', torso, 0xfff6e6);
    } else if (this.roleId === 'steward') {
      // 大台：领结 + 青绿围裙 + 托盘。
      gear('npc_bow_tie', torso);
      gear('npc_apron', torso, 0x2fa39b);
      gear('npc_steward_tray', torso);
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
