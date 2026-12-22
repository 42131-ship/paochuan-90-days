import * as THREE from '../vendor/three.module.min.js';

const MOODS = {
  sunny: {
    top: '#1B78B8', horizon: '#FFE0A8', bottom: '#0D6C83', storm: 0.0,
    deep: [0.03, 0.42, 0.5], mid: [0.14, 0.72, 0.7], crest: [0.9, 1.0, 0.94],
    fog: '#8FD6D5', amp: 0.34, speed: 0.7, crestLevel: 0.2,
  },
  storm: {
    top: '#061B28', horizon: '#2C717E', bottom: '#081C27', storm: 1.0,
    deep: [0.012, 0.095, 0.145], mid: [0.045, 0.31, 0.39], crest: [0.76, 0.96, 0.91],
    fog: '#123843', amp: 0.92, speed: 1.1, crestLevel: 0.24,
  },
  warm: {
    top: '#2D858B', horizon: '#FFE7B8', bottom: '#195C6E', storm: 0.12,
    deep: [0.03, 0.32, 0.38], mid: [0.18, 0.62, 0.62], crest: [0.93, 1.0, 0.9],
    fog: '#8BCDC6', amp: 0.28, speed: 0.75, crestLevel: 0.22,
  },
};

function srgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

export class SkyDome extends THREE.Mesh {
  constructor() {
    const geometry = new THREE.SphereGeometry(520, 40, 24);
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
      uniforms: {
        uTop: { value: new THREE.Color('#071E2B') },
        uHorizon: { value: new THREE.Color('#1E5862') },
        uBottom: { value: new THREE.Color('#081C27') },
        uStorm: { value: 1.0 },
        uTime: { value: 0.0 },
        uFlash: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_Position.z = gl_Position.w;
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec3 vDir;
        uniform vec3 uTop, uHorizon, uBottom;
        uniform float uStorm, uTime, uFlash;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float noise(vec2 p){
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p){
          float s = 0.0, a = 0.5;
          for(int i = 0; i < 4; i++){ s += a * noise(p); p = p * 2.03 + vec2(17.0, -3.0); a *= 0.5; }
          return s;
        }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = mix(uHorizon, uTop, smoothstep(0.02, 0.62, h));
          col = mix(col, uBottom, smoothstep(-0.02, -0.38, h));
          if(uStorm > 0.01) {
            float az = atan(d.z, d.x);
            float clouds = fbm(vec2(az * 2.1 + uTime * 0.012, h * 4.4 - uTime * 0.009));
            float mass = smoothstep(0.42, 0.82, clouds + (1.0 - abs(h)) * 0.08);
            col = mix(col, col * 0.42 + vec3(0.025, 0.05, 0.065), mass * uStorm * 0.8);
            float band = smoothstep(0.06, 0.12, abs(h)) * (1.0 - smoothstep(0.12, 0.28, abs(h)));
            col += vec3(0.25, 0.38, 0.4) * band * uStorm * 0.14;
          }
          float calm = 1.0 - clamp(uStorm, 0.0, 1.0);
          if(calm > 0.01) {
            float az2 = atan(d.z, d.x);
            float soft = fbm(vec2(az2 * 1.7 + uTime * 0.010, h * 3.4 - uTime * 0.006));
            float cm = smoothstep(0.50, 0.84, soft + 0.06) * smoothstep(0.03, 0.24, h) * (1.0 - smoothstep(0.55, 0.85, h));
            vec3 cloudCol = mix(vec3(1.0, 0.96, 0.88), uHorizon, 0.35);
            col = mix(col, cloudCol, cm * 0.55 * calm);
          }
          col += vec3(1.0, 0.86, 0.64) * uFlash;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    super(geometry, material);
    this.frustumCulled = false;
    this.renderOrder = -100;
  }
  setMood(name) {
    const m = MOODS[name] || MOODS.sunny;
    this.material.uniforms.uTop.value.set(m.top);
    this.material.uniforms.uHorizon.value.set(m.horizon);
    this.material.uniforms.uBottom.value.set(m.bottom);
    this.material.uniforms.uStorm.value = m.storm;
  }
  update(time, flash = 0) {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uFlash.value = flash;
  }
}

export class Ocean extends THREE.Mesh {
  constructor(size = 360, segments = 64) {
    const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
    geometry.rotateX(-Math.PI / 2);
    const count = geometry.attributes.position.count;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const material = new THREE.MeshStandardMaterial({
      color: 0xffffff, vertexColors: true, roughness: 0.3, metalness: 0.04,
      envMapIntensity: 0.3,
    });
    super(geometry, material);
    this.receiveShadow = true;
    this.frustumCulled = false;
    this.base = new Float32Array(geometry.attributes.position.array);
    this.moodName = 'sunny';
    this.mood = null;
    this.setMood('sunny');
  }
  setMood(name) {
    const m = MOODS[name] || MOODS.sunny;
    this.moodName = name;
    this.mood = {
      ...m,
      deep: name === 'sunny' ? [0.04, 0.38, 0.45] : m.deep,
      mid: name === 'sunny' ? [0.12, 0.62, 0.66] : m.mid,
    };
  }
  update(time) {
    const m = this.mood;
    const pos = this.geometry.attributes.position;
    const col = this.geometry.attributes.color;
    const base = this.base;
    const amp = m.amp;
    const sp = m.speed;
    const t = time * sp;
    const minH = -amp * 1.8, maxH = amp * 1.8;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3], bz = base[i * 3 + 2];
      const x = bx * 0.085, z = bz * 0.085;
      const h =
        amp * (0.52 * Math.sin(x + t * 1.15 + 0.6 * Math.sin(z * 0.7 + t * 0.35)) +
               0.31 * Math.sin(z * 1.65 - t * 1.45 + x * 0.35) +
               0.17 * Math.sin((x + z) * 2.3 + t * 2.1));
      pos.setY(i, h);
      let k = (h - minH) / (maxH - minH);
      k = Math.min(1, Math.max(0, k));
      // deep -> mid -> crest, then foam highlight on the highest peaks.
      let r, g, b;
      const t1 = Math.min(1, k / 0.62);
      const t2 = Math.max(0, (k - 0.62) / 0.38);
      r = m.deep[0] + (m.mid[0] - m.deep[0]) * t1;
      g = m.deep[1] + (m.mid[1] - m.deep[1]) * t1;
      b = m.deep[2] + (m.mid[2] - m.deep[2]) * t1;
      const foam = Math.max(0, (h - m.crestLevel * amp * 1.8) / (amp * 1.4));
      const f = Math.min(1, foam * 0.9) * t2;
      r += (m.crest[0] - r) * f;
      g += (m.crest[1] - g) * f;
      b += (m.crest[2] - b) * f;
      col.setXYZ(i, r, g, b);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

export class Rain extends THREE.LineSegments {
  constructor(count = 460) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 6);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({
      color: 0xb9e4e7, transparent: true, opacity: 0.34, depthWrite: false,
    });
    super(geometry, material);
    this.count = count;
    this.frustumCulled = false;
    this.renderOrder = 5;
    this.drops = new Float32Array(count * 4); // x, y, z, speed
    let seed = 1337;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < count; i++) {
      this.drops[i * 4] = (rnd() - 0.5) * 38;
      this.drops[i * 4 + 1] = -1 + rnd() * 15;
      this.drops[i * 4 + 2] = -3.4 - rnd() * 36;
      this.drops[i * 4 + 3] = 9 + rnd() * 9;
    }
    this.update(0, true);
  }
  update(dt, reset = false) {
    const arr = this.geometry.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      const o = i * 4;
      if (!reset) {
        this.drops[o + 1] -= this.drops[o + 3] * dt;
        this.drops[o] -= 1.3 * dt;
        if (this.drops[o + 1] < -3.5) {
          this.drops[o + 1] = 12 + (i % 17) * 0.14;
          this.drops[o] = -19 + ((i * 73) % 380) * 0.1;
        }
      }
      const x = this.drops[o], y = this.drops[o + 1], z = this.drops[o + 2];
      const q = i * 6;
      arr[q] = x; arr[q + 1] = y; arr[q + 2] = z;
      arr[q + 3] = x - 0.07; arr[q + 4] = y + 0.58; arr[q + 5] = z + 0.05;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}

export function moodColors(name) {
  const m = MOODS[name] || MOODS.sunny;
  return { fog: m.fog, sky: m.horizon };
}
