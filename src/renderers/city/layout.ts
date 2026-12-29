import {
  hash,
  heightOf,
  laneMeta,
  lights,
  routePower,
  topicMeta,
  type CityIslandConfig,
  type CityRoute,
  type CityRouteBasis,
  type CitySite,
  type CitySnapshot,
} from './model';

export interface Coord {
  x: number;
  z: number;
}

export interface Plot extends Coord {
  u: number;
  v: number;
  h: number;
  w: number;
  d: number;
  a: number;
  site: CitySite;
}

export interface Town extends Coord {
  key: string;
  name: string;
  subtitle?: string;
  role: string;
  color: string;
  a: number;
  radius: number;
  plots: Plot[];
  step: number;
}

export interface CityLayout {
  towns: Town[];
  plots: Map<string, Plot>;
}

export type Focus = { type: 'site'; id: string } | { type: 'town'; id: string } | null;
export type RouteMode = 'backbone' | 'cross' | 'all';

export const routeModeNames: Record<RouteMode, string> = {
  backbone: '骨干连线',
  cross: '跨岛连线',
  all: '全量连线',
};

export const ground = 1.55;

export function world(t: Coord & { a: number }, u: number, v: number): Coord {
  const cos = Math.cos(t.a);
  const sin = Math.sin(t.a);
  return { x: t.x + cos * u + sin * v, z: t.z - sin * u + cos * v };
}

export function distance(a: Coord, b: Coord): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function routeBasis(r: CityRoute): CityRouteBasis {
  if (r.basis === 'live' || r.basis === 'config' || r.basis === 'catalog') return r.basis;
  if (r.rate != null || r.count != null) return 'live';
  return 'config';
}

export function routeColor(r: CityRoute): string {
  if (r.status === 'bad' || r.status === 'warn') return lights[r.status];
  if (r.status === 'stale') return '#c78ee8';
  if (r.status === 'paused' || r.status === 'idle') return '#7d93aa';
  if (routeBasis(r) === 'live') return laneMeta[r.lane].color;
  return topicMeta[r.topic]?.color ?? laneMeta[r.lane].color;
}

/** Arrange all configured islands and their buildings deterministically. */
export function layoutCity(snapshot: CitySnapshot): CityLayout {
  const plots = new Map<string, Plot>();

  const towns: Town[] = snapshot.islands
    .map((isl: CityIslandConfig) => {
      const rank = (s: CitySite) => (s.category !== 'project' ? 0 : 1);
      const list = snapshot.sites
        .filter((s) => s.town === isl.key)
        .sort((a, b) => rank(a) - rank(b) || hash(a.id) - hash(b.id));

      const n = Math.max(1, list.length);
      const gridSize = Math.ceil(Math.sqrt(n)) + 2;
      const slots: { u: number; v: number; score: number }[] = [];
      for (let i = -gridSize; i < gridSize; i++) {
        for (let j = -gridSize; j < gridSize; j++) {
          const u = i + 0.5;
          const v = j + 0.5;
          slots.push({ u, v, score: Math.hypot(u, v * 1.05) + 0.12 * Math.sin(i * 2 + j * 13) });
        }
      }
      slots.sort((a, b) => a.score - b.score);

      const extent = Math.max(1, ...slots.slice(0, n).map((s) => Math.hypot(s.u, s.v)));
      const radius = Math.max(16, isl.size || 24);
      const step = Math.min(9.6, (radius - 2.4) / (extent + 0.92));

      const block: Plot[] = list.map((site, i) => {
        const { u, v } = slots[i];
        const salt = hash(site.id);
        const wide = site.shape === 'warehouse' || site.shape === 'station' || site.shape === 'villa';
        const w = step * (wide ? 0.62 : 0.48 + (salt % 9) * 0.014);
        const d = step * (wide ? 0.54 : 0.44 + ((salt >> 7) & 7) * 0.018);
        const plot: Plot = {
          ...world(isl, u * step, v * step),
          u: u * step,
          v: v * step,
          w,
          d,
          a: isl.a,
          h: heightOf(site),
          site,
        };
        plots.set(site.id, plot);
        return plot;
      });

      return {
        key: isl.key,
        name: isl.name,
        subtitle: isl.subtitle,
        role: isl.role,
        color: isl.color,
        x: isl.x,
        z: isl.z,
        a: isl.a,
        radius,
        step,
        plots: block,
      };
    })
    .filter((t) => t.plots.length > 0);

  return { towns, plots };
}

export function selectRoutes(
  routes: CityRoute[],
  siteIndex: ReadonlyMap<string, CitySite>,
  topic: string,
  lane: string,
  focus: Focus,
  mode: RouteMode,
): CityRoute[] {
  const siteId = focus?.type === 'site' ? focus.id : null;
  const townKey = focus?.type === 'town' ? focus.id : null;

  const filtered = routes.filter((r) => {
    const a = siteIndex.get(r.from);
    const b = siteIndex.get(r.to);
    if (!a || !b) return false;
    if (lane !== 'all' && r.lane !== lane) return false;
    if (siteId) return r.from === siteId || r.to === siteId;
    if (townKey && a.town !== townKey && b.town !== townKey) return false;
    if (topic !== 'all' && r.topic !== topic) return false;
    return true;
  });

  const score = (r: CityRoute) => {
    const a = siteIndex.get(r.from)!;
    const b = siteIndex.get(r.to)!;
    const cross = a.town !== b.town ? 2 : 0;
    const live = routeBasis(r) === 'live' ? 4 : 1.5;
    const warn = r.status === 'bad' ? 8 : r.status === 'warn' ? 5 : 1;
    return cross + live + warn + routePower(r) * 3;
  };

  filtered.sort((a, b) => score(b) - score(a) || hash(a.name) - hash(b.name));

  if (mode === 'all' || siteId) return filtered;
  if (mode === 'cross') {
    return filtered.filter((r) => siteIndex.get(r.from)!.town !== siteIndex.get(r.to)!.town);
  }

  // Backbone mode: deduplicate island pairs while preserving all 4 transport lanes
  const picked: CityRoute[] = [];
  const pairSeen = new Map<string, number>();
  for (const r of filtered) {
    const a = siteIndex.get(r.from)!;
    const b = siteIndex.get(r.to)!;
    if (a.town === b.town && !townKey) continue;
    const pairKey = [a.town, b.town].sort().join('|') + ':' + r.lane;
    const cap = townKey ? 2 : 1;
    if ((pairSeen.get(pairKey) ?? 0) >= cap) continue;
    pairSeen.set(pairKey, (pairSeen.get(pairKey) ?? 0) + 1);
    picked.push(r);
    if (picked.length >= 28) break;
  }
  return picked.length ? picked : filtered.slice(0, 18);
}

export function overviewBounds(layout: CityLayout): [number, number, number, number] {
  const { towns, plots } = layout;
  if (!towns.length) return [-100, -100, 200, 200];
  const x1 = Math.min(...towns.map((t) => t.x - t.radius)) - 14;
  const x2 = Math.max(...towns.map((t) => t.x + t.radius)) + 14;
  const y1 =
    Math.min(...towns.map((t) => t.z - t.radius), ...[...plots.values()].map((p) => p.z - p.h * 0.5)) - 18;
  const y2 = Math.max(...towns.map((t) => t.z + t.radius)) + 16;
  return [x1, y1, x2 - x1, y2 - y1];
}
