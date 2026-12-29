#!/usr/bin/env node
/**
 * Vault Atlas · Universal Obsidian Markdown Vault Scanner
 * -----------------------------------------------------------------------------
 * Zero-dependency ESM scanner that compiles any two-level Obsidian vault +
 * islands configuration JSON into a static `AtlasBundle` JSON snapshot:
 *   - `ir`       (VaultMapIR: zones, nodes, edges, intents, telemetry)
 *   - `city`     (CitySnapshot: islands, buildings, 4-lane routes)
 *   - `topology` (TopologyGraph: regions, gateways, nodes, dependency links)
 *
 * Usage:
 *   node scripts/scan-vault.mjs
 *   node scripts/scan-vault.mjs --vault ./my-vault --islands ./my-islands.json --out ./bundle.json
 */

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    vault: path.join(repoRoot, 'examples/demo-vault'),
    islands: path.join(repoRoot, 'examples/demo-islands.config.json'),
    out: path.join(repoRoot, 'examples/demo-bundle.json'),
  };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--vault' && argv[i + 1]) args.vault = path.resolve(argv[++i]);
    else if (token === '--islands' && argv[i + 1]) args.islands = path.resolve(argv[++i]);
    else if (token === '--out' && argv[i + 1]) args.out = path.resolve(argv[++i]);
  }
  return args;
}

const EXCLUDE_SEGMENTS = new Set([
  '.obsidian',
  '.git',
  '.trash',
  '.vault-atlas',
  'node_modules',
  'dist',
  'assets',
  'attachments',
]);

const ZONE_PALETTE = [
  { color: '#c084fc', accentColor: '#e9d5ff' },
  { color: '#38bdf8', accentColor: '#7dd3fc' },
  { color: '#34d399', accentColor: '#6ee7b7' },
  { color: '#f59e0b', accentColor: '#fde68a' },
  { color: '#2dd4bf', accentColor: '#99f6e4' },
  { color: '#fb7185', accentColor: '#fecdd3' },
  { color: '#60a5fa', accentColor: '#bfdbfe' },
  { color: '#a78bfa', accentColor: '#ddd6fe' },
];

const DEFAULT_INTENTS = [
  {
    id: 'ai-engineering',
    name: 'AI 工程与智能体编排',
    shortName: 'AI 工程',
    icon: 'cpu',
    color: '#c084fc',
    description: '提示词实验、RAG 检索管道、多阶段 Agent 编排与离线质量评测',
    keywords: ['ai', 'prompt', 'rag', 'agent', 'eval', 'vector', 'model', '提示词', '检索', '智能体', '评测'],
  },
  {
    id: 'frontend-viz',
    name: '前端工程与 3D 可视化',
    shortName: '前端图形',
    icon: 'layers',
    color: '#38bdf8',
    description: '设计令牌、Three.js 立体画布、SVG 图谱与交互帧率性能优化',
    keywords: ['frontend', 'design', 'threejs', 'webgl', 'canvas', 'perf', 'css', 'svg', '前端', '画布', '渲染', '性能'],
  },
  {
    id: 'backend-platform',
    name: '后端服务与可观测性',
    shortName: '后端服务',
    icon: 'server',
    color: '#34d399',
    description: '统一 API 网关、异步事件队列、分布式缓存与全链路监控告警',
    keywords: ['backend', 'gateway', 'api', 'queue', 'event', 'cache', 'observability', 'metrics', '网关', '队列', '缓存', '可观测'],
  },
  {
    id: 'knowledge-ops',
    name: '知识运营与静态发布',
    shortName: '知识运营',
    icon: 'book-open',
    color: '#f59e0b',
    description: 'Obsidian 模板契约、增量摘要引擎与静态知识站点发布',
    keywords: ['obsidian', 'knowledge', 'template', 'digest', 'docs', 'markdown', 'yaml', '笔记', '摘要', '文档', '知识'],
  },
  {
    id: 'dev-productivity',
    name: '工程效能与质量门禁',
    shortName: '工程效能',
    icon: 'wrench',
    color: '#2dd4bf',
    description: '命令行工具箱、CI 自动化门禁、零泄密审计与本地隔离沙箱',
    keywords: ['cli', 'ci', 'automation', 'sandbox', 'devops', 'security', 'scanner', '脚手架', '门禁', '沙箱', '流水线'],
  },
];

const ZONE_TOPIC_FALLBACK = {
  '01-AI-Engineering': 'ai',
  '02-Frontend-Craft': 'frontend',
  '03-Backend-Services': 'services',
  '04-Knowledge-Ops': 'knowledge',
  '05-Dev-Productivity': 'devops',
};

const VALID_SHAPES = new Set([
  'tower',
  'spire',
  'atrium',
  'villa',
  'warehouse',
  'station',
  'radar',
  'stack',
  'round',
  'beacon',
  'lab',
  'terminal',
  'arch',
  'compute',
  'library',
  'foundry',
]);

function sha256Hex(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function sanitizeText(text) {
  if (!text) return '';
  return String(text)
    .replace(/\b(sk-[A-Za-z0-9_-]{16,})\b/g, 'sk-***REDACTED***')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{16,})\b/g, 'gh*_***REDACTED***')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._-]{16,}\b/gi, '$1***REDACTED***')
    .replace(/([?&](?:token|key|api_key|apikey|password|secret)=)[^&\s)'"`]+/gi, '$1***')
    .trim();
}

function extractOrder(name) {
  const m = name.match(/^(\d{1,3})[-_.\s]/);
  return m ? Number(m[1]) : 999;
}

function stripOrder(name) {
  return name.replace(/\.md$/i, '').replace(/^\d{1,3}[-_.\s]+/, '').trim() || name.replace(/\.md$/i, '');
}

function sortNatural(a, b) {
  const oa = extractOrder(a);
  const ob = extractOrder(b);
  if (oa !== ob) return oa - ob;
  return a.localeCompare(b, 'en', { numeric: true });
}

function stripQuotes(s) {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function parseScalar(raw) {
  const t = raw.trim();
  if (!t) return '';
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null' || t === '~') return null;
  if (t.startsWith('[') && t.endsWith(']')) {
    const inner = t.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((item) => stripQuotes(item)).filter(Boolean);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return stripQuotes(t);
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return stripQuotes(t);
}

function parseFrontmatter(md) {
  const normalized = md.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  const raw = {};
  let body = normalized;
  if (match) {
    body = normalized.slice(match[0].length);
    let activeKey = null;
    for (const line of match[1].split('\n')) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const listMatch = line.match(/^\s+-\s+(.+)$/);
      if (listMatch && activeKey) {
        if (!Array.isArray(raw[activeKey])) raw[activeKey] = [];
        raw[activeKey].push(parseScalar(listMatch[1]));
        continue;
      }
      const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) {
        const k = kv[1].trim();
        const v = kv[2].trim();
        if (v === '') {
          raw[k] = [];
          activeKey = k;
        } else {
          raw[k] = parseScalar(v);
          activeKey = null;
        }
      }
    }
  }
  return { raw, body };
}

function toArray(v) {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === 'string' && v.trim()) {
    return v.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

function cleanInline(s) {
  return sanitizeText(s)
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+#(?:P0|P1|P2)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePriority(raw) {
  if (!raw) return 'none';
  const u = String(raw).toUpperCase();
  if (u.includes('P0')) return 'P0';
  if (u.includes('P1')) return 'P1';
  if (u.includes('P2')) return 'P2';
  return 'none';
}

function parseStatus(raw, priority, p0TaskCount) {
  const lower = String(raw || '').toLowerCase().trim();
  if (lower === 'paused' || lower.includes('暂停') || lower.includes('归档')) return 'paused';
  if (lower === 'dry_run' || lower === 'dry-run' || lower.includes('演练')) return 'dry_run';
  if (priority === 'P0' || p0TaskCount > 0 || lower === 'p0') return 'p0';
  if (lower === 'evergreen' || lower.includes('常青')) return 'evergreen';
  return 'active';
}

function parseTasks(md, filePath) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const tasks = [];
  const seen = new Set();
  let inCode = false;
  let calloutActive = false;
  let calloutType = '';
  let calloutPriority = 'none';

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;

    const calloutStart = line.match(/^\s*>\s*\[!([a-zA-Z0-9_-]+)\][+-]?\s*(.*)$/);
    if (calloutStart) {
      calloutActive = true;
      calloutType = calloutStart[1].toLowerCase();
      const titlePri = parsePriority(calloutStart[2]);
      calloutPriority =
        titlePri !== 'none'
          ? titlePri
          : calloutType === 'danger'
            ? 'P0'
            : calloutType === 'warning'
              ? 'P1'
              : 'none';
      continue;
    }
    if (calloutActive && !/^\s*>/.test(line)) {
      calloutActive = false;
      calloutType = '';
      calloutPriority = 'none';
    }

    const cb = line.match(/^\s*(?:>\s*)?[-*]\s+\[([ xX/])\]\s+(.+)$/);
    if (cb) {
      const done = cb[1] === 'x' || cb[1] === 'X';
      const inlinePri = parsePriority(cb[2]);
      const priority = inlinePri !== 'none' ? inlinePri : calloutActive ? calloutPriority : 'none';
      const text = cleanInline(cb[2]);
      const key = `task:${done ? 1 : 0}:${text}`;
      if (text.length >= 2 && !seen.has(key)) {
        seen.add(key);
        tasks.push({ text, priority, done, filePath, line: lineNo });
      }
      continue;
    }

    if (calloutActive && ['danger', 'warning', 'todo'].includes(calloutType)) {
      const bullet = line.match(/^\s*>\s*(?:[-*]|\d+[.)])\s+(.+)$/);
      if (bullet) {
        const inlinePri = parsePriority(bullet[1]);
        const priority = inlinePri !== 'none' ? inlinePri : calloutPriority;
        const text = cleanInline(bullet[1]);
        const key = `hint:${text}`;
        if (text.length >= 2 && !seen.has(key)) {
          seen.add(key);
          tasks.push({ text, priority, done: false, inferred: true, filePath, line: lineNo });
        }
      }
    }
  }
  return tasks;
}

function extractLinks(md) {
  const wikilinks = new Set();
  const webLinks = new Map();

  const mdLinkRe = /\[([^\]]{1,80})\]\((https?:\/\/[^\s)]+)\)/g;
  let m;
  while ((m = mdLinkRe.exec(md)) !== null) {
    const label = cleanInline(m[1]).slice(0, 40);
    const url = sanitizeText(m[2].replace(/[.,;:'"]+$/, ''));
    try {
      const u = new URL(url);
      webLinks.set(u.toString(), {
        label: label || u.hostname,
        url: u.toString(),
        ...(u.port ? { port: Number(u.port) } : {}),
      });
    } catch {
      /* ignore invalid URL */
    }
  }

  const wikiRe = /(!)?\[\[([^\]]+)\]\]/g;
  while ((m = wikiRe.exec(md)) !== null) {
    if (m[1]) continue;
    const target = m[2].split('|')[0].split('#')[0].trim();
    if (target) wikilinks.add(target);
  }

  return {
    wikilinks: [...wikilinks],
    webLinks: [...webLinks.values()],
  };
}

function classifyRole(fileName) {
  const lower = fileName.toLowerCase();
  if (/^00-|^readme\.md$|^index\.md$/i.test(fileName)) return 'overview';
  if (/^01-|status|state/i.test(fileName)) return 'status';
  if (/^02-|task|plan|todo/i.test(fileName)) return 'tasks';
  if (/^03-|troubleshoot|debug/i.test(fileName)) return 'troubleshooting';
  if (/^04-|changelog|log/i.test(fileName)) return 'changelog';
  if (lower === 'agents.md') return 'agents';
  return 'guide';
}

function extractFirstParagraph(body) {
  const stripped = body
    .replace(/```[\s\S]*?```/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('>') && !l.startsWith('-') && !l.startsWith('|'));
  return cleanInline(stripped[0] || '').slice(0, 80);
}

function extractH1(body) {
  const m = body.match(/^#\s+(.+)$/m);
  return m ? cleanInline(m[1]) : undefined;
}

function countWords(body) {
  const stripped = body.replace(/```[\s\S]*?```/g, ' ').replace(/[#>*_`[\]()]/g, ' ');
  const cjk = (stripped.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (stripped.match(/[A-Za-z0-9_-]+/g) || []).length;
  return cjk + latin;
}

function calcRiskScore({ status, priority, openTaskCount, p0TaskCount, rawStatus }) {
  let score = 12;
  const reasons = [];
  if (p0TaskCount > 0) {
    score += Math.min(36, p0TaskCount * 18);
    reasons.push(`${p0TaskCount} 项 P0 待办`);
  }
  if (priority === 'P0') {
    score += 18;
    reasons.push('P0 重点项目');
  } else if (priority === 'P1') {
    score += 8;
  }
  if (openTaskCount > 0) {
    score += Math.min(18, openTaskCount * 4);
  }
  if (status === 'dry_run' || String(rawStatus || '').includes('dry_run')) {
    score += 12;
    reasons.push('试运行待转正');
  }
  if (status === 'evergreen' && p0TaskCount === 0 && openTaskCount <= 1) {
    score = Math.min(score, 26);
  }
  return {
    riskScore: Math.max(0, Math.min(100, Math.round(score))),
    riskReason: reasons.length ? reasons.join(' · ') : undefined,
  };
}

function matchIntents(title, zoneName, tags, intro) {
  const hay = `${title} ${zoneName} ${tags.join(' ')} ${intro}`.toLowerCase();
  const scored = DEFAULT_INTENTS.map((intent) => {
    let score = 0;
    for (const kw of intent.keywords) {
      if (hay.includes(kw.toLowerCase())) score += 2;
    }
    return { id: intent.id, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.length ? scored.slice(0, 2).map((x) => x.id) : ['knowledge-ops'];
}

function inferArchetype(zoneFolder, title) {
  const hay = `${zoneFolder} ${title}`.toLowerCase();
  if (/gateway|router|proxy|ingress/.test(hay)) return 'relay';
  if (/observ|metric|eval|perf|radar/.test(hay)) return 'tower';
  if (/ci|cli|sandbox|build|queue/.test(hay)) return 'forge';
  if (/template|digest|doc|knowledge|obsidian/.test(hay)) return 'library';
  if (/agent|prompt|rag|ai/.test(hay)) return 'hub';
  return 'workshop';
}

function inferShape(explicitShape, zoneFolder, title) {
  if (explicitShape && VALID_SHAPES.has(explicitShape)) return explicitShape;
  const hay = `${zoneFolder} ${title}`.toLowerCase();
  if (/gateway|ingress/.test(hay)) return 'arch';
  if (/observ|eval/.test(hay)) return 'radar';
  if (/rag|vector|compute/.test(hay)) return 'compute';
  if (/agent/.test(hay)) return 'spire';
  if (/template|doc/.test(hay)) return 'library';
  if (/ci|build/.test(hay)) return 'foundry';
  if (/cli/.test(hay)) return 'terminal';
  if (/cache|sandbox/.test(hay)) return 'warehouse';
  if (/queue/.test(hay)) return 'station';
  if (/design/.test(hay)) return 'atrium';
  return 'tower';
}

async function listDirEntries(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return entries
    .filter((e) => !e.name.startsWith('.') && !EXCLUDE_SEGMENTS.has(e.name))
    .sort((a, b) => sortNatural(a.name, b.name));
}

function resolveTarget(rawRef, lookup) {
  const norm = rawRef.replace(/\\/g, '/').replace(/\.md$/i, '').replace(/\/00-Overview$/i, '').trim().toLowerCase();
  if (!norm) return null;
  if (lookup.has(norm)) return lookup.get(norm);
  const seg = norm.split('/').pop();
  if (seg && lookup.has(seg)) return lookup.get(seg);
  return null;
}

function statusToCityStatus(nodeStatus, p0TaskCount) {
  if (p0TaskCount > 0 || nodeStatus === 'p0') return 'warn';
  if (nodeStatus === 'dry_run') return 'unknown';
  if (nodeStatus === 'paused') return 'paused';
  return 'ok';
}

function buildCityAndTopology(ir, islandsConfig, nodeMetaMap) {
  const islands = islandsConfig.islands.map((isl) => ({
    key: isl.key,
    name: isl.name,
    subtitle: isl.subtitle || '',
    role: isl.role || '',
    x: isl.x,
    z: isl.z,
    a: isl.angle ?? 0,
    size: isl.size ?? 24,
    color: isl.color || '#38bdf8',
    region: isl.region || isl.name,
  }));
  const islandByKey = new Map(islands.map((i) => [i.key, i]));

  // 1) Combine configured infrastructure landmarks + scanned vault project buildings
  const sites = [];
  for (const lm of islandsConfig.landmarks || []) {
    if (!islandByKey.has(lm.town)) continue;
    sites.push({
      id: lm.id,
      name: lm.name,
      town: lm.town,
      category: lm.category || 'service',
      shape: VALID_SHAPES.has(lm.shape) ? lm.shape : 'tower',
      topic: lm.topic || 'platform',
      status: lm.status || 'ok',
      summary: lm.summary || lm.name,
      source: lm.source || 'islands.config',
      details: lm.details || [],
      rate: lm.rate ?? 180000,
      active: lm.active ?? 6,
      priority: 1,
    });
  }

  const projectSiteIdByNodeId = new Map();
  for (const node of ir.nodes) {
    const meta = nodeMetaMap.get(node.id) || {};
    const zoneFolder = node.folderPath.split('/')[0];
    const mappedIsland =
      (meta.island && islandByKey.has(meta.island) && meta.island) ||
      (islandsConfig.zoneIslandMap && islandsConfig.zoneIslandMap[zoneFolder]) ||
      islandsConfig.defaultIsland ||
      islands[0]?.key;

    const siteId = `project:${node.id}`;
    projectSiteIdByNodeId.set(node.id, siteId);

    const cityStatus = statusToCityStatus(node.status, node.p0TaskCount);
    const topic = ZONE_TOPIC_FALLBACK[zoneFolder] || 'services';
    sites.push({
      id: siteId,
      name: node.shortTitle,
      town: mappedIsland,
      category: 'project',
      shape: inferShape(meta.shape, zoneFolder, node.title),
      topic,
      status: cityStatus,
      summary: node.briefIntro,
      source: node.entryFile,
      details: [
        ['所属大区', ir.zones.find((z) => z.id === node.zoneId)?.name || zoneFolder],
        ['运行态', node.status],
        ['未完任务', `${node.openTaskCount} 项（P0: ${node.p0TaskCount}）`],
        ['文档规模', `${node.wordCount} 词 · ${node.relatedFiles.length} 篇`],
      ],
      projectNodeId: node.id,
      rate: Math.max(48000, node.wordCount * 420 + (node.p0TaskCount > 0 ? 120000 : 0)),
      active: Math.max(2, node.openTaskCount + 2),
      next: node.nextAction || undefined,
    });
  }

  // 2) Combine configured backbone routes + scanned flow/wikilink routes across buildings
  const routes = [];
  const routePairSeen = new Set();
  const siteById = new Map(sites.map((s) => [s.id, s]));

  const pushRoute = (r) => {
    if (!siteById.has(r.from) || !siteById.has(r.to) || r.from === r.to) return;
    const pairKey = `${r.from}->${r.to}`;
    if (routePairSeen.has(pairKey)) return;
    routePairSeen.add(pairKey);
    routes.push(r);
  };

  for (const br of islandsConfig.backboneRoutes || []) {
    pushRoute({
      from: br.from,
      to: br.to,
      lane: br.lane || 'rail',
      topic: br.topic || 'platform',
      name: br.name || '骨干链路',
      status: br.status || 'ok',
      basis: br.basis || 'live',
      detail: br.detail || '',
      rate: br.rate ?? 200000,
    });
  }

  // Anchor each project to its island's primary landmark so every island has realistic local wiring
  const islandPrimaryLandmark = new Map();
  for (const s of sites) {
    if (s.category !== 'project' && !islandPrimaryLandmark.has(s.town)) {
      islandPrimaryLandmark.set(s.town, s.id);
    }
  }

  const edgeRank = { flow: 0, manual: 1, wikilink: 2, ai: 3, hierarchy: 4, live: 0 };
  const sortedEdges = [...ir.edges].sort((a, b) => (edgeRank[a.kind] ?? 9) - (edgeRank[b.kind] ?? 9));

  for (const edge of sortedEdges) {
    const fromSite = projectSiteIdByNodeId.get(edge.source);
    const toSite = projectSiteIdByNodeId.get(edge.target);
    if (!fromSite || !toSite) continue;
    const a = siteById.get(fromSite);
    const b = siteById.get(toSite);
    if (!a || !b) continue;
    const cross = a.town !== b.town;
    const lane =
      edge.kind === 'flow'
        ? cross
          ? a.topic === 'ai' || b.topic === 'observability'
            ? 'air'
            : a.topic === 'knowledge' || b.topic === 'devops'
              ? 'sea'
              : 'rail'
          : 'road'
        : cross
          ? 'rail'
          : 'road';
    pushRoute({
      from: fromSite,
      to: toSite,
      lane,
      topic: a.topic,
      name: edge.label || (edge.kind === 'flow' ? '数据流' : '项目关联'),
      status: a.status === 'warn' || b.status === 'warn' ? 'warn' : 'ok',
      basis: edge.kind === 'flow' ? 'live' : 'config',
      detail: `${a.name} → ${b.name}${edge.label ? ` · ${edge.label}` : ''}`,
      rate: edge.kind === 'flow' ? 145000 : undefined,
    });
  }

  // Connect key island landmarks to first local project via local road
  for (const [townKey, lmId] of islandPrimaryLandmark.entries()) {
    const firstProj = sites.find((s) => s.town === townKey && s.category === 'project');
    if (firstProj) {
      pushRoute({
        from: lmId,
        to: firstProj.id,
        lane: 'road',
        topic: firstProj.topic,
        name: '岛内服务接驳',
        status: 'ok',
        basis: 'config',
        detail: `${siteById.get(lmId)?.name} 支撑 ${firstProj.name}`,
      });
    }
  }

  const issues = sites.filter((s) => s.status === 'bad' || s.status === 'warn');

  const city = {
    schemaVersion: 1,
    generatedAt: ir.generatedAt,
    title: islandsConfig.atlasTitle || ir.vaultName,
    islands,
    sites,
    routes,
    issues,
  };

  // 3) Build generic 4-layer TopologyGraph (Region -> Island Gateway -> Building/Project -> Endpoints/Dependencies)
  const topoNodes = [];
  const topoLinks = [];
  const topoLinkSeen = new Set();

  const addTopoLink = (from, to, kind, label, detail, state = 'ok') => {
    const key = `${from}->${to}:${kind}:${label}`;
    if (topoLinkSeen.has(key)) return;
    topoLinkSeen.add(key);
    topoLinks.push({ from, to, kind, label, detail, state });
  };

  const regionNameMap = new Map();
  for (const isl of islands) {
    const rName = isl.region || '核心架构域';
    if (!regionNameMap.has(rName)) {
      regionNameMap.set(rName, `region:${regionNameMap.size + 1}`);
    }
  }
  const regions = [...regionNameMap.entries()].map(([name, id]) => ({
    id,
    name,
    info: `${islands.filter((i) => (i.region || '核心架构域') === name).length} 座浮岛集群`,
  }));

  for (const r of regions) {
    topoNodes.push({
      id: r.id,
      kind: 'site',
      name: r.name,
      info: r.info,
      state: 'ok',
    });
  }

  for (const isl of islands) {
    const regionId = regionNameMap.get(isl.region || '核心架构域') || regions[0]?.id || 'region:1';
    const gwId = `gw:${isl.key}`;
    topoNodes.push({
      id: gwId,
      kind: 'router',
      name: `${isl.name} · ${isl.subtitle || '岛屿网关'}`,
      info: isl.role,
      detail: `坐标 (${isl.x}, ${isl.z}) · 半径 ${isl.size} · 区域 ${isl.region}`,
      carrier: `配置驱动浮岛 · 主题色 ${isl.color}`,
      owner: regionId,
      state: 'ok',
    });
    addTopoLink(gwId, regionId, '接入', '所属域', `${isl.name} 归属 ${regions.find((r) => r.id === regionId)?.name}`);
  }

  for (const s of sites) {
    const gwId = `gw:${s.town}`;
    const isProj = s.category === 'project';
    const nodeKind = isProj ? 'device' : 'app';
    const topoState = s.status === 'warn' ? 'warn' : s.status === 'paused' ? 'paused' : 'running';
    topoNodes.push({
      id: s.id,
      kind: nodeKind,
      name: s.name,
      info: s.summary,
      detail: s.details.map(([k, v]) => `${k}：${v}`).join(' · '),
      owner: gwId,
      state: topoState,
      projectNodeId: s.projectNodeId,
    });
    addTopoLink(s.id, gwId, '接入', isProj ? '项目节点' : '基础设施', `${s.name} 部署于 ${islandByKey.get(s.town)?.name}`, topoState);

    // Expose project docs & web links as child assets in column 4
    if (s.projectNodeId) {
      const vaultNode = ir.nodes.find((n) => n.id === s.projectNodeId);
      if (vaultNode) {
        const docAssetId = `asset:doc:${vaultNode.id}`;
        topoNodes.push({
          id: docAssetId,
          kind: 'unit',
          name: `${vaultNode.shortTitle} · 入口文档`,
          info: vaultNode.entryFile,
          detail: vaultNode.quickUsage,
          owner: s.id,
          state: 'ok',
        });
        addTopoLink(docAssetId, s.id, '部署', 'Markdown 真源', vaultNode.entryFile, 'ok');

        for (const wl of vaultNode.webLinks.slice(0, 2)) {
          const epId = `asset:web:${vaultNode.id}:${wl.label}`;
          topoNodes.push({
            id: epId,
            kind: 'entry',
            name: wl.label,
            info: wl.url,
            ports: wl.port ? `:${wl.port}` : undefined,
            detail: `示例服务入口 (${wl.url})`,
            owner: s.id,
            state: 'configured',
          });
          addTopoLink(epId, s.id, '部署', 'Web 入口', wl.url, 'configured');
        }
      }
    } else {
      const svcUnitId = `asset:svc:${s.id}`;
      topoNodes.push({
        id: svcUnitId,
        kind: 'part',
        name: `${s.name} Runtime`,
        info: s.details[0]?.[1] || s.summary,
        detail: s.details.map(([k, v]) => `${k}: ${v}`).join(' | '),
        owner: s.id,
        state: 'running',
      });
      addTopoLink(svcUnitId, s.id, '部署', '核心实例', s.summary, 'running');
    }
  }

  for (const r of routes) {
    const linkKind = r.basis === 'live' ? '数据流' : '依赖';
    addTopoLink(
      r.from,
      r.to,
      linkKind,
      r.name,
      r.detail,
      r.status === 'warn' ? 'warn' : 'ok',
    );
  }

  const topology = {
    version: 1,
    generatedAt: ir.generatedAt,
    title: `${islandsConfig.atlasTitle || ir.vaultName} · 分层依赖拓扑`,
    nodes: topoNodes,
    links: topoLinks,
  };

  return { city, topology };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const islandsConfig = JSON.parse(await fs.readFile(args.islands, 'utf8'));
  const vaultName = islandsConfig.vaultName || path.basename(args.vault);
  const generatedAt = new Date().toISOString();

  const topEntries = await listDirEntries(args.vault);
  const zoneDirs = topEntries.filter((e) => e.isDirectory());

  const zones = [];
  const nodes = [];
  const rawLinkDrafts = [];
  const nodeMetaMap = new Map();
  const telemetry = {};

  for (let zi = 0; zi < zoneDirs.length; zi++) {
    const zoneDir = zoneDirs[zi];
    const zonePath = path.join(args.vault, zoneDir.name);
    const zoneEntries = await listDirEntries(zonePath);
    const subDirs = zoneEntries.filter((e) => e.isDirectory());
    const palette = ZONE_PALETTE[zi % ZONE_PALETTE.length];
    const zoneId = `zone:${zoneDir.name}`;
    const zoneDisplayName = stripOrder(zoneDir.name).replace(/-/g, ' ');

    const zoneNodes = [];

    for (const projDir of subDirs) {
      const projAbs = path.join(zonePath, projDir.name);
      const projEntries = await listDirEntries(projAbs);
      const mdFiles = projEntries.filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.md'));
      if (!mdFiles.length) continue;

      const entryFile =
        mdFiles.find((f) => /^00-|^readme\.md$|^index\.md$/i.test(f.name)) || mdFiles[0];
      const relFolder = `${zoneDir.name}/${projDir.name}`;
      const relEntry = `${relFolder}/${entryFile.name}`;

      const entryContent = await fs.readFile(path.join(projAbs, entryFile.name), 'utf8');
      const { raw: fm, body: entryBody } = parseFrontmatter(entryContent);

      const allTasks = [...parseTasks(entryContent, relEntry)];
      const allWikilinks = new Set(extractLinks(entryContent).wikilinks);
      const webLinkMap = new Map(extractLinks(entryContent).webLinks.map((w) => [w.url, w]));
      let wordCount = countWords(entryBody);
      let fileSizeBytes = Buffer.byteLength(entryContent, 'utf8');
      const hashParts = [sha256Hex(entryBody)];

      for (const sibling of mdFiles) {
        if (sibling.name === entryFile.name) continue;
        const relSib = `${relFolder}/${sibling.name}`;
        const sibText = await fs.readFile(path.join(projAbs, sibling.name), 'utf8');
        const { body: sibBody } = parseFrontmatter(sibText);
        allTasks.push(...parseTasks(sibText, relSib));
        const sibLinks = extractLinks(sibText);
        for (const wl of sibLinks.wikilinks) allWikilinks.add(wl);
        for (const web of sibLinks.webLinks) {
          if (!webLinkMap.has(web.url)) webLinkMap.set(web.url, web);
        }
        wordCount += countWords(sibBody);
        fileSizeBytes += Buffer.byteLength(sibText, 'utf8');
        hashParts.push(sha256Hex(sibBody));
      }

      const priRank = { P0: 0, P1: 1, P2: 2, none: 3 };
      allTasks.sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (Boolean(a.inferred) !== Boolean(b.inferred)) return a.inferred ? 1 : -1;
        return priRank[a.priority] - priRank[b.priority];
      });

      const openTasks = allTasks.filter((t) => !t.done && !t.inferred);
      const openTaskCount = openTasks.length;
      const p0TaskCount = openTasks.filter((t) => t.priority === 'P0').length;

      const fallbackTitle = stripOrder(projDir.name).replace(/-/g, ' ');
      const title = sanitizeText(fm.title || extractH1(entryBody) || fallbackTitle).slice(0, 64);
      const shortTitle = sanitizeText(fm.title || fallbackTitle).slice(0, 20);
      const fmPriority = parsePriority(fm.priority);
      const priority =
        fmPriority !== 'none'
          ? fmPriority
          : p0TaskCount > 0
            ? 'P0'
            : openTaskCount > 0
              ? 'P1'
              : 'none';

      const status = parseStatus(fm.status, priority, p0TaskCount);
      const nextAction = sanitizeText(fm.next_action || openTasks[0]?.text || '').slice(0, 140);
      const briefIntro = sanitizeText(fm.map_intro || extractFirstParagraph(entryBody) || title).slice(0, 60);
      const quickUsage = sanitizeText(fm.map_usage || `查看 ${relEntry} 了解运行与配置说明`).slice(0, 80);
      const tags = toArray(fm.tags);
      const intents = matchIntents(title, zoneDisplayName, tags, briefIntro);
      const { riskScore, riskReason } = calcRiskScore({
        status,
        priority,
        openTaskCount,
        p0TaskCount,
        rawStatus: fm.status,
      });

      const nodeId = relFolder;
      const skillLit = typeof fm.map_skill_lit === 'boolean' ? fm.map_skill_lit : false;
      const node = {
        id: nodeId,
        zoneId,
        title,
        shortTitle,
        folderPath: relFolder,
        entryFile: relEntry,
        relatedFiles: mdFiles.map((f) => ({
          label: f.name.replace(/\.md$/i, ''),
          path: `${relFolder}/${f.name}`,
          role: classifyRole(f.name),
        })),
        nodeKind: 'project',
        status,
        priority,
        skillKey: fm.id ? `id:${fm.id}` : `path:${nodeId}`,
        skillLit,
        skillName: fm.map_skill_name ? sanitizeText(fm.map_skill_name) : shortTitle,
        skillGroup: fm.map_skill_group ? sanitizeText(fm.map_skill_group) : undefined,
        briefIntro,
        quickUsage,
        nextAction,
        tasks: allTasks.slice(0, 20),
        openTaskCount,
        p0TaskCount,
        wordCount,
        fileSizeBytes,
        updatedAt: String(fm.updated || generatedAt.slice(0, 10)),
        isNew: false,
        intents,
        webLinks: [...webLinkMap.values()].slice(0, 8),
        obsidianLinks: [],
        contentHash: sha256Hex(hashParts.join('|')),
        aiEnriched: false,
        riskScore,
        tags,
        nodeArchetype: inferArchetype(zoneDir.name, title),
      };

      nodes.push(node);
      zoneNodes.push(node);
      nodeMetaMap.set(nodeId, {
        island: fm.map_island ? String(fm.map_island).trim() : undefined,
        shape: fm.map_shape ? String(fm.map_shape).trim() : undefined,
      });

      telemetry[nodeId] = {
        onlineStatus: status === 'dry_run' ? 'unknown' : p0TaskCount > 0 ? 'degraded' : 'up',
        latencyMs: status === 'dry_run' ? undefined : 18 + (nodes.length * 7) % 45,
        pulseIntensity: p0TaskCount > 0 ? 0.85 : 0.45,
        activeTrafficCount: openTaskCount + 2,
        ...(riskReason ? { riskReason } : {}),
      };

      rawLinkDrafts.push({
        source: nodeId,
        wikilinks: [...allWikilinks],
        mapLinks: toArray(fm.map_links),
        mapFlows: toArray(fm.map_flows),
      });
    }

    if (!zoneNodes.length) continue;
    const p0Count = zoneNodes.filter((n) => n.p0TaskCount > 0 || n.priority === 'P0').length;
    const avgRiskScore = Math.round(
      zoneNodes.reduce((sum, n) => sum + n.riskScore, 0) / zoneNodes.length,
    );
    zones.push({
      id: zoneId,
      name: zoneDisplayName,
      shortName: zoneDisplayName,
      order: extractOrder(zoneDir.name),
      folderPath: zoneDir.name,
      color: palette.color,
      accentColor: palette.accentColor,
      description: `${zoneNodes.length} 个示例项目`,
      nodeCount: zoneNodes.length,
      p0Count,
      avgRiskScore,
      morphology: 'A',
    });
  }

  // Resolve edges across projects (wikilinks, map_links, map_flows)
  const lookup = new Map();
  for (const n of nodes) {
    lookup.set(n.id.toLowerCase(), n.id);
    lookup.set(n.folderPath.toLowerCase(), n.id);
    lookup.set(n.title.toLowerCase(), n.id);
    lookup.set(n.shortTitle.toLowerCase(), n.id);
    const leafFolder = n.folderPath.split('/').pop().toLowerCase();
    lookup.set(leafFolder, n.id);
    lookup.set(stripOrder(leafFolder).toLowerCase(), n.id);
  }

  const edges = [];
  const edgeMap = new Map();
  const upsertEdge = (source, target, kind, label) => {
    if (!source || !target || source === target) return;
    if (kind === 'wikilink') {
      const reverseKey = `wikilink:${target}->${source}`;
      if (edgeMap.has(reverseKey)) {
        const rev = edgeMap.get(reverseKey);
        rev.bidirectional = true;
        rev.weight += 1;
        return;
      }
    }
    const key = `${kind}:${source}->${target}`;
    if (edgeMap.has(key)) {
      const existing = edgeMap.get(key);
      existing.weight += 1;
      if (label && !existing.label) existing.label = label;
      return;
    }
    const edge = {
      id: `e:${edges.length + 1}`,
      source,
      target,
      kind,
      ...(label ? { label } : {}),
      weight: kind === 'flow' ? 3 : kind === 'manual' ? 2 : 1,
    };
    edgeMap.set(key, edge);
    edges.push(edge);
  };

  for (const draft of rawLinkDrafts) {
    for (const wl of draft.wikilinks) {
      const target = resolveTarget(wl, lookup);
      if (target) upsertEdge(draft.source, target, 'wikilink');
    }
    for (const ml of draft.mapLinks) {
      const target = resolveTarget(ml, lookup);
      if (target) upsertEdge(draft.source, target, 'manual', '架构关联');
    }
    for (const mf of draft.mapFlows) {
      const m = mf.match(/^\s*(->|<-|<->)\s*([^|]+?)(?:\s*\|\s*(.+))?$/);
      if (!m) continue;
      const dir = m[1];
      const target = resolveTarget(m[2], lookup);
      const label = m[3] ? sanitizeText(m[3]) : '数据流';
      if (!target) continue;
      if (dir === '->') upsertEdge(draft.source, target, 'flow', label);
      else if (dir === '<-') upsertEdge(target, draft.source, 'flow', label);
      else {
        upsertEdge(draft.source, target, 'flow', label);
        const cur = edgeMap.get(`flow:${draft.source}->${target}`);
        if (cur) cur.bidirectional = true;
      }
    }
  }

  const ir = {
    vaultName,
    generatedAt,
    schemaVersion: '2.0',
    morphologySummary: { A: zones.length, B: 0, C: 0 },
    zones,
    nodes,
    edges,
    intents: DEFAULT_INTENTS,
    telemetry,
  };

  const { city, topology } = buildCityAndTopology(ir, islandsConfig, nodeMetaMap);

  const bundle = {
    schemaVersion: 1,
    generatedAt,
    vaultName,
    atlasTitle: islandsConfig.atlasTitle || vaultName,
    ir,
    city,
    topology,
  };

  await fs.mkdir(path.dirname(args.out), { recursive: true });
  const jsonText = JSON.stringify(bundle, null, 2) + '\n';
  await fs.writeFile(args.out, jsonText, 'utf8');

  console.log(
    `[scan-vault] OK -> ${path.relative(repoRoot, args.out)} | ` +
      `${city.islands.length} islands / ${city.sites.length} buildings / ${city.routes.length} routes | ` +
      `${ir.zones.length} zones / ${ir.nodes.length} nodes / ${ir.edges.length} edges | ` +
      `${topology.nodes.length} topo nodes / ${topology.links.length} topo links`
  );
}

main().catch((err) => {
  console.error('[scan-vault] FAILED:', err);
  process.exit(1);
});
