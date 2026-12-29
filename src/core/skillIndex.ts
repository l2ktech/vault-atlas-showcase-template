import type { AtlasNode, AtlasZone, VaultMapIR } from '../types/atlas';

export interface SkillLeaf {
  id: string;
  label: string;
  name: string;
  zone: string;
  group: string;
  lit: boolean;
  node?: AtlasNode;
}

export type SkillGroupRelation = 'parallel' | 'sequence';

export interface SkillGroup {
  relation?: SkillGroupRelation;
  summary?: string;
  name: string;
  leaves: SkillLeaf[];
}

export interface SkillDomain {
  id: string;
  name: string;
  short: string;
  accentColor?: string;
  tagline?: string;
  groups: SkillGroup[];
  count: number;
  lit: number;
}

const DOMAIN_META: { match: RegExp; short: string; accentColor: string; tagline: string }[] = [
  { match: /AI|Engineering/i, short: 'AI 工程', accentColor: '#c084fc', tagline: '提示词、检索与智能体编排' },
  { match: /Frontend|Craft/i, short: '前端图形', accentColor: '#38bdf8', tagline: '设计体系、三维画布与性能剖析' },
  { match: /Backend|Services/i, short: '后端服务', accentColor: '#34d399', tagline: '网关、队列、缓存与全链路观测' },
  { match: /Knowledge|Ops/i, short: '知识运营', accentColor: '#f5b942', tagline: '笔记规范、增量摘要与静态站点' },
  { match: /Productivity|Dev/i, short: '工程效能', accentColor: '#2dd4bf', tagline: '命令行工具、质量门禁与沙箱复现' },
];

const FALLBACK_COLORS = ['#edbd63', '#5cb7ff', '#78d494', '#bd98ff', '#46d6cc', '#ff8084'];

export function unnumber(s: string): string {
  return (
    s
      .replace(/^\d{1,3}[-_.\s]+/, '')
      .replace(/\.md$/i, '')
      .trim() || s
  );
}

function shortWord(name: string): string {
  const clean = name.replace(/[-_]/g, ' ').trim();
  if (Array.from(clean).length <= 8) return clean;
  return Array.from(clean).slice(0, 7).join('') + '…';
}

export function describeSkill(zoneName: string, id: string, node?: AtlasNode): SkillLeaf {
  const parts = id.split('/');
  const fallbackName = unnumber(parts.at(-1) || id).replace(/-/g, ' ');
  const name = node?.title || fallbackName;
  const label = node?.skillName || node?.shortTitle || shortWord(name);
  const group = node?.skillGroup || (parts.length > 2 ? unnumber(parts[1]) : '核心实践');
  return {
    id,
    label,
    name,
    zone: zoneName,
    group,
    lit: Boolean(node?.skillLit),
    node,
  };
}

export function buildSkillTree(ir: VaultMapIR): SkillDomain[] {
  const domains = new Map<string, SkillDomain>();

  function ensure(zone: AtlasZone, idx: number): SkillDomain {
    const existing = domains.get(zone.id);
    if (existing) return existing;
    const preset = DOMAIN_META.find((m) => m.match.test(zone.name) || m.match.test(zone.folderPath));
    const created: SkillDomain = {
      id: zone.id,
      name: zone.name,
      short: preset?.short || zone.shortName || zone.name,
      accentColor: preset?.accentColor || zone.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      tagline: preset?.tagline || zone.description || zone.name,
      groups: [],
      count: 0,
      lit: 0,
    };
    domains.set(zone.id, created);
    return created;
  }

  ir.zones.forEach((z, idx) => ensure(z, idx));

  for (const node of ir.nodes) {
    const d = domains.get(node.zoneId);
    if (!d) continue;
    const leaf = describeSkill(d.name, node.id, node);
    let group = d.groups.find((g) => g.name === leaf.group);
    if (!group) {
      group = { name: leaf.group, leaves: [], relation: 'parallel', summary: '并列能力模块' };
      d.groups.push(group);
    }
    group.leaves.push(leaf);
    d.count += 1;
    if (leaf.lit) d.lit += 1;
  }

  for (const d of domains.values()) {
    for (const g of d.groups) {
      // Mark linear multi-stage workflow groups as visual pipelines
      if (g.leaves.length >= 2 && /提示与检索|沉淀与索引|工具与流水线/.test(g.name)) {
        g.relation = 'sequence';
        g.summary = `${g.leaves.map((l) => l.label).join(' → ')}`;
      }
    }
  }

  return Array.from(domains.values()).sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}
