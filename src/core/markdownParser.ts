import type { AtlasTaskItem, AtlasWebLink, NodeStatus, TaskPriority } from '../types/atlas';

export interface ParsedFrontmatter {
  raw: Record<string, unknown>;
  id?: string;
  title?: string;
  status?: string;
  priority?: TaskPriority;
  updated?: string;
  nextAction?: string;
  tags: string[];
  mapZone?: string;
  mapIntents: string[];
  mapState?: NodeStatus;
  mapLinks: string[];
  mapFlows: string[];
  briefIntro?: string;
  quickUsage?: string;
}

export interface ParsedMarkdownDoc {
  frontmatter: ParsedFrontmatter;
  body: string;
  h1Title?: string;
  contentHash: string;
  wordCount: number;
  tasks: AtlasTaskItem[];
  wikilinks: string[];
  webLinks: AtlasWebLink[];
  briefIntro: string;
  quickUsage: string;
}

/** Redact tokens, keys, or secret query parameters before display or persistence. */
export function sanitizeSensitiveText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\b(sk-[A-Za-z0-9_-]{16,})\b/g, 'sk-***REDACTED***')
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{16,})\b/g, 'gh*_***REDACTED***')
    .replace(/\b(github_pat_[A-Za-z0-9_]{20,})\b/g, 'github_pat_***REDACTED***')
    .replace(/\b(Bearer\s+)[A-Za-z0-9._-]{16,}\b/gi, '$1***REDACTED***')
    .replace(/([?&](?:token|key|api_key|apikey|password|passwd|secret|auth)=)[^&\s)'"`]+/gi, '$1***');
}

/** Deterministic FNV-1a hex digest for browser-compatible incremental diffing. */
export function stableDigestHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

function stripQuotes(val: string): string {
  const t = val.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function parseScalar(raw: string): unknown {
  const t = raw.trim();
  if (!t) return '';
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null' || t === '~') return null;
  if (t.startsWith('[') && t.endsWith(']')) {
    const inner = t.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(',').map((s) => stripQuotes(s)).filter(Boolean);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return stripQuotes(t);
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return stripQuotes(t);
}

function toStr(v: unknown): string | undefined {
  if (typeof v === 'string') {
    const t = v.trim();
    return t || undefined;
  }
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return undefined;
}

function toStrArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => toStr(x)).filter((x): x is string => Boolean(x));
  if (typeof v === 'string' && v.trim()) {
    return v.split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export function normalizePriority(raw?: string | null): TaskPriority {
  if (!raw) return 'none';
  const u = raw.toUpperCase();
  if (u.includes('P0')) return 'P0';
  if (u.includes('P1')) return 'P1';
  if (u.includes('P2')) return 'P2';
  return 'none';
}

export function normalizeMapState(raw?: string | null): NodeStatus | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase().trim();
  if (lower === 'p0') return 'p0';
  if (lower === 'active' || lower === 'running' || lower === '活跃') return 'active';
  if (lower === 'evergreen' || lower === '常青') return 'evergreen';
  if (lower === 'dry_run' || lower === 'dry-run' || lower.includes('演练')) return 'dry_run';
  if (lower === 'paused' || lower.includes('暂停') || lower.includes('归档')) return 'paused';
  return undefined;
}

export function cleanInlineMarkdown(raw: string): string {
  return sanitizeSensitiveText(raw)
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+#(?:P0|P1|P2)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseFrontmatter(markdown: string): { frontmatter: ParsedFrontmatter; body: string } {
  const normalized = markdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  const raw: Record<string, unknown> = {};
  let body = normalized;

  if (match) {
    body = normalized.slice(match[0].length);
    let activeKey: string | null = null;
    for (const line of match[1].split('\n')) {
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const listMatch = line.match(/^\s+-\s+(.+)$/);
      if (listMatch && activeKey) {
        const list = Array.isArray(raw[activeKey]) ? (raw[activeKey] as unknown[]) : [];
        list.push(parseScalar(listMatch[1]));
        raw[activeKey] = list;
        continue;
      }
      const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) {
        const key = kv[1].trim();
        const val = kv[2].trim();
        if (val === '') {
          raw[key] = [];
          activeKey = key;
        } else {
          raw[key] = parseScalar(val);
          activeKey = null;
        }
      }
    }
  }

  return {
    body,
    frontmatter: {
      raw,
      id: toStr(raw.id),
      title: toStr(raw.title),
      status: toStr(raw.status),
      priority: normalizePriority(toStr(raw.priority)),
      updated: toStr(raw.updated),
      nextAction: sanitizeSensitiveText(toStr(raw.next_action) ?? toStr(raw.nextAction) ?? ''),
      tags: toStrArray(raw.tags),
      mapZone: toStr(raw.map_zone),
      mapIntents: toStrArray(raw.map_intents),
      mapState: normalizeMapState(toStr(raw.map_state) ?? toStr(raw.status)),
      mapLinks: toStrArray(raw.map_links),
      mapFlows: toStrArray(raw.map_flows),
      briefIntro: toStr(raw.map_intro) ?? toStr(raw.summary),
      quickUsage: toStr(raw.map_usage),
    },
  };
}

export function parseTasksFromMarkdown(markdown: string, filePath: string): AtlasTaskItem[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const tasks: AtlasTaskItem[] = [];
  const seen = new Set<string>();
  let inCode = false;
  let calloutPriority: TaskPriority = 'none';
  let calloutActive = false;

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const line = lines[i];
    if (/^\s*```/.test(line)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;

    const callout = line.match(/^\s*>\s*\[!([a-zA-Z0-9_-]+)\][+-]?\s*(.*)$/);
    if (callout) {
      calloutActive = ['danger', 'warning', 'todo'].includes(callout[1].toLowerCase());
      const pri = normalizePriority(callout[2]);
      calloutPriority = pri !== 'none' ? pri : callout[1].toLowerCase() === 'danger' ? 'P0' : 'P1';
      continue;
    }
    if (calloutActive && !/^\s*>/.test(line)) {
      calloutActive = false;
      calloutPriority = 'none';
    }

    const cb = line.match(/^\s*(?:>\s*)?[-*]\s+\[([ xX/])\]\s+(.+)$/);
    if (cb) {
      const done = cb[1] === 'x' || cb[1] === 'X';
      const inlinePri = normalizePriority(cb[2]);
      const priority = inlinePri !== 'none' ? inlinePri : calloutActive ? calloutPriority : 'none';
      const text = cleanInlineMarkdown(cb[2]);
      const key = `${done ? 1 : 0}:${text}`;
      if (text.length >= 2 && !seen.has(key)) {
        seen.add(key);
        tasks.push({ text, priority, done, filePath, line: lineNo });
      }
      continue;
    }

    if (calloutActive) {
      const bullet = line.match(/^\s*>\s*(?:[-*]|\d+[.)])\s+(.+)$/);
      if (bullet) {
        const text = cleanInlineMarkdown(bullet[1]);
        const inlinePri = normalizePriority(bullet[1]);
        const priority = inlinePri !== 'none' ? inlinePri : calloutPriority;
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

export function extractLinksFromMarkdown(markdown: string): {
  wikilinks: string[];
  webLinks: AtlasWebLink[];
} {
  const wikilinks = new Set<string>();
  const webMap = new Map<string, AtlasWebLink>();

  const mdLinkRe = /\[([^\]]{1,80})\]\((https?:\/\/[^\s)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = mdLinkRe.exec(markdown)) !== null) {
    const label = cleanInlineMarkdown(m[1]).slice(0, 40);
    const url = sanitizeSensitiveText(m[2].replace(/[.,;:'"]+$/, ''));
    try {
      const parsed = new URL(url);
      webMap.set(parsed.toString(), {
        label: label || parsed.hostname,
        url: parsed.toString(),
        ...(parsed.port ? { port: Number(parsed.port) } : {}),
      });
    } catch {
      /* ignore invalid URL */
    }
  }

  const wikiRe = /(!)?\[\[([^\]]+)\]\]/g;
  while ((m = wikiRe.exec(markdown)) !== null) {
    if (m[1]) continue;
    const target = m[2].split('|')[0].split('#')[0].trim();
    if (target) wikilinks.add(target);
  }

  return { wikilinks: [...wikilinks], webLinks: [...webMap.values()] };
}

export function parseMarkdownDocument(
  markdown: string,
  filePath: string,
  fallbackTitle: string,
): ParsedMarkdownDoc {
  const { frontmatter, body } = parseFrontmatter(markdown);
  const h1Match = body.match(/^#\s+(.+)$/m);
  const h1Title = h1Match ? cleanInlineMarkdown(h1Match[1]) : undefined;
  const tasks = parseTasksFromMarkdown(markdown, filePath);
  const { wikilinks, webLinks } = extractLinksFromMarkdown(markdown);

  const firstPara = body
    .replace(/```[\s\S]*?```/g, '')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#') && !l.startsWith('>') && !l.startsWith('-') && !l.startsWith('|'));

  const cjk = (body.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (body.match(/[A-Za-z0-9_-]+/g) || []).length;

  return {
    frontmatter,
    body,
    h1Title,
    contentHash: stableDigestHex(body),
    wordCount: cjk + latin,
    tasks,
    wikilinks,
    webLinks,
    briefIntro: sanitizeSensitiveText(frontmatter.briefIntro || cleanInlineMarkdown(firstPara || fallbackTitle)).slice(
      0,
      64,
    ),
    quickUsage: sanitizeSensitiveText(frontmatter.quickUsage || `查看 ${filePath} 获取详情`).slice(0, 80),
  };
}
