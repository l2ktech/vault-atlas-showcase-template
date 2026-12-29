import * as T from 'three';
import { lampOffset, markerHeight } from './buildings';
import { world, type CityLayout, type Plot } from './layout';
import { hash, lights, type CitySite } from './model';

export function lampPoint(p: Plot) {
  return { ...world(p, lampOffset(p.site.shape) * p.w, 0), y: markerHeight(p) };
}

function lampPeriod(s: CitySite): number {
  return s.status === 'ok' ? 4.6 : s.status === 'warn' ? 3.0 : s.status === 'bad' ? 2.1 : 0;
}

/** Single shader point-sprite batch rendering glowing beacon lamps atop every building. */
export function makeLamps(
  root: T.Group,
  map: CityLayout,
  matches: (s: CitySite) => boolean,
) {
  const points: number[] = [];
  const rgb: number[] = [];
  const cycles: number[] = [];

  for (const p of map.plots.values()) {
    const s = p.site;
    const pos = lampPoint(p);
    const selected = matches(s);
    const period = lampPeriod(s);
    points.push(pos.x, pos.y, pos.z);
    const c = new T.Color(lights[s.status]);
    rgb.push(c.r, c.g, c.b);
    cycles.push(
      period ? (Math.PI * 2) / period : 0,
      (hash(s.id) % 521) / 83,
      selected ? (period ? 1 : 0.62) : 0.4,
    );
  }
  if (!points.length) return undefined;

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('tone', new T.Float32BufferAttribute(rgb, 3));
  geo.setAttribute('cycle', new T.Float32BufferAttribute(cycles, 3));

  const uniforms = {
    seconds: { value: 0 },
    density: { value: 1 },
    size: { value: 13 },
    motion: { value: 1 },
  };

  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
    uniforms,
    vertexShader: `
      attribute vec3 tone;
      attribute vec3 cycle;
      varying vec3 tint;
      varying float power;
      uniform float seconds, density, size, motion;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        float pulse = cycle.x > 0.0 ? 0.5 + 0.5 * sin(seconds * cycle.x + cycle.y) : 0.7;
        float q = mix(0.72, pulse, motion);
        power = (0.38 + 0.62 * q) * cycle.z;
        tint = tone;
        gl_Position = projectionMatrix * p;
        gl_PointSize = density * size * (0.85 + 0.2 * q) * (0.58 + 0.42 * cycle.z);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying float power;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        if (r >= 1.0) discard;
        float core = 1.0 - smoothstep(0.13, 0.3, r);
        float glow = pow(max(1.0 - r, 0.0), 2.65);
        vec3 rgb = tint * (1.5 + core * 0.36) + vec3(0.16) * core * core;
        gl_FragColor = vec4(rgb, min(1.0, (core + 1.12 * glow) * power));
        #include <colorspace_fragment>
      }
    `,
  });

  const lamps = new T.Points(geo, material);
  lamps.name = 'roof-lamps';
  lamps.renderOrder = 12;
  root.add(lamps);

  return (sec: number, ratio: number, density: number, moving: boolean) => {
    uniforms.seconds.value = sec;
    uniforms.motion.value = moving ? 1 : 0;
    uniforms.density.value = density;
    uniforms.size.value = Math.min(34, 9.2 + ratio * 1.42);
  };
}
