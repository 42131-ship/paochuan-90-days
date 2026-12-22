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

export const ROLE_TAGS = Object.freeze({
  intern: '实习水手',
  chiefEngineer: '轮机长',
  chiefMate: '甲板部负责人',
  bosun: '水手长',
  ratedSeafarer: '值班水手',
  captain: '全船总指挥',
});
export const CREW_ROLE_IDS = Object.freeze(['captain', 'chiefEngineer', 'chiefMate', 'bosun', 'ratedSeafarer']);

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

  update(dt, mode = 'idle') { this.rig.update(dt, mode); }
  setVisible(v) { this.root.visible = !!v; }
}
