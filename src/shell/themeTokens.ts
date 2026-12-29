import type {
  AtlasNode,
  AtlasTheme,
  NodeArchetype,
  NodeStatus,
  TaskPriority,
  ViewMode,
} from '../types/atlas';

export interface ThemeMeta {
  id: AtlasTheme;
  label: string;
  shortLabel: string;
  mode: 'codecity' | 'skilltree';
  accent: string;
  bg: string;
}

export const THEME_META: Record<AtlasTheme, ThemeMeta> = {
  'codecity-night': {
    id: 'codecity-night',
    label: '深海浮岛夜景',
    shortLabel: '浮岛夜色',
    mode: 'codecity',
    accent: '#38bdf8',
    bg: '#081322',
  },
  'codecity-heat': {
    id: 'codecity-heat',
    label: '热力态势模式',
    shortLabel: '热力',
    mode: 'codecity',
    accent: '#fb923c',
    bg: '#140f0c',
  },
  wukong: {
    id: 'wukong',
    label: '水墨暗金星穹',
    shortLabel: '水墨暗金',
    mode: 'skilltree',
    accent: '#e5b864',
    bg: '#0b0e14',
  },
  diablo4: {
    id: 'diablo4',
    label: '赤焰星图',
    shortLabel: '赤焰',
    mode: 'skilltree',
    accent: '#ef4444',
    bg: '#130c0d',
  },
  gow: {
    id: 'gow',
    label: '霜铁符文',
    shortLabel: '霜铁',
    mode: 'skilltree',
    accent: '#60a5fa',
    bg: '#0c121a',
  },
  poe: {
    id: 'poe',
    label: '翡翠星盘',
    shortLabel: '翡翠',
    mode: 'skilltree',
    accent: '#34d399',
    bg: '#091412',
  },
};

export function resolveActiveTheme(mode: ViewMode): AtlasTheme {
  return mode === 'skilltree' ? 'wukong' : 'codecity-night';
}

export const STATUS_LABELS: Record<NodeStatus, { label: string; color: string; bg: string }> = {
  p0: { label: 'P0 关键推进', color: '#fda4af', bg: 'rgba(244, 63, 94, 0.16)' },
  active: { label: '活跃迭代', color: '#7dd3fc', bg: 'rgba(56, 189, 248, 0.16)' },
  evergreen: { label: '常青基石', color: '#6ee7b7', bg: 'rgba(16, 185, 129, 0.16)' },
  dry_run: { label: '沙盒试跑', color: '#fcd34d', bg: 'rgba(245, 158, 11, 0.16)' },
  paused: { label: '暂缓观察', color: '#cbd5e1', bg: 'rgba(148, 163, 184, 0.16)' },
};

export const PRIORITY_LABELS: Record<TaskPriority, { label: string; color: string }> = {
  P0: { label: 'P0', color: '#fb7185' },
  P1: { label: 'P1', color: '#fbbf24' },
  P2: { label: 'P2', color: '#38bdf8' },
  none: { label: '常规', color: '#94a3b8' },
};

export const ARCHETYPE_LABELS: Record<NodeArchetype, string> = {
  citadel: '中枢堡垒',
  forge: '引擎工坊',
  tower: '核心高塔',
  hub: '路由枢纽',
  library: '知识藏馆',
  shrine: '法则殿堂',
  relay: '中继驿站',
  workshop: '工具车间',
};

export function getRiskBadge(riskScore: number): { label: string; color: string } {
  if (riskScore >= 70) return { label: `高关注 (${riskScore})`, color: '#fb7185' };
  if (riskScore >= 40) return { label: `中关注 (${riskScore})`, color: '#fbbf24' };
  return { label: `稳态 (${riskScore})`, color: '#34d399' };
}

export function getNodeSummaryLine(node: AtlasNode): string {
  const parts: string[] = [];
  parts.push(STATUS_LABELS[node.status].label);
  if (node.priority !== 'none') parts.push(node.priority);
  if (node.openTaskCount > 0) parts.push(`${node.openTaskCount} 项待办`);
  return parts.join(' · ');
}
