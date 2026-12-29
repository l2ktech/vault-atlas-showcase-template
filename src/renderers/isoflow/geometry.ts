import type { VaultMapIR } from '../../types/atlas';

export interface Station {
  id: string;
  title: string;
  total: number;
  projects: number;
  order: number;
}

export interface Cable {
  a: string;
  b: string;
  count: number;
  mutual: number;
  links: { source: string; target: string; mutual: boolean }[];
}

export function collectReferences(ir: VaultMapIR, zoneId?: string) {
  const stations: Station[] = zoneId
    ? ir.nodes
        .filter((n) => n.zoneId === zoneId)
        .map((n, i) => ({
          id: n.id,
          title: n.title,
          total: 0,
          projects: 1,
          order: i + 1,
        }))
    : ir.zones.map((z, i) => ({
        id: z.id,
        title: z.name,
        total: 0,
        projects: 0,
        order: i + 1,
      }));

  const byId = new Map(stations.map((s) => [s.id, s]));
  const owners = new Map<string, string>();
  for (const node of ir.nodes) {
    const station = byId.get(zoneId ? node.id : node.zoneId);
    if (!station) continue;
    owners.set(node.id, station.id);
    if (!zoneId) station.projects += 1;
  }

  const pairs = new Map<string, Cable>();
  const seen = new Map<string, Cable['links'][number]>();
  let total = 0;

  for (const e of ir.edges) {
    if (e.kind !== 'wikilink' && e.kind !== 'flow' && e.kind !== 'manual') continue;
    const from = owners.get(e.source);
    const to = owners.get(e.target);
    if (!from || !to || from === to) continue;
    const projectPair = JSON.stringify([e.source, e.target].sort());
    const [a, b] = [from, to].sort();
    const key = JSON.stringify([a, b]);
    const c: Cable = pairs.get(key) ?? { a, b, count: 0, mutual: 0, links: [] };
    const existing = seen.get(projectPair);
    if (existing) {
      if (!existing.mutual && (e.bidirectional || existing.source !== e.source)) {
        existing.mutual = true;
        c.mutual += 1;
      }
      continue;
    }
    const link = { source: e.source, target: e.target, mutual: Boolean(e.bidirectional) };
    seen.set(projectPair, link);
    c.links.push(link);
    c.count += 1;
    if (e.bidirectional) c.mutual += 1;
    pairs.set(key, c);
    byId.get(from)!.total += 1;
    byId.get(to)!.total += 1;
    total += 1;
  }

  const cables = [...pairs.values()].sort((x, y) => y.count - x.count || y.mutual - x.mutual);
  return { stations, cables, total };
}

type Point = { x: number; y: number };
const pitchX = 242;
const pitchY = 123;

export function place(stations: Station[], cables: Cable[], compact: boolean) {
  const count = Math.max(1, stations.length);
  const cols = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const slots = stations.map((_, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    return {
      x: compact ? (i % 2) * 210 : (c - r) * pitchX,
      y: compact ? i * pitchY : (c + r) * pitchY,
      dist: compact ? i : Math.abs(c - (cols - 1) / 2) + Math.abs(r - (rows - 1) / 2),
    };
  });

  const positions = new Map<string, Point>();
  const rank = [...stations].sort((a, b) => b.total - a.total);
  const weights = new Map<string, Map<string, number>>();
  for (const { a, b, count: w } of cables) {
    if (!weights.has(a)) weights.set(a, new Map());
    if (!weights.has(b)) weights.set(b, new Map());
    weights.get(a)!.set(b, w);
    weights.get(b)!.set(a, w);
  }

  const minX = Math.min(0, ...slots.map((s) => s.x));
  const maxX = Math.max(0, ...slots.map((s) => s.x));
  const height = Math.max(0, ...slots.map((s) => s.y)) + 220;
  const width = maxX - minX + 250;

  for (const s of rank) {
    let choice = 0;
    let best = Infinity;
    for (const [i, slot] of slots.entries()) {
      let score = slot.dist;
      if (!compact) {
        for (const [other, weight] of weights.get(s.id) ?? []) {
          const p = positions.get(other);
          if (p) {
            score += weight * Math.max(Math.abs(p.x - slot.x) / pitchX, Math.abs(p.y - slot.y) / pitchY);
          }
        }
      }
      if (score < best) {
        best = score;
        choice = i;
      }
    }
    positions.set(s.id, slots.splice(choice, 1)[0]);
  }

  for (const p of positions.values()) {
    p.x += 125 - minX;
    p.y += 103;
  }

  const isNear = (c: Cable) => {
    const a = positions.get(c.a)!;
    const b = positions.get(c.b)!;
    return Math.abs(a.y - b.y) === pitchY && Math.abs(a.x - b.x) <= pitchX;
  };

  const main = cables.filter(isNear);
  const connected = new Set(main.flatMap((c) => [c.a, c.b]));
  for (const c of cables) {
    if (!connected.has(c.a) || !connected.has(c.b)) {
      main.push(c);
      connected.add(c.a);
      connected.add(c.b);
    }
  }
  return { positions, width, height, main, isNear };
}

export function route(a: Point, b: Point, compact: boolean): string {
  const points: Point[] = [a];
  if (compact && Math.abs(a.y - b.y) > pitchY) {
    const x = a.x < 180 ? a.x - 104 : a.x + 104;
    points.push({ x, y: a.y + Math.sign(b.y - a.y) * 46 }, { x, y: b.y - Math.sign(b.y - a.y) * 46 });
  } else if (!compact) {
    const u = ((b.x - a.x) / pitchX + (b.y - a.y) / pitchY) / 2;
    const v = ((b.y - a.y) / pitchY - (b.x - a.x) / pitchX) / 2;
    const p = (i: number, j: number) => ({ x: a.x + (i - j) * pitchX, y: a.y + (i + j) * pitchY });
    if (Math.abs(u) + Math.abs(v) > 1) {
      const su = (Math.sign(u) || Math.sign(v)) * 0.5;
      const sv = (Math.sign(v) || Math.sign(u)) * 0.5;
      if (Math.abs(u) <= 1 && Math.abs(v) <= 1) points.push(p(su, 0), p(su, v));
      else if (!v) points.push(p(0, sv), p(u, sv));
      else if (!u) points.push(p(su, 0), p(su, v));
      else points.push(p(su, 0), p(su, v - sv), p(u, v - sv));
    }
  }
  points.push(b);
  const lerp = (p: Point, q: Point, f: number) => `${p.x + (q.x - p.x) * f} ${p.y + (q.y - p.y) * f}`;
  let d = `M${a.x} ${a.y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    d += `L${lerp(p, points[i - 1], 0.09)} Q${p.x} ${p.y} ${lerp(p, points[i + 1], 0.09)}`;
  }
  return `${d}L${b.x} ${b.y}`;
}
