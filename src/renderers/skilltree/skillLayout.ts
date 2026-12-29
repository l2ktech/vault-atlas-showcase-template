import type { SkillDomain, SkillGroup, SkillLeaf } from '../../core/skillIndex';
import type { FrontierNodeSpec } from '../../core/skillGrowth';

export type { FrontierNodeSpec };
export type SkillLod = 'far' | 'mid' | 'near';

export function resolveSkillLod(scale: number, baseScale: number, style?: TreeLayout['layoutStyle']): SkillLod {
  const base = Math.max(0.001, baseScale);
  if (style === 'territory') {
    if (scale >= base * 2.5 || scale >= 0.78) return 'near';
    return scale >= base * 1.55 ? 'mid' : 'far';
  }
  const ratio = scale / base;
  if (style === 'fan') {
    if (ratio >= 2.8 || scale >= 0.76) return 'near';
    return ratio >= 1.7 ? 'mid' : 'far';
  }
  if (ratio >= 2.5 || scale >= 0.85) return 'near';
  if (ratio >= 1.55 || scale >= 0.68) return 'mid';
  return 'far';
}

export type Focus = { zone: string; group?: string } | null;
export type TreeMode = 'atlas' | 'compact';

export type Placement = {
  id: string;
  kind: 'root' | 'domain' | 'group' | 'leaf' | 'future' | 'fusion' | 'apex';
  angle?: number;
  ring?: number;
  accent?: string;
  relation?: 'parallel' | 'sequence';
  x: number;
  y: number;
  w: number;
  h: number;
  domain?: SkillDomain;
  group?: SkillGroup;
  leaf?: SkillLeaf;
  future?: FrontierNodeSpec;
};

export interface TreeLine {
  d: string;
  domain?: SkillDomain;
  group?: SkillGroup;
  leaf?: SkillLeaf;
  future?: FrontierNodeSpec;
  kind?: 'trunk' | 'branch' | 'future' | 'fusion' | 'apex';
  lit?: boolean;
}

export interface TreeJunction {
  x: number;
  y: number;
  lit?: boolean;
  future?: boolean;
}

export interface ContinentBanner {
  id: string;
  realm: 'atlas' | 'apex';
  title: string;
  subtitle: string;
  accent: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TerritoryBox {
  id: string;
  domainId: string;
  title: string;
  tagline?: string;
  accent: string;
  lit: number;
  count: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GroupTrayBox {
  id: string;
  domainId: string;
  groupName: string;
  relation: 'parallel' | 'sequence';
  summary?: string;
  accent: string;
  x: number;
  y: number;
  w: number;
  h: number;
  extensionX?: number;
}

export interface TreeLayout {
  layoutStyle?: 'territory' | 'fan' | 'vertical';
  continents?: ContinentBanner[];
  territories?: TerritoryBox[];
  trays?: GroupTrayBox[];
  center?: { x: number; y: number };
  rings?: {
    rx: number;
    ry: number;
    label?: string;
    kind: 'domain' | 'group' | 'skill' | 'future' | 'fusion' | 'apex';
  }[];
  sectors?: {
    domainId: string;
    name: string;
    startAngle: number;
    endAngle: number;
    midAngle: number;
    innerRx: number;
    innerRy: number;
    outerRx: number;
    outerRy: number;
  }[];
  width: number;
  height: number;
  items: Placement[];
  lines: TreeLine[];
  mode: TreeMode;
  seams: { x: number; top: number; bottom: number }[];
  junctions: TreeJunction[];
}

export function locate(tree: SkillDomain[], id: string | null) {
  if (!id) return undefined;
  for (const domain of tree) {
    for (const group of domain.groups) {
      const leaf = group.leaves.find((l) => l.id === id);
      if (leaf) return { domain, group, leaf };
    }
  }
  return undefined;
}

export type Camera = { x: number; y: number; scale: number };
export interface Frame {
  w: number;
  h: number;
}

export function fit(layout: TreeLayout, view: Frame): Camera {
  const scale = Math.max(0.01, Math.min(view.w / layout.width, view.h / layout.height, 1.5));
  return { scale, x: (view.w - layout.width * scale) / 2, y: (view.h - layout.height * scale) / 2 };
}

export function limit(camera: Camera, layout: TreeLayout, view: Frame): Camera {
  const bound = (pos: number, length: number, space: number) =>
    length <= space ? (space - length) / 2 : Math.min(24, Math.max(space - length - 24, pos));
  return {
    scale: camera.scale,
    x: bound(camera.x, layout.width * camera.scale, view.w),
    y: bound(camera.y, layout.height * camera.scale, view.h),
  };
}

export function zoomAt(
  camera: Camera,
  layout: TreeLayout,
  view: Frame,
  at: { x: number; y: number },
  factor: number,
): Camera {
  const base = fit(layout, view).scale;
  const maxScale = Math.max(5.5, base * 7.5);
  const scale = Math.min(maxScale, Math.max(base, camera.scale * factor));
  const k = scale / camera.scale;
  return limit({ x: at.x - (at.x - camera.x) * k, y: at.y - (at.y - camera.y) * k, scale }, layout, view);
}

export function frameItems(parts: Placement[], layout: TreeLayout, view: Frame, minScale = 0): Camera {
  if (!parts.length) return fit(layout, view);
  const left = Math.min(...parts.map((p) => p.x - p.w / 2));
  const right = Math.max(...parts.map((p) => p.x + p.w / 2));
  const top = Math.min(...parts.map((p) => p.y - p.h / 2));
  const bottom = Math.max(...parts.map((p) => p.y + p.h / 2));
  const maxCap = parts.length === 1 ? 1.55 : 1.38;
  const scale = Math.max(
    fit(layout, view).scale,
    minScale,
    Math.min(maxCap, view.w / (right - left + 64), view.h / (bottom - top + 56)),
  );
  return limit(
    { scale, x: (view.w - (left + right) * scale) / 2, y: (view.h - (top + bottom) * scale) / 2 },
    layout,
    view,
  );
}

/** Vertical multi-column classic tree layout. */
export function verticalSkillLayout(
  tree: SkillDomain[],
  futures: FrontierNodeSpec[] = [],
): TreeLayout {
  const items: Placement[] = [];
  const lines: TreeLine[] = [];
  const seams: TreeLayout['seams'] = [];
  const junctions: TreeJunction[] = [];

  const colW = 460;
  const cardW = 166;
  const cardH = 158;
  const width = Math.max(960, tree.length * colW + 80);
  const mx = width / 2;

  items.push({ id: 'root', kind: 'root', x: mx, y: 52, w: 380, h: 72 });

  const xs = tree.map((_, i) => 40 + i * colW + colW / 2);
  if (xs.length) {
    lines.push({
      d: `M${mx} 88V114H${xs[0]}M${mx} 114H${xs[xs.length - 1]}`,
      kind: 'trunk',
      lit: tree.some((d) => d.lit > 0),
    });
  }

  let maxBottom = 560;
  tree.forEach((d, idx) => {
    const x = xs[idx];
    const domainLit = d.lit > 0;
    if (idx > 0) seams.push({ x: x - colW / 2, top: 132, bottom: 980 });
    lines.push({ d: `M${x} 114V146`, domain: d, kind: 'trunk', lit: domainLit });
    items.push({ id: `domain:${d.id}`, kind: 'domain', x, y: 218, w: 230, h: 144, domain: d, accent: d.accentColor });

    let y = 336;
    for (const g of d.groups) {
      items.push({
        id: `group:${d.id}:${g.name}`,
        kind: 'group',
        x,
        y,
        w: 244,
        h: 40,
        domain: d,
        group: g,
        accent: d.accentColor,
      });
      const step = Math.min(182, (colW - 44) / Math.max(1, g.leaves.length));
      const leafY = y + 122;
      g.leaves.forEach((leaf, li) => {
        const lx = x + (li - (g.leaves.length - 1) / 2) * step;
        lines.push({
          d: `M${x} ${y + 20}V${y + 34}H${lx}V${leafY - cardH / 2}`,
          domain: d,
          group: g,
          leaf,
          kind: 'branch',
          lit: leaf.lit,
        });
        items.push({
          id: `leaf:${leaf.id}`,
          kind: 'leaf',
          x: lx,
          y: leafY,
          w: cardW,
          h: cardH,
          domain: d,
          group: g,
          leaf,
          accent: d.accentColor,
        });
      });
      y += 242;
    }

    const domainFutures = futures.filter((f) => f.zoneId === d.id && f.tier !== 'apex');
    if (domainFutures.length) {
      const fStep = Math.min(194, (colW - 36) / Math.max(1, domainFutures.length));
      domainFutures.forEach((f, fi) => {
        const fx = x + (fi - (domainFutures.length - 1) / 2) * fStep;
        lines.push({ d: `M${x} ${y - 26}H${fx}V${y + 20}`, domain: d, future: f, kind: 'future' });
        items.push({
          id: `future:${f.id}`,
          kind: f.tier === 'fusion' ? 'fusion' : 'future',
          x: fx,
          y: y + 100,
          w: cardW,
          h: cardH,
          domain: d,
          future: f,
          accent: d.accentColor,
        });
      });
      y += 220;
    }
    maxBottom = Math.max(maxBottom, y + 36);
  });

  for (const s of seams) s.bottom = maxBottom - 20;

  return {
    layoutStyle: 'vertical',
    mode: 'atlas',
    width,
    height: maxBottom,
    items,
    lines,
    seams,
    junctions,
  };
}
