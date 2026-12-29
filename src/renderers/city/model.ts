import type {
  BuildingShape,
  CityCategory,
  CityIslandConfig,
  CityLane,
  CityRoute,
  CityRouteBasis,
  CitySite,
  CitySnapshot,
  CityStatus,
} from '../../types/atlas';

export type {
  BuildingShape,
  CityCategory,
  CityIslandConfig,
  CityLane,
  CityRoute,
  CityRouteBasis,
  CitySite,
  CitySnapshot,
  CityStatus,
};

export interface LaneMeta {
  label: string;
  short: string;
  badge: string;
  traits: string;
  color: string;
}

export const laneMeta: Record<CityLane, LaneMeta> = {
  road: {
    label: '地面公路',
    short: '公路',
    badge: '近距高频',
    traits: '中速 · 岛内服务接驳与近距高频交互',
    color: '#7ddccb',
  },
  rail: {
    label: '高速铁路',
    short: '高铁',
    badge: '骨干高稳',
    traits: '高速 · 高吞吐跨岛持续同步与骨干传输',
    color: '#ffbf57',
  },
  sea: {
    label: '海上航运',
    short: '航运',
    badge: '大货慢运',
    traits: '低速 · 超大载量静态资产与知识快照同步',
    color: '#38bdf8',
  },
  air: {
    label: '空中信号',
    short: '空运',
    badge: '极速信令',
    traits: '极速 · 低延迟 AI 推理与遥测告警直达',
    color: '#67dfff',
  },
};

export const topicMeta: Record<string, { label: string; color: string }> = {
  all: { label: '全部专题', color: '#7adef7' },
  ai: { label: 'AI 工程', color: '#c084fc' },
  frontend: { label: '前端图形', color: '#38bdf8' },
  services: { label: '后端服务', color: '#34d399' },
  observability: { label: '可观测性', color: '#f59e0b' },
  knowledge: { label: '知识运营', color: '#f8bc7a' },
  devops: { label: '工程效能', color: '#2dd4bf' },
  network: { label: '网关入口', color: '#67e8f9' },
  platform: { label: '平台中枢', color: '#ffcf80' },
};

export const categoryNames: Record<CityCategory, string> = {
  port: '接入点',
  project: '项目',
  device: '计算节点',
  service: '基础设施',
  sync: '同步中枢',
  monitor: '监测仓',
};

export const stateNames: Record<CityStatus, string> = {
  idle: '离线',
  ok: '健康',
  warn: '关注',
  bad: '告警',
  unknown: '演练',
  paused: '暂停',
  stale: '过期',
};

export const lights: Record<CityStatus, string> = {
  idle: '#8e9cb3',
  ok: '#54e3b4',
  warn: '#ffc05c',
  bad: '#ff5969',
  unknown: '#97a9c1',
  paused: '#758498',
  stale: '#e09efa',
};

export const baseHeight: Record<BuildingShape, number> = {
  villa: 2.8,
  warehouse: 3.6,
  station: 4.1,
  lab: 5.2,
  tower: 6.4,
  spire: 9.4,
  stack: 5.4,
  atrium: 6.2,
  round: 5.8,
  radar: 4.8,
  terminal: 4.6,
  beacon: 10.6,
  arch: 6.0,
  compute: 6.8,
  library: 5.6,
  foundry: 5.0,
};

export function hash(s: string): number {
  let n = 2166136261;
  for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619);
  return n >>> 0;
}

export function intensity(x: { rate?: number; active?: number; count?: number }): number {
  return Math.min(
    14,
    Math.log2(1 + Math.max(0, x.rate ?? 0) / 1024) * 0.72 +
      Math.min(12, x.active ?? 0) * 0.28 +
      Math.log2(1 + Math.max(0, x.count ?? 0)) * 0.75,
  );
}

export function heightOf(s: CitySite): number {
  return (baseHeight[s.shape] ?? 5.5) + intensity(s);
}

export function routePower(r: CityRoute): number {
  if (r.status === 'stale' || r.status === 'paused') return 0;
  return Math.min(1, intensity({ count: r.count, rate: r.rate }) / 14);
}

export function formatSpeed(n?: number | null): string {
  if (n == null || !Number.isFinite(n)) return '配置链路';
  if (n < 1024) return `${Math.round(n)} B/s`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KiB/s`;
  return `${(n / 1048576).toFixed(2)} MiB/s`;
}

export function routeId(r: CityRoute): string {
  return `${r.from}->${r.to}:${r.lane}:${r.name}`;
}
