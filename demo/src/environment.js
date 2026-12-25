import * as THREE from '../vendor/three.module.min.js';

// v1.15 动森式绘本环境：白日是奶油蓝水彩天 + 青绿海，风暴夜是「靛紫绘本雨夜」
// 而不是近黑恐怖夜；海面按浪高分成 4 段色带 + 奶油白浪尖；云层量化为圆润团块。
const MOODS = {
  sunny: {
    top: '#58BFF0', horizon: '#FFE9BF', bottom: '#2FA9C4', storm: 0.0,
    deep: [0.06, 0.42, 0.58], mid: [0.18, 0.70, 0.80], crest: [1.0, 0.98, 0.9],
    fog: '#CDEFEA', amp: 0.26, speed: 0.62, crestLevel: 0.58,
  },
  storm: {
    top: '#33427F', horizon: '#8174C4', bottom: '#25325A', storm: 1.0,
    deep: [0.022, 0.050, 0.135], mid: [0.062, 0.130, 0.290], crest: [0.60, 0.70, 0.96],
    fog: '#7079B9', amp: 0.72, speed: 1.0, crestLevel: 0.56,
  },
  warm: {
    top: '#6FC6EA', horizon: '#FFD7A2', bottom: '#3BA7BC', storm: 0.12,
    deep: [0.07, 0.36, 0.5], mid: [0.22, 0.64, 0.72], crest: [1.0, 0.94, 0.82],
    fog: '#F3E3CA', amp: 0.22, speed: 0.66, crestLevel: 0.6,
  },
};

function srgb(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function mix3(a, b, u) {
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

export class SkyDome extends THREE.Mesh {
  constructor() {
    const geometry = new THREE.SphereGeometry(520, 40, 24);
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
      uniforms: {
        uTop: { value: new THREE.Color('#5FC3F2') },
        uHorizon: { value: new THREE.Color('#FFEBC2') },
        uBottom: { value: new THREE.Color('#2FA9C4') },
        uStorm: { value: 0.0 },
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
          float az = atan(d.z, d.x);
          vec3 col = mix(uHorizon, uTop, smoothstep(0.02, 0.62, h));
          col = mix(col, uBottom, smoothstep(-0.02, -0.38, h));

          // 风暴夜：藕紫/靛蓝的厚云团（符号化团块，不压黑）
          if(uStorm > 0.01) {
            float clouds = fbm(vec2(az * 1.7 + uTime * 0.010, h * 3.4 - uTime * 0.007));
            float mass = smoothstep(0.46, 0.51, clouds + (1.0 - abs(h)) * 0.05);
            float body = smoothstep(0.51, 0.74, clouds);
            vec3 shade = vec3(0.21, 0.23, 0.44);
            vec3 lit = mix(vec3(0.45, 0.42, 0.72), uHorizon, 0.5);
            vec3 cloud = mix(shade, lit, body);
            col = mix(col, cloud, mass * uStorm * 0.74);
            col += vec3(0.26, 0.24, 0.40) * (1.0 - body) * mass * uStorm * 0.20;
          }

          // 白天/黄昏：圆润团块云（硬轮廓 + 云内亮部，缓慢漂移）
          float calm = 1.0 - clamp(uStorm, 0.0, 1.0);
          if(calm > 0.01) {
            float soft = fbm(vec2(az * 1.35 + uTime * 0.008, h * 2.7 - uTime * 0.004));
            float puff = smoothstep(0.565, 0.60, soft + 0.03) * smoothstep(0.08, 0.22, h) * (1.0 - smoothstep(0.56, 0.82, h));
            float lift = smoothstep(0.60, 0.80, soft);
            vec3 cloudLit = vec3(1.0, 0.99, 0.95);
            vec3 cloudBase = mix(vec3(0.86, 0.92, 0.985), uHorizon, 0.16);
            vec3 cloudCol = mix(cloudBase, cloudLit, lift);
            col = mix(col, cloudCol, puff * calm * 0.95);
          }

          col += vec3(1.0, 0.88, 0.70) * uFlash;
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
      color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.0,
      envMapIntensity: 0.35, emissive: 0x0c2838, emissiveIntensity: 0.22,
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
    // 4 段色带：深 → 中浅 → 中 → 亮（动森式色块海面）
    const band1 = mix3(m.deep, m.mid, 0.5);
    const band2 = m.mid;
    const band3 = mix3(m.mid, m.crest, 0.42);
    this.mood = { ...m, bands: [m.deep, band1, band2, band3] };
    this.material.emissive.set(name === 'storm' ? 0x141b3c : 0x0c2a36);
    this.material.emissiveIntensity = name === 'storm' ? 0.26 : 0.22;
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
    const bands = m.bands;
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
      // 色带 + 窄软边（绘本质感），最高浪尖再叠奶油白泡沫。
      const tt = k * (bands.length - 1);
      const i0 = Math.min(bands.length - 1, Math.floor(tt));
      const frac = tt - i0;
      let u = Math.min(1, Math.max(0, (frac - 0.24) / 0.52));
      u = u * u * (3 - 2 * u);
      const a = bands[i0], b = bands[Math.min(bands.length - 1, i0 + 1)];
      let r = a[0] + (b[0] - a[0]) * u;
      let g = a[1] + (b[1] - a[1]) * u;
      let bl = a[2] + (b[2] - a[2]) * u;
      const foam = Math.max(0, (h - m.crestLevel * amp * 1.8) / (amp * 1.15));
      let fm = Math.min(1, foam);
      fm = fm * fm * (3 - 2 * fm) * 0.9;
      r += (m.crest[0] - r) * fm;
      g += (m.crest[1] - g) * fm;
      bl += (m.crest[2] - bl) * fm;
      col.setXYZ(i, r, g, bl);
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}

export class Rain extends THREE.LineSegments {
  constructor(count = 360) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 6);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({
      color: 0xdcebff, transparent: true, opacity: 0.3, depthWrite: false,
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
        this.drops[o] -= 1.1 * dt;
        if (this.drops[o + 1] < -3.5) {
          this.drops[o + 1] = 12 + (i % 17) * 0.14;
          this.drops[o] = -19 + ((i * 73) % 380) * 0.1;
        }
      }
      const x = this.drops[o], y = this.drops[o + 1], z = this.drops[o + 2];
      const q = i * 6;
      arr[q] = x; arr[q + 1] = y; arr[q + 2] = z;
      arr[q + 3] = x - 0.06; arr[q + 4] = y + 0.52; arr[q + 5] = z + 0.04;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
}

export function moodColors(name) {
  const m = MOODS[name] || MOODS.sunny;
  return { fog: m.fog, sky: m.horizon };
}
