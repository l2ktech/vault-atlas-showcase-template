import * as T from 'three';
import { Batch, type BlockColor, type BlockKind } from './blocks';
import { ground, world, type CityLayout, type Plot } from './layout';
import { hash, lights, type BuildingShape, type CitySite } from './model';

const hues = ['#375e81', '#28486a', '#234660', '#547685', '#3e5974', '#2b5d6b', '#48506c', '#375c74'];
const walls = ['#b2bec1', '#7896ab', '#8097a3', '#8e99a6', '#98a2a2', '#bac1b3'];
const roofs = ['#b45842', '#6d93b2', '#984f4a', '#3b657d', '#42877a'];

export const ANCHOR_LIFT = 0.14;

export function lampOffset(shape: BuildingShape): number {
  return shape === 'atrium' ? 0.276 : 0;
}

export function roofCrownOffset(shape: BuildingShape): number {
  switch (shape) {
    case 'beacon':
      return 1.44;
    case 'spire':
      return 1.39;
    case 'radar':
      return 1.3;
    case 'foundry':
      return 0.38;
    case 'library':
      return 0.34;
    case 'tower':
    case 'terminal':
      return 0.39;
    case 'round':
      return 0.29;
    case 'atrium':
      return 0.21;
    case 'arch':
    case 'compute':
      return 0.16;
    case 'lab':
      return 0.12;
    case 'villa':
    case 'warehouse':
    case 'station':
      return 0.08;
    default:
      return 0.1;
  }
}

export const roofTopY = (p: Plot) => ground + 0.23 + p.h + roofCrownOffset(p.site.shape);
export const markerHeight = (p: Plot) => roofTopY(p) + ANCHOR_LIFT;

function drawBuilding(batch: Batch, p: Plot, accent: string, muted: boolean): void {
  const { site, w, d, h, a } = p;
  const s = hash(site.id);
  const shape = site.shape;
  const tone = muted ? '#536170' : lights[site.status];
  const signal = site.status === 'bad' || site.status === 'warn';
  const facade = muted ? '#142538' : hues[s % hues.length];
  const stone = muted ? '#455765' : walls[(s >>> 6) % walls.length];
  const top = muted ? '#38485a' : '#647b8e';
  const gold = muted ? '#42505f' : '#ffcf7b';
  const base = ground + 0.23;
  const trim = muted ? top : ['#38bdf8', '#fbbf24', '#34d399', '#c084fc'][s & 3];
  const coord = (u = 0, z = 0) => world(p, u * w, z * d);

  function part(
    k: BlockKind,
    x: number,
    y: number,
    z: number,
    ww: number,
    hh: number,
    dd: number,
    c: BlockColor,
    rot = 0,
  ) {
    const at = coord(x, z);
    batch.block(k, at.x, base + y, at.z, w * ww, Math.max(hh, 0.04), d * dd, c, a + rot);
  }

  const box = (x: number, y: number, z: number, ww: number, hh: number, dd: number, c: BlockColor) =>
    part('box', x, y, z, ww, hh, dd, c);
  const lit = (x: number, y: number, z: number, ww: number, hh: number, dd: number, c: BlockColor) =>
    part('light', x, y, z, ww, hh, dd, c);
  const glass = (x: number, y: number, z: number, ww: number, hh: number, dd: number) =>
    part('glass', x, y, z, ww, hh, dd, facade);
  const tube = (y: number, r: number, hh: number, c: BlockColor, on = false) =>
    part(on ? 'disk' : 'round', 0, y, 0, r, hh, r, c);
  const pin = (x: number, y: number, z: number, r: number, hh: number, c: BlockColor) =>
    part('round', x, y, z, r, hh, r, c);
  const beam = (
    x: number,
    y: number,
    z: number,
    xx: number,
    yy: number,
    zz: number,
    thick: number,
    c: BlockColor,
    light = false,
  ) => {
    const b = coord(x, z);
    const e = coord(xx, zz);
    batch.beam(new T.Vector3(b.x, base + y, b.z), new T.Vector3(e.x, base + yy, e.z), thick, c, light);
  };

  box(0, -0.105, 0, 1.18, 0.13, 1.2, '#617079');
  box(0, 0, 0, 1.05, 0.18, 1.05, '#233340');
  if (signal) lit(0, 0.18, 0, 1.07, 0.15, 1.07, tone);
  const pad = h > 0.5 ? Math.min(h * 0.24, 1.6) : 0.25;

  switch (shape) {
    case 'compute': {
      glass(0, 0.1, 0, 0.96, h * 0.82, 0.95);
      for (let i = -3; i <= 3; i++) {
        for (const side of [-1, 1]) box(i * 0.133, 0.16, 0.478 * side, 0.04, h * 0.79, 0.066, stone);
        lit(0.487, h * 0.08, i * 0.125, 0.024, h * 0.66, 0.028, muted ? top : '#7fcfed');
      }
      box(0, h * 0.8, 0, 1.03, 0.3, 1, top);
      box(0, h * 0.8, 0, 0.34, h * 0.2 + 0.16, 0.34, stone);
      lit(0, h + 0.08, 0, 0.36, 0.06, 0.36, accent);
      for (const u of [-1, 1]) {
        for (const vv of [-1, 1]) {
          pin(u * 0.26, h * 0.81, vv * 0.25, 0.32, h * 0.19, stone);
          pin(u * 0.26, h * 0.96, vv * 0.25, 0.26, 0.12, facade);
        }
      }
      break;
    }
    case 'arch': {
      for (const sign of [-1, 1]) {
        glass(sign * 0.34, 0.12, 0, 0.285, h * 0.92, 0.83);
        box(sign * 0.34, 0.12, -0.43, 0.29, h * 0.94, 0.054, stone);
        lit(sign * 0.201, 0.15, 0.424, 0.025, h * 0.78, 0.02, accent);
        box(sign * 0.34, h * 0.92, 0, 0.33, 0.21, 0.92, stone);
      }
      box(0, h * 0.67, 0, 1.04, h * 0.21, 0.76, top);
      lit(0, h * 0.68, 0, 1.06, 0.11, 0.8, accent);
      box(0, h - 0.18, 0, 0.52, 0.34, 0.48, stone);
      break;
    }
    case 'beacon': {
      glass(0, 0.08, 0, 1, h * 0.2, 0.86);
      box(0, h * 0.2, 0, 1.07, 0.23, 0.91, stone);
      for (const side of [-1, 1]) {
        for (const dir of [-1, 1]) {
          beam(0.32 * side, h * 0.21, 0.32 * dir, 0.045 * side, h, 0.045 * dir, 0.18, stone);
          beam(0.24 * side, h * 0.4, 0.24 * dir, -0.15 * side, h * 0.73, 0.15 * dir, 0.09, accent, true);
        }
      }
      tube(0.2, 0.13, h * 0.91, top);
      tube(h * 0.65, 0.65, 0.43, stone);
      tube(h * 0.7, 0.57, h * 0.095, facade);
      tube(h * 0.79, 0.72, 0.15, tone, true);
      tube(h * 0.82, 0.6, 0.16, stone);
      pin(0, h * 0.85, 0, 0.037, h * 0.15 + 1.18, stone);
      part('sphere', 0, h + 1.12, 0, 0.11, 0.32, 0.11, tone);
      break;
    }
    case 'radar': {
      glass(0, 0.1, 0, 0.93, h * 0.58, 0.86);
      box(0, h * 0.57, 0, 1.04, 0.22, 0.99, stone);
      tube(h * 0.6, 0.42, h * 0.4, top);
      tube(h * 0.93, 0.55, 0.14, tone, true);
      part('sphere', 0, h - 0.16, 0, 0.67, 1.46, 0.67, muted ? top : '#d1e2df');
      pin(-0.34, h * 0.6, 0.28, 0.033, h * 0.42 + 0.86, stone);
      lit(-0.34, h + 0.72, 0.28, 0.047, 0.17, 0.047, gold);
      break;
    }
    case 'round': {
      tube(0.08, 1, h * 0.14, stone);
      tube(h * 0.14, 0.81, h * 0.83, facade);
      for (let y = h * 0.18; y < h - 0.1; y += 0.64) {
        tube(y, 0.825, 0.1, Math.floor(y * 5) % 3 === 0 ? gold : top, true);
      }
      for (let j = 0; j < 8; j++) {
        pin(0.4 * Math.sin((j * Math.PI) / 4), 0.12, 0.4 * Math.cos((j * Math.PI) / 4), 0.035, h * 0.9, stone);
      }
      tube(h - 0.26, 0.91, 0.2, tone, true);
      tube(h - 0.1, 0.88, 0.19, stone);
      tube(h + 0.07, 0.6, 0.22, top);
      break;
    }
    case 'atrium': {
      box(0, 0.18, 0, 1, pad, 1, stone);
      for (const dir of [-1, 1]) {
        const y = dir === 1 ? h : h * 0.82;
        glass(dir * 0.276, pad, 0, 0.36, y - pad, 0.81);
        box(dir * 0.276, y, 0, 0.4, 0.21, 0.86, stone);
        lit(dir * 0.276, y - 0.24, 0, 0.37, 0.13, 0.83, tone);
      }
      glass(0, h * 0.56, 0, 0.42, 0.86, 0.44);
      lit(0, h * 0.56, 0.22, 0.41, 0.06, 0.04, gold);
      break;
    }
    case 'spire': {
      box(0, 0.1, 0, 0.99, pad, 0.94, stone);
      for (let i = 0; i < 3; i++) {
        const width = 0.81 - i * 0.17;
        const start = pad + ((h - pad) * i) / 3;
        glass(0, start, 0, width, (h - pad) / 3, width);
        lit(0, start + (h - pad) / 3 - 0.16, 0, width + 0.02, 0.125, width + 0.02, i === 2 ? tone : accent);
      }
      part('pyramid', 0, h, 0, 0.48, 0.64, 0.48, stone);
      pin(0, h + 0.27, 0, 0.03, 0.98, stone);
      lit(0, h + 1.2, 0, 0.043, 0.19, 0.043, tone);
      break;
    }
    case 'villa': {
      const r = Math.min(1.13, h * 0.43);
      box(0, 0.12, 0, 0.92, h - r, 0.88, stone);
      for (const sign of [-1, 1]) {
        lit(0, h - r, sign * 0.458, 0.96, 0.08, 0.032, gold);
        for (let j = -1; j <= 1; j++) {
          lit(j * 0.28, (h - r) * 0.38, sign * 0.449, 0.15, 0.46, 0.025, muted ? '#425463' : gold);
        }
      }
      part('pyramid', 0, h - r + 0.07, 0, 1.09, r, 1.13, muted ? top : roofs[(s >>> 3) % roofs.length]);
      break;
    }
    case 'warehouse': {
      box(0, 0.12, 0, 1, h * 0.77, 1, stone);
      glass(0, h * 0.57, 0, 1.02, h * 0.21, 1.02);
      for (const dir of [-1, 1]) {
        for (let j = -1; j <= 1; j++) {
          box(j * 0.312, 0.18, dir * 0.5, 0.24, Math.min(1.36, h * 0.44), 0.03, top);
          lit(j * 0.312, Math.min(1.52, h * 0.48), dir * 0.526, 0.21, 0.08, 0.015, gold);
        }
      }
      for (let j = -1; j <= 1; j++) {
        part('pyramid', j * 0.33, h * 0.78, 0, 0.355, h * 0.2, 1.06, top);
      }
      box(0, h - 0.08, 0, 0.28, 0.16, 0.46, stone);
      break;
    }
    case 'station': {
      glass(0, 0.12, 0, 0.85, h * 0.72, 0.83);
      box(0, h * 0.68, 0, 1.12, 0.34, 1.1, stone);
      for (let j = -2; j <= 2; j++) box(j * 0.21, 0.12, 0.46, 0.042, h * 0.6, 0.055, stone);
      box(-0.05, h * 0.73, 0, 0.58, h * 0.25, 0.62, top);
      lit(0, h * 0.68, 0, 1.13, 0.095, 1.12, tone);
      box(0, h - 0.1, 0, 0.54, 0.18, 0.56, top);
      lit(0, h - 0.02, 0, 0.58, 0.08, 0.6, gold);
      break;
    }
    case 'library': {
      const indigo = muted ? facade : '#253d63';
      const parchment = muted ? stone : '#e2d7c2';
      const spineGold = muted ? top : '#eab308';
      const tierH = (h - 0.22) / 3;
      box(0, 0.1, 0, 0.98, 0.2, 0.94, parchment);
      for (let i = 0; i < 3; i++) {
        const y = 0.22 + i * tierH;
        const ww = 0.8 + i * 0.06;
        part('glass', 0, y, 0, ww, tierH - 0.12, 0.78, indigo);
        box(0, y + tierH - 0.14, 0, ww + 0.1, 0.14, 0.88, parchment);
        lit(0, y + tierH - 0.19, 0.445, ww + 0.04, 0.05, 0.025, spineGold);
      }
      box(0, h - 0.02, 0, 0.42, 0.36, 0.64, indigo);
      lit(0, h + 0.28, 0, 0.44, 0.06, 0.66, spineGold);
      break;
    }
    case 'foundry': {
      const steel = muted ? facade : '#274659';
      box(0, 0.12, 0, 0.98, h * 0.72, 0.92, steel);
      lit(0, h * 0.52, 0.47, 0.84, 0.08, 0.03, trim);
      pin(0.32, 0.14, -0.24, 0.28, h * 0.98, stone);
      lit(0.32, h * 0.94, -0.24, 0.3, 0.08, 0.3, gold);
      box(-0.08, h * 0.76, 0.06, 0.68, h * 0.24 + 0.16, 0.62, top);
      lit(-0.08, h + 0.12, 0.06, 0.7, 0.06, 0.64, accent);
      break;
    }
    case 'lab': {
      glass(0, 0.13, 0, 0.92, h * 0.56, 0.95);
      box(0, h * 0.55, 0, 1, 0.24, 1, stone);
      glass(-0.12, h * 0.56, 0, 0.58, h * 0.42, 0.85);
      lit(-0.12, h - 0.19, 0, 0.615, 0.16, 0.9, tone);
      box(-0.08, h - 0.06, 0, 0.46, 0.18, 0.5, top);
      for (let i = -1; i <= 1; i++) pin(0.36, h * 0.53, i * 0.25, 0.16, h * 0.31, stone);
      break;
    }
    case 'stack': {
      const layers = Math.max(3, Math.floor(h / 1.5));
      for (let i = 0; i < layers; i++) {
        const offset = i % 2 === 0 ? -0.045 : 0.045;
        glass(offset, (i * h) / layers, 0, 0.89, h / layers, 0.84);
        box(offset, ((i + 1) * h) / layers - 0.2, 0, 0.99, 0.21, 0.93, stone);
        lit(offset, ((i + 1) * h) / layers - 0.29, 0.424, 0.76, 0.08, 0.02, i === layers - 1 ? tone : accent);
      }
      break;
    }
    case 'tower':
    case 'terminal':
    default: {
      glass(0, 0.16, 0, 0.97, pad, 0.97);
      box(0, pad, 0, 1, 0.24, 1, stone);
      const wide = shape === 'tower' ? 0.77 : 0.88;
      glass(0, pad + 0.19, 0, wide, h - pad - 0.2, 0.77);
      for (const dir of [-1, 1]) {
        box(dir * wide * 0.5, pad, 0.34, 0.056, h - pad, 0.12, stone);
        lit(-dir * wide * 0.5, pad, -0.34, 0.032, h - pad, 0.055, trim);
      }
      box(0, h - 0.1, 0, wide + 0.06, 0.16, 0.83, stone);
      box(-0.04, h + 0.04, 0.02, 0.42, 0.35, 0.44, top);
      lit(0, h - 0.29, 0, wide + 0.03, 0.15, 0.79, tone);
      break;
    }
  }
}

export function buildBuildings(
  root: T.Group,
  layout: CityLayout,
  matches: (s: CitySite) => boolean,
): void {
  const batch = new Batch();
  for (const town of layout.towns) {
    for (const p of town.plots) {
      drawBuilding(batch, p, town.color, !matches(p.site));
    }
  }
  batch.flush(root);
}
