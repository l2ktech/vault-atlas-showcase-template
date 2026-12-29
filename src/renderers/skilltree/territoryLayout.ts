import type { SkillDomain, SkillGroup } from '../../core/skillIndex';
import type { FrontierNodeSpec } from '../../core/skillGrowth';
import type {
  ContinentBanner,
  Frame,
  GroupTrayBox,
  Placement,
  TerritoryBox,
  TreeLayout,
  TreeLine,
} from './skillLayout';

const MARGIN = 32;
const GUTTER = 32;
const PAD = 22;
const TRAY_GAP = 18;
const CARD_W = 216;
const CARD_H = 176;
const GAP = 14;
const ARROW = 52;
const DIVIDER = 32;
const DOMAIN_HEAD = 148;
const TRAY_HEAD = 60;
const INSET = 14;
const BANNER = 120;
const CROWN = 122;
const TEMPLE_H = 200;
const TEMPLE_MIN = 400;
const FUSION_MIN = 330;
const GOLD = '#ffd789';

type Tray = {
  group: SkillGroup;
  plans: FrontierNodeSpec[];
  cols: number;
  futureCols: number;
  width: number;
  height: number;
};

type District = {
  domain: SkillDomain;
  accent: string;
  trays: Tray[];
  fusions: FrontierNodeSpec[];
  width: number;
  height: number;
};

type Column = { zones: District[]; width: number; height: number };

const span = (n: number, size: number, gap: number) => n * size + Math.max(0, n - 1) * gap;

function measureTray(group: SkillGroup, plans: FrontierNodeSpec[]): Tray {
  const n = group.leaves.length;
  const m = plans.length;
  const sequence = group.relation === 'sequence';
  const capacity = Math.max(4, Math.ceil(Math.sqrt((n + m) * 1.6)));
  const rows = Math.max(1, Math.ceil((sequence ? Math.max(1, m) : n + m) / capacity));
  const cols = sequence ? n : Math.ceil(n / rows);
  const futureCols = Math.ceil(m / rows);
  const width =
    INSET * 2 +
    span(cols, CARD_W, sequence ? ARROW : GAP) +
    (m && n ? DIVIDER : 0) +
    span(futureCols, CARD_W, GAP);
  return {
    group,
    plans,
    cols,
    futureCols,
    width,
    height: TRAY_HEAD + span(rows, CARD_H, GAP) + INSET,
  };
}

function measureDomain(domain: SkillDomain, plans: FrontierNodeSpec[]): District {
  const groups = new Map<SkillGroup, FrontierNodeSpec[]>(domain.groups.map((g) => [g, []]));
  const fusions: FrontierNodeSpec[] = [];
  for (const f of plans) {
    if (f.tier === 'fusion') {
      fusions.push(f);
      continue;
    }
    const group =
      domain.groups.find((g) => g.name === f.groupName) ??
      domain.groups.find((g) => g.leaves.some((l) => f.prereqIds.includes(l.id))) ??
      groups.keys().next().value;
    if (group) groups.get(group)!.push(f);
  }
  const trays = Array.from(groups, ([g, fs]) => measureTray(g, fs));
  const width = Math.max(
    760,
    2 * PAD + Math.max(span(fusions.length, FUSION_MIN, GAP), ...trays.map((t) => t.width)),
  );
  const height =
    DOMAIN_HEAD +
    PAD +
    trays.reduce((h, t) => h + t.height + TRAY_GAP, 0) +
    (fusions.length ? CARD_H : trays.length ? -TRAY_GAP : 0);
  return { domain, accent: domain.accentColor || '#78d494', trays, fusions, width, height };
}

function waterfall(zones: District[], count: number): Column[] {
  const columns: Column[] = Array.from({ length: count }, () => ({ zones: [], width: 0, height: 0 }));
  for (const zone of [...zones].sort((a, b) => b.height - a.height)) {
    const col = columns.reduce((a, b) => (a.height <= b.height ? a : b));
    if (col.zones.length) col.height += GUTTER;
    col.height += zone.height;
    col.width = Math.max(col.width, zone.width);
    col.zones.push(zone);
  }
  const rank = (a: District, b: District) => zones.indexOf(a) - zones.indexOf(b);
  columns.forEach((c) => c.zones.sort(rank));
  return columns.sort((a, b) => rank(a.zones[0], b.zones[0]));
}

/**
 * Territory Grid Layout: cleanly arranges every Vault domain into distinct beveled
 * panels with pipeline trays, branch evolution slots, fusion milestones, and top apex temples.
 */
export function territorySkillLayout(
  tree: SkillDomain[],
  viewport: Frame,
  futures: FrontierNodeSpec[] = [],
): TreeLayout {
  const continents: ContinentBanner[] = [];
  const territories: TerritoryBox[] = [];
  const trays: GroupTrayBox[] = [];
  const items: Placement[] = [];
  const lines: TreeLine[] = [];

  const byId = new Map(tree.map((d) => [d.id, d]));
  const plans = new Map<SkillDomain, FrontierNodeSpec[]>(tree.map((d) => [d, []]));
  const goals: FrontierNodeSpec[] = [];

  for (const f of new Map(futures.map((item) => [item.id, item])).values()) {
    if (!f.id) continue;
    if (f.tier === 'apex') {
      goals.push(f);
    } else {
      const domain = byId.get(f.zoneId) ?? f.zoneIds?.map((id) => byId.get(id)).find(Boolean);
      if (domain) plans.get(domain)!.push(f);
    }
  }

  const districts = tree.map((d) => measureDomain(d, plans.get(d) || []));
  const head = CROWN + (goals.length ? TEMPLE_H + TRAY_GAP : 0) + GUTTER;
  const start = MARGIN + head + BANNER + TRAY_GAP;
  const targetAspect = Math.min(1.88, Math.max(1.58, viewport.w / Math.max(1, viewport.h)));

  const candidateColCounts = Array.from(
    { length: Math.min(districts.length, 3) || 1 },
    (_, i) => i + 1,
  );
  const best = candidateColCounts
    .map((cnt) => {
      const columns = districts.length ? waterfall(districts, cnt) : [];
      const body = columns.reduce((w, col) => w + col.width + GUTTER, 0) - GUTTER;
      const w = 2 * MARGIN + Math.max(body, span(goals.length, TEMPLE_MIN, TRAY_GAP), 1040);
      const h = start + Math.max(0, ...columns.map((c) => c.height)) + MARGIN;
      const score = Math.max(w, h * targetAspect) + 0.08 * Math.abs(w - h * targetAspect);
      const width = Math.max(w, Math.ceil(h * 1.56));
      const height = Math.max(h, Math.ceil(w / 1.92));
      return {
        score,
        width,
        height,
        columns,
        extra: (width - 2 * MARGIN - body) / Math.max(1, columns.length),
      };
    })
    .reduce((a, b) => (a.score <= b.score ? a : b));

  const { width, height, columns, extra } = best;
  const center = { x: width / 2, y: MARGIN + CROWN / 2 };

  function place(
    kind: Placement['kind'],
    x: number,
    y: number,
    w: number,
    h: number,
    data: Pick<Placement, 'domain' | 'group' | 'future' | 'leaf' | 'accent'>,
  ) {
    const { domain, group, future, leaf } = data;
    const id = JSON.stringify([kind, domain?.id, group?.name, future?.id || leaf?.id]);
    items.push({
      ...data,
      kind,
      id,
      x,
      y,
      w,
      h,
      relation: group ? group.relation ?? 'parallel' : undefined,
    });
  }

  place('root', center.x, center.y, 600, CROWN, { accent: GOLD });

  if (goals.length) {
    continents.push({
      id: 'apex',
      realm: 'apex',
      title: '星穹愿景目标星殿',
      subtitle: `${goals.length} 座星殿`,
      accent: GOLD,
      x: MARGIN,
      y: MARGIN,
      w: width - MARGIN * 2,
      h: head - GUTTER,
    });
    const pitch = (width - 2 * MARGIN + TRAY_GAP) / goals.length;
    goals.forEach((future, i) => {
      place(
        'apex',
        center.x + (i - (goals.length - 1) / 2) * pitch,
        MARGIN + CROWN + TRAY_GAP + TEMPLE_H / 2,
        Math.min(760, pitch - TRAY_GAP),
        TEMPLE_H,
        { future, accent: GOLD },
      );
    });
  }

  function drawZone(zone: District, x: number, y: number, w: number, h: number) {
    const { domain, accent, fusions } = zone;
    const data = { domain, accent };
    territories.push({
      id: 'territory:' + domain.id,
      domainId: domain.id,
      title: domain.short || domain.name,
      tagline: domain.tagline || domain.name,
      accent,
      lit: domain.lit,
      count: domain.count,
      x,
      y,
      w,
      h,
    });
    place('domain', x + w / 2, y + DOMAIN_HEAD / 2, w - 2 * PAD, DOMAIN_HEAD - 24, data);

    let top = y + DOMAIN_HEAD;
    const extraPerTray = zone.trays.length ? (h - zone.height) / zone.trays.length : 0;
    for (const t of zone.trays) {
      const { group, cols, futureCols } = t;
      const relation = group.relation ?? 'parallel';
      const tw = w - 2 * PAD;
      const th = t.height + extraPerTray;
      const left = x + PAD;
      const gap = relation === 'sequence' ? ARROW : GAP;
      const split = cols && futureCols ? DIVIDER : 0;
      const slack = (tw - t.width) / Math.max(1, cols + futureCols);
      const existingWidth = span(cols, CARD_W, gap) + cols * slack;
      const extensionX = futureCols ? left + INSET + existingWidth + split / 2 : undefined;

      trays.push({
        id: JSON.stringify([domain.id, group.name]),
        domainId: domain.id,
        groupName: group.name,
        relation,
        summary: group.summary,
        accent,
        x: left,
        y: top,
        w: tw,
        h: th,
        extensionX,
      });
      place('group', x + w / 2, top + 28, tw - 20, 42, { ...data, group });

      const cardW = CARD_W + Math.min(slack, 96);
      const rowCenter = top + TRAY_HEAD + (th - TRAY_HEAD - INSET) / 2;

      const drawPool = (isFuture: boolean, capacity: number, mid: number, gutter: number) => {
        if (!capacity) return;
        const count = isFuture ? t.plans.length : group.leaves.length;
        const rows = Math.ceil(count / capacity);
        const step = cardW + gutter;
        const cardH = Math.min(238, (th - TRAY_HEAD - INSET + GAP) / rows - GAP);
        for (let i = 0; i < count; i++) {
          const col = i % capacity;
          const row = Math.floor(i / capacity);
          const rowLen = Math.min(capacity, count - row * capacity);
          const cx = mid + (col - (rowLen - 1) / 2) * step;
          const cy = rowCenter + (row - (rows - 1) / 2) * (cardH + GAP);
          if (isFuture) {
            place('future', cx, cy, cardW, cardH, { ...data, group, future: t.plans[i] });
          } else {
            const leaf = group.leaves[i];
            place('leaf', cx, cy, cardW, cardH, { ...data, group, leaf });
            if (relation === 'sequence' && col > 0) {
              const edge = cx - cardW / 2;
              lines.push({
                kind: 'branch',
                domain,
                group,
                leaf,
                lit: leaf.lit && group.leaves[i - 1].lit,
                d: `M${edge - gutter + 4} ${cy}H${edge - 5}`,
              });
            }
          }
        }
      };

      drawPool(false, cols, left + INSET + existingWidth / 2, gap);
      drawPool(true, futureCols, left + (tw + existingWidth + split) / 2, GAP);
      top += th + TRAY_GAP;
    }

    if (fusions.length) {
      const pitch = (w - 2 * PAD + GAP) / fusions.length;
      fusions.forEach((future, i) => {
        place(
          'fusion',
          x + w / 2 + (i - (fusions.length - 1) / 2) * pitch,
          y + h - PAD - CARD_H / 2,
          Math.min(820, pitch - GAP),
          CARD_H,
          { ...data, future },
        );
      });
    }
  }

  let left = MARGIN;
  if (columns.length) {
    for (const col of columns) {
      const w = col.width + extra;
      const avail = height - MARGIN - start - GUTTER * (col.zones.length - 1);
      const rawH = Math.max(1, col.height - GUTTER * (col.zones.length - 1));
      const scale = avail / rawH;
      let y = start;
      for (const zone of col.zones) {
        const h = zone.height * scale;
        drawZone(zone, left, y, w, h);
        y += h + GUTTER;
      }
      left += w + GUTTER;
    }
    continents.push({
      id: 'atlas',
      realm: 'atlas',
      title: '知识技能全景星域',
      subtitle: `${tree.length} 大疆域`,
      accent: GOLD,
      x: MARGIN,
      y: MARGIN + head,
      w: width - MARGIN * 2,
      h: BANNER,
    });
  }

  return {
    mode: 'atlas',
    layoutStyle: 'territory',
    width,
    height,
    center,
    items,
    lines,
    continents,
    territories,
    trays,
    seams: [],
    junctions: [],
  };
}
