import * as T from 'three';
import { Batch } from './blocks';
import { distance, ground, world, type CityLayout, type Coord, type Town } from './layout';
import { hash } from './model';

function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const tau = Math.PI * 2;
type CoastPoint = Coord & { y: number };

function rim(t: Town, i: number, count: number, radius: number, y: number, jitter: number): CoastPoint {
  const a = (tau * i) / count;
  const seed = t.x * 0.07;
  const r =
    radius *
    (1 +
      jitter *
        (0.6 * Math.sin(a * (3 + (hash(t.key) % 4)) + seed) +
          0.28 * Math.cos(a * 7 + seed) +
          0.25 * Math.sin(a * 13 + seed)));
  return { x: t.x + r * Math.cos(a), y, z: t.z + r * Math.sin(a) };
}

function buildShores(root: T.Group, towns: Town[]): void {
  const pos: number[] = [];
  const colors: number[] = [];
  const face = (a: CoastPoint, b: CoastPoint, c: CoastPoint, color: T.Color) => {
    for (const p of [a, b, c]) {
      pos.push(p.x, p.y, p.z);
      colors.push(color.r, color.g, color.b);
    }
  };

  for (const t of towns) {
    const ring: [number, number, number, string][] = [
      [0, ground, 0, '#214b49'],
      [0.8, ground, 0.05, '#285752'],
      [1, ground, 0.085, '#2d5d50'],
      [1.026, 0.48, 0.1, '#586466'],
      [1.064, 0.12, 0.105, '#827c70'],
      [1.077, 0.08, 0.105, '#56ada9'],
      [1.14, 0.025, 0.115, '#226f80'],
      [1.21, 0.012, 0.11, '#1b627c'],
    ];
    const rng = random(hash(t.key));
    for (let k = 1; k < ring.length; k++) {
      const p = (n: number, j: number) => rim(t, j, 64, t.radius * ring[n][0], ring[n][1], ring[n][2]);
      for (let i = 0; i < 64; i++) {
        const a = p(k - 1, i);
        const b = p(k - 1, i + 1);
        const c = p(k, i + 1);
        const d = p(k, i);
        const col = new T.Color(ring[k][3]).multiplyScalar(0.88 + 0.18 * rng());
        face(a, c, d, col);
        if (k !== 1) face(a, b, c, col.clone().multiplyScalar(0.93 + rng() * 0.1));
      }
    }
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const land = new T.Mesh(
    g,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true }),
  );
  land.receiveShadow = true;
  root.add(land);
}

function buildWater(root: T.Group): void {
  const mat = new T.ShaderMaterial({
    vertexShader: `
      varying vec3 p;
      void main() {
        p = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 p;
      float h(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 v) {
        vec2 i = floor(v), f = fract(v);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
          mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 v = p.xz;
        float r = n(v * 0.032) * 0.61 + n(v * 0.18) * 0.25 + n(v * vec2(0.5, 1.6)) * 0.14;
        vec3 deep = vec3(0.002, 0.011, 0.032);
        vec3 tide = vec3(0.006, 0.068, 0.112);
        vec3 c = mix(deep, tide, r) + vec3(0.004, 0.014, 0.022) * smoothstep(0.22, 0.72, n(v * vec2(0.23, 2.5)));
        float glint = step(0.968, n(v * vec2(0.84, 5.2))) * clamp(1.0 - fwidth(v.y), 0.0, 1.0);
        c += vec3(0.11, 0.17, 0.15) * glint;
        c = mix(c, vec3(0.006, 0.021, 0.045), smoothstep(260.0, 560.0, length(v)));
        if (!isOrthographic) {
          float haze = smoothstep(140.0, 620.0, length(cameraPosition - p));
          c = mix(c, vec3(0.3, 0.42, 0.52), haze);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(3600, 3600), mat);
  sea.rotation.x = -Math.PI / 2;
  root.add(sea);
}

function drawTree(batch: Batch, p: Coord, y: number, s: number, rnd: () => number): void {
  const pine = rnd() > 0.3;
  const color = ['#246958', '#2a7462', '#449762', '#316353', '#1b5750', '#819c51'][Math.floor(rnd() * 6)];
  batch.block('box', p.x, y, p.z, 0.14 * s, 0.6 * s, 0.14 * s, '#654a34');
  batch.block(
    pine ? 'leaf' : 'stone',
    p.x,
    y + 0.36 * s,
    p.z,
    1.04 * s,
    (pine ? 1.94 : 1.14) * s,
    1.08 * s,
    color,
  );
  if (pine && s > 1) batch.block('leaf', p.x, y + 1.03 * s, p.z, 0.86 * s, 1.44 * s, 0.88 * s, '#498558');
}

function buildIslandRoads(batch: Batch, t: Town): void {
  const rng = random(hash(t.key));
  const step = t.step;
  for (const axis of [0, 1]) {
    const place = (u: number, v: number, w: number, d: number, h: number, c: string, lit = false) => {
      const p = world(t, axis ? u : v, axis ? v : u);
      batch.block(lit ? 'light' : 'box', p.x, ground + h, p.z, axis ? w : d, 0.028, axis ? d : w, c, t.a);
    };
    for (let j = -3; j <= 3; j++) {
      const v = j * step;
      if (Math.abs(v) > t.radius * 0.84) continue;
      const half = Math.sqrt(Math.max(0, (t.radius * 0.915) ** 2 - v ** 2));
      const breadth = ((j === 0 ? 1.6 : 1.04) * step) / 7.8;
      place(0, v, half * 2, breadth + 0.42, 0.02, '#697479');
      place(0, v, half * 2, breadth, 0.052, '#283a48');
      for (let u = -half + 1; u < half - 0.4; u += 1.9) {
        if (Math.abs(u / step - Math.round(u / step)) * step < 1.12) continue;
        place(u, v, 0.72, 0.058, 0.085, '#c3b58f', true);
      }
    }
  }

  for (let i = 0; i < 48; i++) {
    const a = rim(t, i, 48, t.radius * 0.92, ground + 0.055, 0.028);
    const b = rim(t, i + 1, 48, t.radius * 0.92, ground + 0.055, 0.028);
    const d = distance(a, b);
    const angle = Math.atan2(b.x - a.x, b.z - a.z);
    batch.block('box', (a.x + b.x) / 2, ground + 0.018, (a.z + b.z) / 2, 0.92, 0.085, d + 0.1, '#385265', angle);
    if (i % 2 === 0) batch.block('light', a.x, ground + 0.13, a.z, 0.14, 0.17, 0.14, '#ffcd7b');
  }

  for (let i = 0; i < 96; i++) {
    const a = rng() * tau;
    const r = t.radius * (0.7 + rng() * 0.25);
    const u = r * Math.cos(a);
    const v = r * Math.sin(a);
    if (Math.min(Math.abs(u / step - Math.round(u / step)), Math.abs(v / step - Math.round(v / step))) < 0.145)
      continue;
    if (t.plots.some((p) => Math.abs(p.u - u) < step * 0.45 && Math.abs(p.v - v) < step * 0.45)) continue;
    drawTree(batch, world(t, u, v), ground, 0.68 + rng() * 0.8, rng);
  }

  // Waterfront harbour sign pier
  const w = Math.min(12, t.radius * 0.5);
  const px = t.x;
  const pz = t.z + t.radius * 1.005;
  batch.block('box', px, 0.14, pz, w + 1.4, ground - 0.13, 3.2, '#354653');
  batch.block('box', px, ground, pz, w + 1.6, 0.16, 3.35, '#758491');
  batch.block('light', px, ground + 0.025, pz + 1.68, w + 1.58, 0.065, 0.04, t.color);
  for (const dir of [-1, 1]) {
    batch.block('box', px + dir * (w / 2 + 0.3), 0.2, pz + 1.35, 0.32, ground + 0.22, 0.36, '#132b3b');
    batch.block('disk', px + dir * (w / 2 + 0.3), ground + 0.44, pz + 1.35, 0.17, 0.22, 0.17, '#ffcd7b');
  }
}

function buildDistantIslets(batch: Batch, map: CityLayout): void {
  const rng = random(2026);
  const safeX = Math.max(135, ...map.towns.map((t) => Math.abs(t.x) + t.radius + 20));
  const safeZ = Math.max(135, ...map.towns.map((t) => Math.abs(t.z) + t.radius + 20));
  for (let i = 0; i < 140; i++) {
    const x = (rng() - 0.5) * 680;
    const z = (rng() - 0.5) * 620;
    if (Math.abs(x) < safeX && Math.abs(z) < safeZ) continue;
    if (map.towns.some((t) => distance(t, { x, z }) < t.radius + 26)) continue;
    const r = 6 + rng() * 18;
    for (let k = 0; k < 5; k++) {
      const dx = x + (rng() - 0.5) * r;
      const dz = z + (rng() - 0.5) * r;
      const s = r * (0.5 + rng() * 0.72);
      const h = (0.2 + rng() * 0.62) * s;
      batch.block('stone', dx, -s * 0.24, dz, s * 1.4, s * 0.45, s * 1.2, '#305754', k);
      batch.block('leaf', dx, -0.04, dz, s, h, s, k % 2 ? '#305857' : '#2c484d', k);
    }
  }
}

export function buildLandscape(root: T.Group, map: CityLayout): void {
  buildWater(root);
  const batch = new Batch();
  buildShores(root, map.towns);
  for (const t of map.towns) buildIslandRoads(batch, t);
  buildDistantIslets(batch, map);
  batch.flush(root);
}
