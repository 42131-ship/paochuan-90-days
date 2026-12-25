import * as THREE from '../vendor/three.module.min.js';
import { MODEL_PALETTE_OVERRIDES } from './materials.js';

// Sculta Rattle OBJ loader: files contain vertices and triangle faces only.
// We compute crease-aware smooth normals so rounded parts look soft while
// boxes keep readable hard edges (threshold 48 degrees).
export function buildGeometryFromOBJ(text, creaseDeg = 48) {
  const verts = [];
  const triangles = [];
  const lines = text.split('\n');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    if (line.charCodeAt(0) === 118 && line.charCodeAt(1) === 32) { // "v "
      const a = line.trim().split(/\s+/);
      verts.push([+a[1], +a[2], +a[3]]);
    } else if (line.charCodeAt(0) === 102 && line.charCodeAt(1) === 32) { // "f "
      const a = line.trim().split(/\s+/);
      const idx = [];
      for (let i = 1; i < a.length; i++) {
        let n = parseInt(a[i].split('/')[0], 10);
        if (n < 0) n = verts.length + n;
        else n -= 1;
        idx.push(n);
      }
      for (let i = 1; i + 1 < idx.length; i++) triangles.push([idx[0], idx[i], idx[i + 1]]);
    }
  }
  const triCount = triangles.length;
  const positions = new Float32Array(triCount * 9);
  const normals = new Float32Array(triCount * 9);
  // Unique position map for adjacency.
  const map = new Map();
  const uniqueIndex = new Int32Array(verts.length);
  const uniquePositions = [];
  const key = (v) => `${Math.round(v[0] * 1e4)},${Math.round(v[1] * 1e4)},${Math.round(v[2] * 1e4)}`;
  for (let i = 0; i < verts.length; i++) {
    const k = key(verts[i]);
    let id = map.get(k);
    if (id === undefined) {
      id = uniquePositions.length;
      map.set(k, id);
      uniquePositions.push(verts[i]);
    }
    uniqueIndex[i] = id;
  }
  const faceNormals = new Float32Array(triCount * 3);
  const adjacency = Array.from({ length: uniquePositions.length }, () => []);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < triCount; t++) {
    const [i0, i1, i2] = triangles[t];
    const v0 = verts[i0], v1 = verts[i1], v2 = verts[i2];
    a.set(v0[0], v0[1], v0[2]); b.set(v1[0], v1[1], v1[2]); c.set(v2[0], v2[1], v2[2]);
    ab.subVectors(b, a); ac.subVectors(c, a); n.crossVectors(ab, ac);
    const len = n.length();
    if (len > 1e-12) n.multiplyScalar(1 / len); else n.set(0, 0, 1);
    faceNormals[t * 3] = n.x; faceNormals[t * 3 + 1] = n.y; faceNormals[t * 3 + 2] = n.z;
    adjacency[uniqueIndex[i0]].push(t);
    adjacency[uniqueIndex[i1]].push(t);
    adjacency[uniqueIndex[i2]].push(t);
    const o = t * 9;
    positions[o] = v0[0]; positions[o + 1] = v0[1]; positions[o + 2] = v0[2];
    positions[o + 3] = v1[0]; positions[o + 4] = v1[1]; positions[o + 5] = v1[2];
    positions[o + 6] = v2[0]; positions[o + 7] = v2[1]; positions[o + 8] = v2[2];
  }
  const cosLimit = Math.cos((creaseDeg * Math.PI) / 180);
  // Corner-angle weights: small faces near sphere poles/cylinder rims no longer
  // bias the vertex normal, so curved silhouettes shade smoothly (v1.6).
  const cornerAngle = (f, vi) => {
    const tri = triangles[f];
    const ids = [uniqueIndex[tri[0]], uniqueIndex[tri[1]], uniqueIndex[tri[2]]];
    const c = ids[0] === vi ? 0 : (ids[1] === vi ? 1 : 2);
    const p = verts[tri[c]], q = verts[tri[(c + 1) % 3]], r = verts[tri[(c + 2) % 3]];
    const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2];
    const vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
    const ul = Math.hypot(ux, uy, uz), vl = Math.hypot(vx, vy, vz);
    if (ul < 1e-9 || vl < 1e-9) return 1;
    const d = Math.min(1, Math.max(-1, (ux * vx + uy * vy + uz * vz) / (ul * vl)));
    return Math.acos(d);
  };
  for (let t = 0; t < triCount; t++) {
    const o = t * 9;
    const fnx = faceNormals[t * 3], fny = faceNormals[t * 3 + 1], fnz = faceNormals[t * 3 + 2];
    for (let corner = 0; corner < 3; corner++) {
      const vi = uniqueIndex[triangles[t][corner]];
      const around = adjacency[vi];
      let nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < around.length; k++) {
        const f = around[k];
        const gx = faceNormals[f * 3], gy = faceNormals[f * 3 + 1], gz = faceNormals[f * 3 + 2];
        if (gx * fnx + gy * fny + gz * fnz >= cosLimit) {
          const w = cornerAngle(f, vi);
          nx += gx * w; ny += gy * w; nz += gz * w;
        }
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      const q = o + corner * 3;
      normals[q] = nx / l; normals[q + 1] = ny / l; normals[q + 2] = nz / l;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.triangles = triCount;
  return geometry;
}

export async function loadAssetLibrary(onProgress) {
  const res = await fetch('./assets/models/index.json');
  if (!res.ok) throw new Error(`Cannot load model index (${res.status})`);
  const index = await res.json();
  const byId = {};
  let done = 0;
  const total = index.models.length;
  const concurrency = 8;
  let cursor = 0;
  const worker = async () => {
    while (cursor < total) {
      const entry = index.models[cursor++];
      const r = await fetch(`./assets/models/${entry.file}`);
      if (!r.ok) throw new Error(`Missing Sculta OBJ: ${entry.file}`);
      const geometry = buildGeometryFromOBJ(await r.text());
      byId[entry.id] = { ...entry, geometry };
      done++;
      onProgress?.(done / total, entry.id);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, worker));
  // v1.15 画风迭代：按 materials.js 的逐模型色板覆写（只改运行时配色，不动 OBJ/index）。
  for (const [id, colorKey] of Object.entries(MODEL_PALETTE_OVERRIDES)) {
    if (byId[id]) byId[id].color = colorKey;
  }
  return { byId, entries: index.models };
}

export function createModel(lib, id, materials, { castShadow = true, receiveShadow = false } = {}) {
  const entry = lib.byId[id];
  if (!entry) throw new Error(`Unknown model id: ${id}`);
  const material = materials[entry.color];
  if (!material) throw new Error(`Unknown material key: ${entry.color}`);
  const mesh = new THREE.Mesh(entry.geometry, material);
  mesh.name = id;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}
