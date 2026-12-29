import type { TopologyEntity, TopologyGraph, TopologyHealth, TopologyKind, TopologyLink } from '../../types/atlas';

export type { TopologyEntity, TopologyGraph, TopologyHealth, TopologyKind, TopologyLink };

export const kindLabels: Record<TopologyKind, string> = {
  site: '逻辑域',
  router: '浮岛网关',
  device: '项目节点',
  app: '基础设施',
  part: '运行实例',
  unit: '文档真源',
  entry: 'Web 入口',
};

export const healthLabels: Record<TopologyHealth, string> = {
  ok: '正常',
  running: '运行中',
  warn: '关注',
  bad: '告警',
  paused: '暂停',
  configured: '已配置',
  unknown: '待核',
};

export interface IndexedTopology {
  byId: Map<string, TopologyEntity>;
  children: Map<string, TopologyEntity[]>;
  incident: Map<string, TopologyLink[]>;
  incoming: Map<string, TopologyLink[]>;
  outgoing: Map<string, TopologyLink[]>;
}

export function indexTopology(graph: TopologyGraph): IndexedTopology {
  const byId = new Map<string, TopologyEntity>();
  const children = new Map<string, TopologyEntity[]>();
  const incident = new Map<string, TopologyLink[]>();
  const incoming = new Map<string, TopologyLink[]>();
  const outgoing = new Map<string, TopologyLink[]>();

  for (const n of graph.nodes) {
    byId.set(n.id, n);
    if (n.owner) {
      const list = children.get(n.owner) ?? [];
      list.push(n);
      children.set(n.owner, list);
    }
  }

  for (const link of graph.links) {
    const incA = incident.get(link.from) ?? [];
    incA.push(link);
    incident.set(link.from, incA);

    const incB = incident.get(link.to) ?? [];
    incB.push(link);
    incident.set(link.to, incB);

    const out = outgoing.get(link.from) ?? [];
    out.push(link);
    outgoing.set(link.from, out);

    const inc = incoming.get(link.to) ?? [];
    inc.push(link);
    incoming.set(link.to, inc);
  }

  return { byId, children, incident, incoming, outgoing };
}
