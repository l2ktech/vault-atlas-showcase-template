import type { SkillDomain } from '../../core/skillIndex';
import type { FrontierNodeSpec } from '../../core/skillGrowth';
import type { Placement, TreeLayout, TreeLine } from './skillLayout';

/**
 * Astrolabe Radial Fan Layout: renders domains along concentric orbital rings
 * radiating outward from the central core toward branch frontiers, fusions, and apex temples.
 */
export function fanSkillLayout(
  tree: SkillDomain[],
  futures: FrontierNodeSpec[] = [],
): TreeLayout {
  const width = 3000;
  const height = 2160;
  const cx = width / 2;
  const cy = height / 2 + 40;
  const aspect = 1.26;

  const rings: NonNullable<TreeLayout['rings']> = [
    { rx: 320 * aspect, ry: 320, label: '疆域', kind: 'domain' },
    { rx: 580 * aspect, ry: 580, label: '核心技能', kind: 'skill' },
    { rx: 780 * aspect, ry: 780, label: '前沿演进', kind: 'future' },
    { rx: 940 * aspect, ry: 940, label: '融合星环', kind: 'fusion' },
    { rx: 1120 * aspect, ry: 1120, label: '愿景星殿', kind: 'apex' },
  ];

  const items: Placement[] = [];
  const lines: TreeLine[] = [];
  const sectors: NonNullable<TreeLayout['sectors']> = [];

  items.push({ id: 'root', kind: 'root', x: cx, y: cy, w: 220, h: 220, accent: '#ffd789' });

  const n = Math.max(1, tree.length);
  const sectorSpan = (Math.PI * 2) / n;
  const polar = (r: number, a: number) => ({ x: cx + Math.cos(a) * r * aspect, y: cy + Math.sin(a) * r });

  tree.forEach((d, di) => {
    const startAngle = -Math.PI / 2 + di * sectorSpan;
    const endAngle = startAngle + sectorSpan;
    const midAngle = (startAngle + endAngle) / 2;

    sectors.push({
      domainId: d.id,
      name: d.short,
      startAngle,
      endAngle,
      midAngle,
      innerRx: 210 * aspect,
      innerRy: 210,
      outerRx: 1040 * aspect,
      outerRy: 1040,
    });

    const dp = polar(310, midAngle);
    items.push({
      id: `domain:${d.id}`,
      kind: 'domain',
      x: dp.x,
      y: dp.y,
      w: 204,
      h: 132,
      domain: d,
      accent: d.accentColor,
      angle: midAngle,
    });
    lines.push({ d: `M${cx} ${cy}L${dp.x} ${dp.y}`, domain: d, kind: 'trunk', lit: d.lit > 0 });

    const allLeaves = d.groups.flatMap((g) => g.leaves.map((leaf) => ({ g, leaf })));
    const leafPad = sectorSpan * 0.14;
    allLeaves.forEach(({ g, leaf }, li) => {
      const frac = allLeaves.length > 1 ? li / (allLeaves.length - 1) : 0.5;
      const a = startAngle + leafPad + frac * (sectorSpan - leafPad * 2);
      const lp = polar(580, a);
      items.push({
        id: `leaf:${leaf.id}`,
        kind: 'leaf',
        x: lp.x,
        y: lp.y,
        w: 176,
        h: 158,
        domain: d,
        group: g,
        leaf,
        accent: d.accentColor,
        angle: a,
      });
      lines.push({ d: `M${dp.x} ${dp.y}L${lp.x} ${lp.y}`, domain: d, group: g, leaf, kind: 'branch', lit: leaf.lit });
    });

    const branchFutures = futures.filter((f) => f.zoneId === d.id && f.tier === 'branch');
    branchFutures.forEach((f, fi) => {
      const frac = branchFutures.length > 1 ? fi / (branchFutures.length - 1) : 0.5;
      const a = startAngle + leafPad + frac * (sectorSpan - leafPad * 2);
      const fp = polar(780, a);
      items.push({
        id: `future:${f.id}`,
        kind: 'future',
        x: fp.x,
        y: fp.y,
        w: 178,
        h: 158,
        domain: d,
        future: f,
        accent: d.accentColor,
        angle: a,
      });
    });

    const fusionFutures = futures.filter((f) => f.zoneId === d.id && f.tier === 'fusion');
    fusionFutures.forEach((f, fi) => {
      const frac = fusionFutures.length > 1 ? fi / (fusionFutures.length - 1) : 0.5;
      const a = startAngle + sectorSpan * 0.25 + frac * sectorSpan * 0.5;
      const fp = polar(940, a);
      items.push({
        id: `fusion:${f.id}`,
        kind: 'fusion',
        x: fp.x,
        y: fp.y,
        w: 196,
        h: 164,
        domain: d,
        future: f,
        accent: '#d4b5ff',
        angle: a,
      });
    });
  });

  const apexes = futures.filter((f) => f.tier === 'apex');
  apexes.forEach((f, i) => {
    const a = -Math.PI / 2 + (i - (apexes.length - 1) / 2) * 0.55;
    const ap = polar(1090, a);
    items.push({
      id: `apex:${f.id}`,
      kind: 'apex',
      x: ap.x,
      y: ap.y,
      w: 248,
      h: 174,
      future: f,
      accent: '#ffd789',
      angle: a,
    });
  });

  return {
    layoutStyle: 'fan',
    mode: 'atlas',
    width,
    height,
    center: { x: cx, y: cy },
    rings,
    sectors,
    items,
    lines,
    seams: [],
    junctions: [],
  };
}
