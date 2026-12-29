import React from 'react';
import {
  Activity,
  BookOpen,
  Box,
  BrainCircuit,
  CodeXml,
  Combine,
  Compass,
  Cpu,
  Crown,
  Database,
  FileText,
  Gauge,
  GitBranch,
  Globe,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Network,
  Orbit,
  Palette,
  Radar,
  Rocket,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  SquareTerminal,
  Target,
  Waypoints,
  Workflow,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { SkillLeaf } from '../../core/skillIndex';
import type {
  ContinentBanner,
  FrontierNodeSpec,
  GroupTrayBox,
  Placement,
  SkillLod,
  TerritoryBox,
  TreeLayout,
} from './skillLayout';

export interface NodeCardData {
  short: string;
  gain: string;
  unlockTags: string[];
  comboSteps?: { id: string; label: string; lit: boolean }[];
  missingCount?: number;
  partnerCount?: number;
  nextStep?: string;
  openTaskCount?: number;
  isGoal?: boolean;
  queuePos?: number;
  totalLit?: number;
  totalCount?: number;
  plannedCount?: number;
  veiled?: boolean;
  discoverable?: boolean;
  mysteryHint?: string;
  lifeRealm?: string;
  prereqLitCount?: number;
  prereqTotalCount?: number;
  isFanLayout?: boolean;
  isTerritoryLayout?: boolean;
  accent?: string;
}

const DOMAIN_ICONS: [RegExp, LucideIcon][] = [
  [/AI|智能/i, BrainCircuit],
  [/前端|图形|Design|Frontend/i, Palette],
  [/后端|服务|Backend/i, Server],
  [/知识|运营|Knowledge/i, BookOpen],
  [/效能|工具|Dev|Productivity/i, Wrench],
];

const LEAF_ICONS: [RegExp, LucideIcon][] = [
  [/Prompt|提示/i, Sparkles],
  [/RAG|检索|Search/i, Search],
  [/Agent|编排|Workflow/i, Workflow],
  [/Eval|评测|Bench/i, Radar],
  [/Design|设计/i, Palette],
  [/Three|3D|画布|Canvas/i, Box],
  [/Perf|性能|Profil/i, Gauge],
  [/Gateway|网关/i, Network],
  [/Queue|队列|Event/i, Activity],
  [/Observ|观测|Metric/i, Orbit],
  [/Cache|缓存/i, Database],
  [/Template|模板|Obsidian/i, FileText],
  [/Digest|摘要/i, LayoutDashboard],
  [/Docs|文档|Static/i, Globe],
  [/CLI|工具/i, SquareTerminal],
  [/CI|自动|门禁/i, ShieldCheck],
  [/Sandbox|沙箱/i, Layers],
];

function iconForDomain(title: string): LucideIcon {
  return DOMAIN_ICONS.find(([re]) => re.test(title))?.[1] ?? Waypoints;
}

function iconForLeaf(leaf: SkillLeaf): LucideIcon {
  const hay = `${leaf.label} ${leaf.name}`;
  return LEAF_ICONS.find(([re]) => re.test(hay))?.[1] ?? Lightbulb;
}

function iconForFuture(f: FrontierNodeSpec): LucideIcon {
  if (f.tier === 'apex') return Crown;
  if (f.tier === 'fusion') return Combine;
  const hay = `${f.label} ${f.title}`;
  if (/AI|智能/i.test(hay)) return Cpu;
  if (/前端|图形/i.test(hay)) return CodeXml;
  if (/后端|观测/i.test(hay)) return Zap;
  if (/知识|文档/i.test(hay)) return BookOpen;
  if (/效能|门禁/i.test(hay)) return Rocket;
  return f.source === 'custom' ? Target : Compass;
}

function charUnits(c: string): number {
  if (/[ilI1.,:;'|!()[\]/· ]/.test(c)) return 0.45;
  if (/[a-z0-9\-_+#•]/.test(c)) return 0.65;
  if (/[A-ZWM@%×]/.test(c)) return 0.84;
  if (/[，。；：、（）「」【】…—]/.test(c)) return 1.02;
  return 1.06;
}

function measureUnits(text: string): number {
  let total = 0;
  for (const c of text) total += charUnits(c);
  return total;
}

function fitSingleLine(text: string, maxWidthPx: number, fontSize: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  const maxUnits = Math.max(1.5, maxWidthPx / Math.max(4, fontSize));
  if (measureUnits(clean) <= maxUnits) return clean;
  const ellipsisU = measureUnits('…');
  const chars = Array.from(clean);
  let acc = 0;
  let end = 0;
  while (end < chars.length && acc + charUnits(chars[end]) + ellipsisU <= maxUnits) {
    acc += charUnits(chars[end]);
    end++;
  }
  return chars.slice(0, Math.max(1, end)).join('') + '…';
}

function wrapByWidth(text: string, maxWidthPx: number, fontSize: number, maxLines: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || maxLines <= 0) return [];
  const maxUnits = Math.max(2, maxWidthPx / Math.max(4, fontSize));
  const atoms = clean.match(/[a-zA-Z0-9_]+(?:[-.][A-Za-z0-9]+)*|./gu) || [];
  const tokens = atoms.flatMap((w) => (measureUnits(w) > maxUnits ? Array.from(w) : [w]));
  const out: string[] = [];
  let current = '';
  let currentU = 0;

  for (const tok of tokens) {
    const u = measureUnits(tok);
    if (!current && tok === ' ') continue;
    if (current && currentU + u > maxUnits) {
      out.push(current.trimEnd());
      if (out.length === maxLines) {
        const ellipsisU = measureUnits('…');
        const chars = Array.from(out[maxLines - 1]);
        while (chars.length > 1 && measureUnits(chars.join('')) + ellipsisU > maxUnits) chars.pop();
        out[maxLines - 1] = chars.join('').trimEnd() + '…';
        return out;
      }
      current = tok === ' ' ? '' : tok;
      currentU = tok === ' ' ? 0 : u;
    } else {
      current += tok;
      currentU += u;
    }
  }
  if (current.trim()) out.push(current.trim());
  return out.slice(0, maxLines);
}

function Rune({
  value,
  y,
  width,
  size,
  x = 0,
  ink = '#f1eee6',
  display = false,
  full = false,
}: {
  value: string;
  y: number;
  width: number;
  size: number;
  x?: number;
  ink?: string;
  display?: boolean;
  full?: boolean;
}) {
  const label = full ? value : fitSingleLine(value, width, size);
  if (!label) return null;
  return (
    <text
      className={display ? 'sk-rune is-display' : 'sk-rune'}
      x={x}
      y={y}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={size}
      style={{ fill: ink }}
      lengthAdjust="spacingAndGlyphs"
      textLength={Math.min(width, measureUnits(label) * size)}
    >
      {label}
    </text>
  );
}

const star = 'M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10Z';
const brassInk = '#ffdc92';
const jadeInk = '#89eadf';

function bevel(w: number, h: number, cut: number): string {
  return `M${cut} 0H${w - cut}l${cut} ${cut}V${h - cut}l-${cut} ${cut}H${cut}L0 ${h - cut}V${cut}Z`;
}

function ticks(rx: number, ry: number, n: number, size: number): string {
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n;
    const x = Math.cos(a);
    const y = Math.sin(a);
    const d = size * (i % 6 ? 0.38 : 1);
    return `M${x * rx} ${y * ry}l${-x * d} ${-y * d}`;
  }).join('');
}

function mountains(layer: number): string {
  const pts = Array.from({ length: 601 }, (_, i) => {
    const x = i * 2.5;
    const y =
      380 +
      layer * 78 +
      Math.sin(i * 0.03 + layer * 2.4) * 82 +
      Math.cos(i * 0.14 + layer) * 14 +
      Math.sin(i * 0.6 + layer) * 6;
    return `${x},${y.toFixed(1)}`;
  });
  return `M0 800L${pts.join(' ')}L1500 800Z`;
}

const ridges = [0, 1, 2, 3, 4].map(mountains);

/** Eastern ink-wash mountains, moon, clouds, and subtle celestial meridian backdrop. */
export const Scenery = React.memo(function Scenery({ uid }: { uid: string }) {
  return (
    <svg className="sk-sky" viewBox="0 0 1500 800" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}ink`} cx=".48" cy=".34" r=".76">
          <stop stopColor="#353932" />
          <stop offset=".54" stopColor="#1b2628" />
          <stop offset="1" stopColor="#081014" />
        </radialGradient>
        <radialGradient id={`${uid}vignette`} cx=".5" cy=".48" r=".72">
          <stop offset=".56" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#04080a" stopOpacity=".56" />
        </radialGradient>
        <linearGradient id={`${uid}fog`} x2="0" y2="1">
          <stop stopColor="#d2c29d" stopOpacity=".3" />
          <stop offset="1" stopColor="#171b19" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1500" height="800" fill={`url(#${uid}ink)`} />
      <g fill="none" stroke="#c8ae78" strokeWidth=".75" opacity=".08">
        <circle cx="750" cy="410" r="320" strokeDasharray="3 8" />
        <circle cx="750" cy="410" r="520" />
        <ellipse cx="750" cy="410" rx="690" ry="260" strokeDasharray="6 12" />
      </g>
      <g transform="translate(1232 126)">
        <circle r="96" fill={`url(#${uid}fog)`} opacity=".88" />
        <circle r="44" fill="#efe2bf" opacity=".09" />
        <path d="M-118 -14H-58L-44 -19H-16M-96 -8H-24M-6 24H12L24 18H134" stroke="#dcc99c" fill="none" opacity=".26" />
      </g>
      {ridges.map((d, i) => (
        <g key={i}>
          <path d={d} fill="#071216" opacity={0.44 + i * 0.06} />
          <path d={d} fill="none" stroke="#cfb47a" opacity={0.14 - i * 0.01} strokeWidth=".8" />
          <path d={d} fill={`url(#${uid}fog)`} opacity={0.72 - 0.1 * i} />
        </g>
      ))}
      <rect width="1500" height="800" fill={`url(#${uid}vignette)`} />
      {Array.from({ length: 64 }, (_, i) => (
        <circle
          key={i}
          cx={750 + Math.sin(i * 3.34) * 730}
          cy={405 + Math.cos(i * 11.02) * 375}
          r={i % 5 === 0 ? 1.35 : 0.85}
          opacity={i % 5 === 0 ? 0.55 : 0.35}
          fill={i % 7 === 0 ? '#89e4d4' : '#e0b36a'}
        />
      ))}
    </svg>
  );
});

export const Metal = React.memo(function Metal({ uid }: { uid: string }) {
  const grad = (name: string, palette: string[], radial = false) => {
    const stops = palette.map((c, i) => <stop key={i} offset={i / (palette.length - 1)} stopColor={c} />);
    return radial ? (
      <radialGradient id={uid + name} cx=".42" cy=".32" r=".74">
        {stops}
      </radialGradient>
    ) : (
      <linearGradient id={uid + name} x1=".22" y1="0" x2=".62" y2="1">
        {stops}
      </linearGradient>
    );
  };
  return (
    <defs>
      {grad('gold', ['#fff2bf', '#c28c45', '#fae09e', '#6f4820', '#e4ba7a', '#fff4c4'])}
      {grad('apexGold', ['#fff9d9', '#dcaa57', '#ffefb2', '#a85e2b', '#ffe6a5'])}
      {grad('fusionViolet', ['#f5e6ff', '#9975d0', '#d1b5fa', '#79c1c6', '#ecdbfc'])}
      {grad('fusionNight', ['#412e52', '#231f38', '#100f1d'], true)}
      {grad('apexNight', ['#643921', '#331c1a', '#150f15'], true)}
      {grad('fogVeil', ['#20334b', '#121d30', '#070c17'], true)}
      {grad('starCore', ['#504028', '#232327', '#101a21', '#080f16'], true)}
      {grad('iron', ['#ddeef6', '#728c9c', '#a3bac6', '#3d4d58', '#a8bac3'])}
      {grad('jade', ['#d7fff5', '#68d5c8', '#98ffea', '#2f7f77', '#b1fff1'])}
      {grad('litCardBg', ['#382814', '#23190d', '#140f09'])}
      {grad('stoneCardBg', ['#232f37', '#162026', '#0d1419'])}
      {grad('futureCardBg', ['#17363a', '#0f252a', '#08161b'])}
      <linearGradient id={`${uid}litRibbon`} x1="0" y1="0" x2="1" y2="0">
        <stop stopColor="#b87826" />
        <stop offset=".5" stopColor="#ffdc80" />
        <stop offset="1" stopColor="#e5a744" />
      </linearGradient>
      <radialGradient id={`${uid}goldGlow`}>
        <stop stopColor="#ffd778" stopOpacity=".85" />
        <stop offset=".5" stopColor="#e89b32" stopOpacity=".36" />
        <stop offset="1" stopColor="#c46d14" stopOpacity="0" />
      </radialGradient>
      <marker id={`${uid}arrowGold`} viewBox="0 0 12 12" refX="9.5" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M1 1.5 L10.5 6 L1 10.5 L3.6 6 Z" fill="#ffe08a" stroke="#5c380e" strokeWidth="0.6" />
      </marker>
      <marker id={`${uid}arrowJade`} viewBox="0 0 12 12" refX="9.5" refY="6" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
        <path d="M1 1.5 L10.5 6 L1 10.5 L3.6 6 Z" fill="#8cf5e5" stroke="#123d3b" strokeWidth="0.6" />
      </marker>
    </defs>
  );
});

export const AstrolabeBackdrop = React.memo(function AstrolabeBackdrop({
  uid,
  layout,
}: {
  uid: string;
  layout: TreeLayout;
}) {
  const { center, rings, sectors } = layout;
  const rim = rings?.at(-1);
  if (!center || !rings || !rim) return null;
  const rx = rim.rx + 120;
  const ry = rim.ry + 116;
  const color = ['#e8bc72', '#d1ac79', '#94b6c2', '#62c7b7', '#bc9cd9'];
  return (
    <g className="sk-astrolabe" pointerEvents="none" aria-hidden="true" fill="none" transform={`translate(${center.x} ${center.y})`}>
      <defs>
        <radialGradient id={`${uid}firmament`}>
          <stop stopColor="#203235" stopOpacity=".9" />
          <stop offset=".5" stopColor="#071319" stopOpacity=".84" />
          <stop offset="1" stopColor="#080f1c" stopOpacity=".46" />
        </radialGradient>
      </defs>
      <ellipse rx={rx} ry={ry} fill={`url(#${uid}firmament)`} stroke="#b48a58" strokeWidth="3" />
      <path d={ticks(rx - 14, ry - 14, 180, 38)} stroke="#efd39d" strokeWidth="2" opacity=".56" />
      {sectors?.map((s) => {
        const pt = (a: number, x: number, y: number) => `${x * Math.cos(a)} ${y * Math.sin(a)}`;
        return (
          <path
            key={s.domainId}
            d={`M${pt(s.startAngle, s.innerRx, s.innerRy)}L${pt(s.startAngle, s.outerRx, s.outerRy)}`}
            stroke="#e2c28a"
            strokeWidth="2"
            opacity=".3"
          />
        );
      })}
      {rings.map((r, i) => (
        <ellipse key={r.kind} rx={r.rx} ry={r.ry} stroke={color[i % color.length]} strokeWidth="2.5" opacity=".35" />
      ))}
    </g>
  );
});

function RealmBanner({ uid, banner, bottom }: { uid: string; banner: ContinentBanner; bottom: number }) {
  const { x, y, w, h, title, subtitle, realm, accent } = banner;
  const apex = realm === 'apex';
  const half = w / 2;
  const wing = half - 336;
  return (
    <g className="sk-realm-banner" transform={`translate(${x} ${y})`} color={accent}>
      <rect width={w} height={apex ? h : bottom - y} fill={accent} opacity={apex ? 0.035 : 0.055} rx="24" />
      <path d={bevel(w, apex ? 120 : h, 30)} fill="#0b141f" stroke={accent} strokeWidth="3" />
      <path d={bevel(w, apex ? 120 : h, 30)} fill={accent} opacity=".16" />
      <path d={bevel(w, apex ? 120 : h, 30)} fill={`url(#${uid}satins)`} />
      {apex ? (
        <>
          <Rune value={title} x={wing / 2 + 28} y={60} size={Math.min(50, wing / 10)} width={Math.max(200, wing - 16)} ink="#ffe9bc" display full />
          <Rune value={subtitle} x={w - wing / 2 - 28} y={60} size={44} width={Math.max(160, wing - 16)} ink={accent} display full />
        </>
      ) : (
        <Rune value={`${title}   /   ${subtitle}`} x={half} y={60} size={62} width={Math.min(1500, w - 120)} ink={accent} display full />
      )}
    </g>
  );
}

function TerritoryPanel({ uid, box, index }: { uid: string; box: TerritoryBox; index: number }) {
  const { x, y, w, h, accent, title, tagline, count, lit } = box;
  const edge = bevel(w, h, 28);
  const Icon = iconForDomain(title);
  const labelW = w - 380;
  const labelX = 160 + labelW / 2;
  const sourceX = w - 120;
  const progress = count ? Math.min(1, Math.max(0, lit / count)) : 0;
  const halo = `${uid}territoryLight${index}`;
  return (
    <g className="sk-territory-panel" color={accent} transform={`translate(${x} ${y})`}>
      <defs>
        <radialGradient id={halo} cx=".16" cy="0" r=".86">
          <stop stopColor={accent} stopOpacity=".3" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={edge} fill="#08121c" stroke={accent} strokeWidth="5" strokeOpacity=".82" />
      <path d={edge} fill={accent} opacity=".12" />
      <path d={edge} fill={`url(#${halo})`} />
      <path d={`M0 28L28 0H${w - 28}l28 28V132H0Z`} fill={accent} opacity=".2" />
      <path d={`M44 4H${w - 44}M20 132H${w - 20}`} stroke={accent} strokeWidth="4.5" />
      <g transform="translate(88 68)">
        <path d="M-60 0L-30-34 0-58 30-34 60 0 30 34 0 58-30 34Z" fill="#0c1820" stroke={`url(#${uid}apexGold)`} strokeWidth="4" />
        <circle r="46" fill={accent} fillOpacity=".14" stroke={accent} strokeWidth="3" />
        <Icon x="-30" y="-30" width="60" height="60" color={accent} strokeWidth={1.85} />
      </g>
      <Rune value={title} x={labelX} y={48} width={labelW} size={Math.min(62, labelW / Math.max(1, measureUnits(title) * 0.85))} display full ink="#fff6e5" />
      <Rune value={tagline || ''} x={labelX} y={102} width={labelW} size={32} ink="#dce8ef" />
      <Rune value={`${lit} / ${count}`} x={sourceX} y={66} width={160} size={42} ink="#fff1cd" display />
      <rect x={sourceX - 80} y="102" width="160" height="12" fill="#070b12" rx="6" />
      <rect x={sourceX - 80} y="102" width={160 * progress} height="12" rx="6" fill={`url(#${uid}litRibbon)`} />
    </g>
  );
}

function TrayPanel({ tray }: { tray: GroupTrayBox }) {
  const { x, y, w, h, accent, relation, extensionX, groupName, summary } = tray;
  const sequence = relation === 'sequence';
  const ink = sequence ? brassInk : accent;
  const split = extensionX == null ? w : extensionX - x;
  const badgeW = sequence ? 174 : 136;
  const end = Math.max(badgeW + 180, split - 18);
  const avail = end - badgeW - 44;
  const nameW = Math.min(avail, measureUnits(groupName) * 38);
  const free = avail - nameW - 36;
  return (
    <g className="sk-group-tray" transform={`translate(${x} ${y})`}>
      <path d={bevel(w, h, 14)} fill="#060e18" fillOpacity=".84" stroke={ink} strokeOpacity=".46" strokeWidth="3" />
      <path d={`M14 0H${w - 14}l14 14V50H0V14Z`} fill={ink} opacity=".12" />
      <rect x="14" y="6" width={badgeW} height="38" rx="8" fill={ink} fillOpacity={sequence ? 0.96 : 0.16} stroke={ink} strokeWidth="2" />
      <Rune value={sequence ? '➔ 流水线' : '≡ 并列'} width={badgeW - 10} x={14 + badgeW / 2} y={25} size={32} ink={sequence ? '#2d1905' : ink} display full />
      <Rune value={groupName} x={badgeW + 34 + nameW / 2} y={25} size={38} width={nameW} ink="#eff5f6" display full />
      {summary && free > 180 && <Rune value={summary} x={end - free / 2} y={25} width={free} size={25} ink="#b7cad4" />}
      {extensionX != null && (
        <g>
          <rect x={split} y="52" width={w - split - 4} height={h - 56} fill={jadeInk} opacity=".05" rx="10" />
          <path d={`M${split} 8V${h - 8}`} stroke={jadeInk} strokeDasharray="7 9" strokeWidth="2" opacity=".6" />
          <Rune value="✦ 演进" x={(split + w) / 2} y={25} width={Math.min(168, w - split - 10)} size={30} ink={jadeInk} display />
        </g>
      )}
    </g>
  );
}

export const TerritoryBackdrop = React.memo(function TerritoryBackdrop({
  uid,
  layout,
}: {
  uid: string;
  layout: TreeLayout;
}) {
  if (layout.layoutStyle !== 'territory') return null;
  return (
    <g className="sk-territory-backdrop" pointerEvents="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}satins`} x1="0" y1="0" x2=".1" y2="1">
          <stop stopColor="#f5fffa" stopOpacity=".18" />
          <stop offset=".5" stopColor="#142333" stopOpacity=".02" />
          <stop offset="1" stopColor="#010512" stopOpacity=".48" />
        </linearGradient>
        <marker id={`${uid}stageArrow`} markerUnits="userSpaceOnUse" markerWidth="34" markerHeight="36" viewBox="0 0 34 36" refX="32" refY="18" orient="auto">
          <path d="M0 0L33 18 0 36 9 18Z" fill="#ffdd81" />
        </marker>
      </defs>
      {layout.continents?.map((b) => (
        <RealmBanner key={b.id} uid={uid} banner={b} bottom={layout.height - 10} />
      ))}
      {layout.territories?.map((b, i) => (
        <TerritoryPanel key={b.id} uid={uid} box={b} index={i} />
      ))}
      {layout.trays?.map((t) => (
        <TrayPanel key={t.id} tray={t} />
      ))}
      {layout.lines.map((line, i) => (
        <g className="sk-stage-arrow" key={i}>
          <path d={line.d} stroke="#ffac3a" opacity=".36" strokeWidth="16" />
          <path d={line.d} stroke="#ffdc86" strokeWidth="8" markerEnd={`url(#${uid}stageArrow)`} />
        </g>
      ))}
    </g>
  );
});

function SkillSeal({
  uid,
  icon: Icon,
  ink,
  lit,
  kind,
  fog,
}: {
  uid: string;
  icon: LucideIcon;
  ink: string;
  lit: boolean;
  kind: Placement['kind'];
  fog: boolean;
}) {
  const temple = kind === 'apex';
  const fusion = kind === 'fusion';
  const branch = kind === 'future';
  const metal = `url(#${uid}${fog ? 'iron' : temple || lit ? 'apexGold' : 'fusionViolet'})`;
  const rim = temple || lit || fusion ? metal : ink;
  return (
    <g className="sk-territory-seal">
      {(lit || (temple && !fog)) && <ellipse className="sk-lit-halo" rx="88" ry="60" fill={`url(#${uid}goldGlow)`} />}
      {(temple || fusion) &&
        [-1, 1].map((s) => (
          <path
            key={s}
            transform={`scale(${s} 1)`}
            fill={rim}
            d={
              temple
                ? 'M31-17L94-40 78-18 44-7 82-13 70 4 44 6 68 11 52 22 32 14Z'
                : 'M35-8L64-18 50 0 64 18 35 8Z'
            }
          />
        ))}
      <path
        d={branch ? 'M-48 0L0-46 48 0 0 46Z' : 'M-48 0L-22-34 0-45 22-34 48 0 22 34 0 45-22 34Z'}
        stroke={rim}
        strokeWidth="3"
        fill="#0b1722"
      />
      {!branch && (
        <circle
          r="39"
          stroke={rim}
          strokeWidth={lit ? 5 : 3}
          fill={ink}
          fillOpacity={fog ? 0.06 : 0.18}
          className={fog ? 'sk-mystery' : undefined}
        />
      )}
      {fog ? (
        <path
          d="M-12-9C-12-28 14-28 14-10C14 0 0-2 0 9M0 20V21"
          fill="none"
          stroke={ink}
          strokeWidth="7.5"
          strokeLinecap="round"
        />
      ) : (
        <Icon x="-26" y="-26" width="52" height="52" strokeWidth={2} color={lit ? '#fff3bc' : ink} />
      )}
      {lit && <path d={star} fill="#fff5ca" transform="translate(36 -24) scale(1.6)" />}
    </g>
  );
}

export function ItemArt({
  uid,
  item,
  selected,
  lod,
  card,
}: {
  uid: string;
  item: Placement;
  selected: boolean;
  lod: SkillLod;
  card?: NodeCardData;
}) {
  const { kind, domain, group, leaf, future, w, h } = item;
  const accent = card?.accent || item.accent || brassInk;

  if (kind === 'root') {
    const frame = `url(#${uid}apexGold)`;
    const total = card?.totalCount ?? 0;
    const lit = card?.totalLit ?? 0;
    if (card?.isFanLayout) {
      return (
        <g className="sk-heart">
          <circle r="102" stroke={frame} strokeWidth="3" fill={`url(#${uid}starCore)`} />
          <circle r="84" stroke="#69543b" strokeWidth="5" fill="none" />
          <circle
            r="84"
            pathLength="100"
            fill="none"
            stroke="#ffdf89"
            strokeWidth="6"
            strokeDasharray={`${total ? (100 * lit) / total : 0} 100`}
            transform="rotate(-90)"
          />
          <Rune value="心源" y={-16} size={30} width={104} ink="#fff1c4" display />
          <Rune value="技能星穹" y={16} size={18} width={114} ink="#f2d49d" display />
          <Rune value={`${lit} / ${total}`} y={46} size={16} width={92} ink="#ffe4a8" />
        </g>
      );
    }
    return (
      <g className="sk-territory-heart">
        <path d="M-290 0L-230-50H230L290 0 230 50H-230Z" fill={`url(#${uid}starCore)`} stroke={frame} strokeWidth="5.5" />
        <g transform="translate(-186 0)">
          <circle r="46" fill="#241e15" stroke={frame} strokeWidth="3.5" />
          <path d={star} transform="scale(3.4)" fill={frame} />
        </g>
        <Rune value="Vault Atlas · 技能总谱" x={-4} y={0} size={40} width={270} display ink="#ffefbc" full />
        <Rune value={`${lit} / ${total}`} x={188} y={0} size={34} width={112} ink={brassInk} full />
      </g>
    );
  }

  if (kind === 'domain' && domain) {
    if (card?.isTerritoryLayout) {
      return (
        <rect
          className="sk-territory-hotspot"
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx="12"
          fill={accent}
          fillOpacity="0"
          stroke={accent}
          strokeWidth="3"
          strokeOpacity="0"
        />
      );
    }
    const Icon = iconForDomain(domain.short);
    return (
      <g className="sk-house">
        <path d="M-96 8L-76-10H76L96 8V44L72 60H-72L-96 44Z" stroke={`url(#${uid}apexGold)`} strokeWidth="2.4" fill={`url(#${uid}${domain.lit ? 'litCardBg' : 'starCore'})`} />
        <circle cy="-28" r="38" fill={`url(#${uid}starCore)`} stroke={`url(#${uid}apexGold)`} strokeWidth="2.8" />
        <Icon x="-22" y="-50" width="44" height="44" color="#ffdf9e" strokeWidth={1.6} />
        <Rune value={domain.short} y={26} width={166} size={23} ink="#ffe5b3" display />
        <Rune value={`${domain.lit} / ${domain.count}`} y={48} width={110} size={13} ink="#d8bd8c" />
      </g>
    );
  }

  if (kind === 'group' && group) {
    if (card?.isTerritoryLayout) {
      return <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="transparent" />;
    }
    return (
      <g>
        <path d="M-86 0L-72-18H72L86 0 72 18H-72Z" fill={`url(#${uid}stoneCardBg)`} stroke={`url(#${uid}gold)`} strokeWidth="1.8" />
        <Rune value={group.name} width={132} y={0} size={18} ink="#ffedc7" display />
      </g>
    );
  }

  if (!leaf && !future) return null;

  const temple = kind === 'apex';
  const fusion = kind === 'fusion';
  const branch = kind === 'future';
  const lit = Boolean(leaf?.lit);
  const fog = Boolean(future) && (card?.veiled ?? future?.defaultVeiled ?? false);

  const ink = fog
    ? card?.discoverable
      ? '#c0f4ff'
      : '#99b4d5'
    : lit || temple
      ? brassInk
      : fusion
        ? '#dfc0ff'
        : branch
          ? jadeInk
          : accent;

  const frame = selected
    ? '#fff9d9'
    : fog
      ? ink
      : lit || temple
        ? `url(#${uid}apexGold)`
        : fusion
          ? `url(#${uid}fusionViolet)`
          : ink;

  const base = fog
    ? 'fogVeil'
    : temple
      ? 'apexNight'
      : fusion
        ? 'fusionNight'
        : branch
          ? 'futureCardBg'
          : lit
            ? 'litCardBg'
            : 'stoneCardBg';

  const badge = temple
    ? card?.lifeRealm || future?.lifeRealm || '终极愿景'
    : fusion
      ? '跨域融合'
      : branch
        ? future?.source === 'custom'
          ? '自定规划'
          : '分支演进'
        : lit
          ? '已点亮'
          : '待点亮';

  const Icon = future ? iconForFuture(future) : iconForLeaf(leaf!);
  const label = fog
    ? card?.discoverable
      ? '点击推演'
      : temple
        ? '未明星殿'
        : '未明融合'
    : future?.label || leaf?.label || '';
  const title = future?.title || leaf?.name || label;
  const overview = lod === 'far' || fog;
  const wide = (temple || fusion) && w >= 420;
  const shape = bevel(w - 10, h - 10, temple ? 30 : fusion ? 22 : 14);
  const innerW = w - 28;
  const near = lod === 'near';
  const tags = (card?.unlockTags?.length ? card.unlockTags : future?.unlockTags || []).slice(0, near ? 3 : 2);
  const pitch = innerW / Math.max(1, tags.length);
  const gain = card?.gain || future?.gain || card?.short || '';
  const next = card?.nextStep || future?.nextStep || leaf?.node?.nextAction || '';

  return (
    <g
      className={`sk-territory-card${fog ? ' is-veiled' : ' is-open'}${card?.discoverable && fog ? ' is-discoverable' : ''}${temple ? ' is-temple' : ''}`}
      color={ink}
    >
      {lit && <ellipse rx={w * 0.56} ry={h * 0.58} fill={`url(#${uid}goldGlow)`} opacity=".66" />}
      <g transform={`translate(${5 - w / 2} ${5 - h / 2})`}>
        <path
          className="sk-territory-frame"
          d={shape}
          fill={`url(#${uid}${base})`}
          stroke={frame}
          strokeWidth={selected || lit ? 6 : 3.5}
          strokeDasharray={branch || fog ? '12 8' : undefined}
        />
        <path d={shape} fill={ink} opacity={lit ? 0.15 : branch || fog ? 0.05 : 0.1} />
      </g>

      {overview ? (
        <>
          <g transform={`translate(${wide ? 110 - w / 2 : 0} ${wide ? 0 : -28}) scale(${wide ? 1.05 : 0.88})`}>
            <SkillSeal uid={uid} icon={Icon} ink={ink} lit={lit} kind={kind} fog={fog} />
          </g>
          {temple || fusion || fog ? (
            <>
              <Rune value={label} x={wide ? 90 : 0} width={wide ? w - 230 : innerW} y={wide ? -18 : 26} size={wide ? 44 : 30} display full ink={ink} />
              <Rune
                value={fog ? card?.mysteryHint || future?.mysteryHint || '点击揭开迷雾' : badge}
                x={wide ? 90 : 0}
                width={wide ? w - 230 : innerW}
                y={wide ? 32 : 58}
                size={wide ? 24 : 18}
                ink={fog ? '#bbcadf' : '#f3e1c6'}
              />
            </>
          ) : (
            <Rune
              value={label}
              width={innerW}
              size={Math.max(24, Math.min(36, innerW / Math.max(1, measureUnits(label) * 0.85)))}
              y={46}
              display
              full
              ink={lit ? '#fff0ad' : branch ? '#afebe3' : '#f3f6f8'}
            />
          )}
          {lit && <path d={`M${28 - w / 2} ${h / 2 - 10}H${w / 2 - 28}`} stroke={frame} strokeWidth="4.5" />}
        </>
      ) : (
        <g className="sk-territory-details">
          <title>{title}</title>
          <rect x={-innerW / 2} y={-h / 2 + 34} width={innerW} height="1.4" fill={ink} opacity=".5" />
          <Rune value={badge} x={0} y={-h / 2 + 20} width={110} size={14} ink={ink} full />
          {wrapByWidth(near ? title : label, innerW, near ? 15 : 22, near ? 2 : 1).map((line, i, arr) => (
            <Rune
              key={i}
              value={line}
              width={innerW}
              size={near ? (arr.length > 1 ? 15 : 20) : 22}
              y={-h / 2 + 54 + i * 20}
              ink="#fff5e5"
              display
              full
            />
          ))}
          {wrapByWidth(near ? gain : card?.short || gain, innerW, near ? 13 : 15, 2).map((line, i) => (
            <Rune key={i} value={line} width={innerW} size={near ? 13 : 15} y={-4 + i * 17} ink="#dce8f2" />
          ))}
          {tags.map((tag, i) => (
            <g key={i}>
              <rect
                x={pitch * i - innerW / 2 + 2}
                y={30}
                width={pitch - 4}
                height={20}
                rx="6"
                fill={ink}
                fillOpacity=".12"
                stroke={ink}
                strokeOpacity=".55"
                strokeWidth="1.2"
              />
              <Rune value={tag} width={pitch - 10} size={12} x={pitch * (i + 0.5) - innerW / 2} y={40} ink={ink} />
            </g>
          ))}
          {near && next && <Rune value={`下一步：${next}`} y={66} width={innerW} size={12.5} ink="#f6e7c7" />}
        </g>
      )}
    </g>
  );
}
