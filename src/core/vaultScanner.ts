import type {
  AtlasEdge,
  AtlasNode,
  AtlasZone,
  IntentDefinition,
  NodeTelemetry,
  VaultFsAdapter,
  VaultMapIR,
} from '../types/atlas';
import { normalizeMapState, parseMarkdownDocument, sanitizeSensitiveText } from './markdownParser';

export const DEFAULT_INTENTS: IntentDefinition[] = [
  {
    id: 'ai-engineering',
    name: 'AI 工程与智能体编排',
    shortName: 'AI 工程',
    icon: 'cpu',
    color: '#c084fc',
    description: '提示词实验、RAG 检索管道、多阶段智能体编排与离线质量评测',
    keywords: ['ai', 'prompt', 'rag', 'agent', 'eval', '提示词', '检索', '智能体', '评测'],
  },
  {
    id: 'frontend-viz',
    name: '前端工程与 3D 可视化',
    shortName: '前端图形',
    icon: 'layers',
    color: '#38bdf8',
    description: '设计令牌、Three.js 立体画布、SVG 图谱与渲染性能剖析',
    keywords: ['frontend', 'design', 'threejs', 'webgl', 'perf', '前端', '画布', '渲染', '性能'],
  },
  {
    id: 'backend-platform',
    name: '后端服务与可观测性',
    shortName: '后端服务',
    icon: 'server',
    color: '#34d399',
    description: '统一 API 网关、异步事件队列、分布式缓存与可观测性中枢',
    keywords: ['backend', 'gateway', 'api', 'queue', 'cache', 'observability', '网关', '队列', '缓存', '可观测'],
  },
  {
    id: 'knowledge-ops',
    name: '知识运营与静态发布',
    shortName: '知识运营',
    icon: 'book-open',
    color: '#f59e0b',
    description: 'Obsidian 模板规范、增量摘要与静态知识站点发布',
    keywords: ['obsidian', 'knowledge', 'template', 'digest', 'docs', '笔记', '摘要', '文档'],
  },
  {
    id: 'dev-productivity',
    name: '工程效能与质量门禁',
    shortName: '工程效能',
    icon: 'wrench',
    color: '#2dd4bf',
    description: 'CLI 工具箱、CI 自动化门禁与本地隔离开发沙箱',
    keywords: ['cli', 'ci', 'automation', 'sandbox', 'devops', '脚手架', '门禁', '沙箱'],
  },
];

const PALETTE = [
  { color: '#c084fc', accentColor: '#e9d5ff' },
  { color: '#38bdf8', accentColor: '#7dd3fc' },
  { color: '#34d399', accentColor: '#6ee7b7' },
  { color: '#f59e0b', accentColor: '#fde68a' },
  { color: '#2dd4bf', accentColor: '#99f6e4' },
];

function stripOrder(name: string): string {
  return name.replace(/\.md$/i, '').replace(/^\d{1,3}[-_.\s]+/, '').trim() || name;
}

function orderOf(name: string): number {
  const m = name.match(/^(\d{1,3})[-_.\s]/);
  return m ? Number(m[1]) : 999;
}

/**
 * In-memory / browser-compatible Vault scanner following the two-level Obsidian convention.
 * For CLI static compilation, prefer `scripts/scan-vault.mjs`.
 */
export async function scanVault(adapter: VaultFsAdapter): Promise<VaultMapIR> {
  const entries = await adapter.listEntries();
  const mdFiles = entries.filter((e) => !e.isFolder && e.name.toLowerCase().endsWith('.md'));

  const byZoneAndProj = new Map<string, Map<string, typeof mdFiles>>();
  for (const file of mdFiles) {
    const parts = file.path.split('/').filter(Boolean);
    if (parts.length < 3) continue;
    const [zoneFolder, projFolder] = parts;
    if (zoneFolder.startsWith('.') || projFolder.startsWith('.')) continue;
    let projs = byZoneAndProj.get(zoneFolder);
    if (!projs) {
      projs = new Map();
      byZoneAndProj.set(zoneFolder, projs);
    }
    const list = projs.get(projFolder) ?? [];
    list.push(file);
    projs.set(projFolder, list);
  }

  const zones: AtlasZone[] = [];
  const nodes: AtlasNode[] = [];
  const telemetry: Record<string, NodeTelemetry> = {};
  const wikilinksByNode = new Map<string, string[]>();
  const sortedZones = [...byZoneAndProj.keys()].sort((a, b) => orderOf(a) - orderOf(b) || a.localeCompare(b));

  for (let zi = 0; zi < sortedZones.length; zi++) {
    const zoneFolder = sortedZones[zi];
    const projs = byZoneAndProj.get(zoneFolder)!;
    const zoneId = `zone:${zoneFolder}`;
    const zoneName = stripOrder(zoneFolder).replace(/-/g, ' ');
    const pal = PALETTE[zi % PALETTE.length];
    const zoneNodes: AtlasNode[] = [];

    for (const projFolder of [...projs.keys()].sort((a, b) => orderOf(a) - orderOf(b) || a.localeCompare(b))) {
      const files = projs.get(projFolder)!;
      const entry = files.find((f) => /^00-|^readme\.md$/i.test(f.name)) ?? files[0];
      const raw = await adapter.readText(entry.path);
      const parsed = parseMarkdownDocument(raw, entry.path, stripOrder(projFolder).replace(/-/g, ' '));
      const openTasks = parsed.tasks.filter((t) => !t.done && !t.inferred);
      const p0Count = openTasks.filter((t) => t.priority === 'P0').length;
      const status =
        parsed.frontmatter.mapState ??
        normalizeMapState(parsed.frontmatter.status) ??
        (p0Count > 0 ? 'p0' : 'active');
      const id = `${zoneFolder}/${projFolder}`;
      const title = sanitizeSensitiveText(parsed.frontmatter.title || parsed.h1Title || stripOrder(projFolder));
      const riskScore = Math.min(100, 14 + p0Count * 20 + openTasks.length * 5);

      const node: AtlasNode = {
        id,
        zoneId,
        title,
        shortTitle: title.slice(0, 20),
        folderPath: id,
        entryFile: entry.path,
        relatedFiles: files.map((f) => ({
          label: f.name.replace(/\.md$/i, ''),
          path: f.path,
          role: /^00-/i.test(f.name) ? 'overview' : /^02-/i.test(f.name) ? 'tasks' : 'guide',
        })),
        nodeKind: 'project',
        status,
        priority: parsed.frontmatter.priority ?? (p0Count > 0 ? 'P0' : 'none'),
        skillKey: parsed.frontmatter.id ? `id:${parsed.frontmatter.id}` : `path:${id}`,
        skillLit: parsed.frontmatter.raw.map_skill_lit === true,
        briefIntro: parsed.briefIntro,
        quickUsage: parsed.quickUsage,
        nextAction: parsed.frontmatter.nextAction || openTasks[0]?.text || '',
        tasks: parsed.tasks,
        openTaskCount: openTasks.length,
        p0TaskCount: p0Count,
        wordCount: parsed.wordCount,
        fileSizeBytes: entry.sizeBytes ?? raw.length,
        updatedAt: parsed.frontmatter.updated ?? new Date().toISOString().slice(0, 10),
        isNew: false,
        intents: DEFAULT_INTENTS.filter((it) =>
          it.keywords.some((k) => `${title} ${zoneName}`.toLowerCase().includes(k)),
        )
          .slice(0, 2)
          .map((it) => it.id),
        webLinks: parsed.webLinks,
        obsidianLinks: [],
        contentHash: parsed.contentHash,
        aiEnriched: false,
        riskScore,
        tags: parsed.frontmatter.tags,
        nodeArchetype: 'workshop',
      };
      nodes.push(node);
      zoneNodes.push(node);
      wikilinksByNode.set(id, parsed.wikilinks);
      telemetry[id] = {
        onlineStatus: status === 'dry_run' ? 'unknown' : p0Count > 0 ? 'degraded' : 'up',
        pulseIntensity: p0Count > 0 ? 0.85 : 0.4,
        activeTrafficCount: openTasks.length + 1,
      };
    }

    zones.push({
      id: zoneId,
      name: zoneName,
      shortName: zoneName,
      order: orderOf(zoneFolder),
      folderPath: zoneFolder,
      color: pal.color,
      accentColor: pal.accentColor,
      nodeCount: zoneNodes.length,
      p0Count: zoneNodes.filter((n) => n.p0TaskCount > 0).length,
      avgRiskScore: Math.round(zoneNodes.reduce((s, n) => s + n.riskScore, 0) / Math.max(1, zoneNodes.length)),
      morphology: 'A',
    });
  }

  const lookup = new Map<string, string>();
  for (const n of nodes) {
    lookup.set(n.id.toLowerCase(), n.id);
    lookup.set(n.title.toLowerCase(), n.id);
  }
  const edges: AtlasEdge[] = [];
  for (const [source, links] of wikilinksByNode.entries()) {
    for (const ref of links) {
      const target = lookup.get(ref.replace(/\/00-Overview$/i, '').toLowerCase());
      if (target && target !== source) {
        edges.push({ id: `e:${edges.length + 1}`, source, target, kind: 'wikilink', weight: 1 });
      }
    }
  }

  return {
    vaultName: adapter.vaultName,
    generatedAt: new Date().toISOString(),
    schemaVersion: '2.0',
    zones,
    nodes,
    edges,
    intents: DEFAULT_INTENTS,
    telemetry,
  };
}
