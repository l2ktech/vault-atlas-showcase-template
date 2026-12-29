import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import type { AtlasEdge, AtlasNode, RendererProps } from '../types/atlas';
import { PRIORITY_LABELS, STATUS_LABELS } from './themeTokens';

function dedupeEdges(edges: AtlasEdge[]): AtlasEdge[] {
  const seen = new Set<string>();
  const out: AtlasEdge[] = [];
  for (const edge of edges) {
    const key = `${edge.source}->${edge.target}:${edge.kind}:${edge.label ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(edge);
  }
  return out;
}

export const FlowMap: React.FC<RendererProps> = ({
  ir,
  selectedNodeId,
  onSelectNode,
  onOpenFile,
}) => {
  const [kindFilter, setKindFilter] = useState<'all' | 'flow' | 'manual' | 'wikilink'>('all');
  const nodeMap = useMemo(() => new Map(ir.nodes.map((n) => [n.id, n])), [ir.nodes]);
  const zoneMap = useMemo(() => new Map(ir.zones.map((z) => [z.id, z])), [ir.zones]);

  const edges = useMemo(() => {
    const unique = dedupeEdges(ir.edges);
    return kindFilter === 'all' ? unique : unique.filter((e) => e.kind === kindFilter);
  }, [ir.edges, kindFilter]);

  const focusNode = useMemo(() => {
    if (selectedNodeId && nodeMap.has(selectedNodeId)) return nodeMap.get(selectedNodeId)!;
    // 默认优先挑选出度+入度最高的枢纽节点
    const degree = new Map<string, number>();
    for (const e of edges) {
      degree.set(e.source, (degree.get(e.source) ?? 0) + 1);
      degree.set(e.target, (degree.get(e.target) ?? 0) + 1);
    }
    const sorted = [...ir.nodes].sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0));
    return sorted[0] ?? null;
  }, [edges, ir.nodes, nodeMap, selectedNodeId]);

  const incoming = useMemo(
    () => (focusNode ? edges.filter((e) => e.target === focusNode.id && e.source !== focusNode.id) : []),
    [edges, focusNode],
  );
  const outgoing = useMemo(
    () => (focusNode ? edges.filter((e) => e.source === focusNode.id && e.target !== focusNode.id) : []),
    [edges, focusNode],
  );

  return (
    <div className="atlas-signal-view">
      <div className="atlas-signal-bar">
        <div className="atlas-signal-title">
          <GitBranch size={16} />
          <h2>数据流向与上下游管线</h2>
          <span>展示 Obsidian Frontmatter `map_flows`、显式连接与双向引用链路</span>
        </div>
        <div className="atlas-signal-filters">
          {(
            [
              ['all', '全部链路'],
              ['flow', '数据流 (flow)'],
              ['manual', '显式关联 (manual)'],
              ['wikilink', '双向链接 (wikilink)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-active={kindFilter === id ? 'true' : 'false'}
              onClick={() => setKindFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {focusNode && (
        <div className="atlas-flow-stage">
          <section className="atlas-flow-col">
            <h3>上游输入 ({incoming.length})</h3>
            {incoming.length === 0 ? (
              <p className="atlas-empty-hint">当前筛选条件下无上游输入</p>
            ) : (
              incoming.map((edge) => {
                const src = nodeMap.get(edge.source);
                if (!src) return null;
                return (
                  <button
                    key={edge.id}
                    type="button"
                    className="atlas-flow-card"
                    onClick={() => onSelectNode(src.id)}
                  >
                    <div className="atlas-flow-card-head">
                      <strong>{src.shortTitle}</strong>
                      <em>{edge.kind}</em>
                    </div>
                    <p>{edge.label || src.briefIntro}</p>
                  </button>
                );
              })
            )}
          </section>

          <section className="atlas-flow-center">
            <span
              className="atlas-flow-zone-pill"
              style={{ borderColor: zoneMap.get(focusNode.zoneId)?.color }}
            >
              {zoneMap.get(focusNode.zoneId)?.name}
            </span>
            <h3>{focusNode.title}</h3>
            <p>{focusNode.briefIntro}</p>
            <div className="atlas-flow-metrics">
              <span>入度 {incoming.length}</span>
              <span>出度 {outgoing.length}</span>
              <span>{STATUS_LABELS[focusNode.status].label}</span>
            </div>
            <button
              type="button"
              className="atlas-primary-btn"
              onClick={() => onOpenFile(focusNode.entryFile)}
            >
              查看主文档：{focusNode.entryFile.split('/').pop()}
            </button>
          </section>

          <section className="atlas-flow-col">
            <h3>下游输出 ({outgoing.length})</h3>
            {outgoing.length === 0 ? (
              <p className="atlas-empty-hint">当前筛选条件下无下游输出</p>
            ) : (
              outgoing.map((edge) => {
                const dst = nodeMap.get(edge.target);
                if (!dst) return null;
                return (
                  <button
                    key={edge.id}
                    type="button"
                    className="atlas-flow-card"
                    onClick={() => onSelectNode(dst.id)}
                  >
                    <div className="atlas-flow-card-head">
                      <strong>{dst.shortTitle}</strong>
                      <em>{edge.kind}</em>
                    </div>
                    <p>{edge.label || dst.briefIntro}</p>
                  </button>
                );
              })
            )}
          </section>
        </div>
      )}

      <section className="atlas-flow-matrix">
        <h3>
          <Layers size={14} /> 全库关键流向清单 ({edges.length})
        </h3>
        <div className="atlas-flow-list">
          {edges.slice(0, 36).map((edge) => {
            const src = nodeMap.get(edge.source);
            const dst = nodeMap.get(edge.target);
            if (!src || !dst) return null;
            return (
              <div key={edge.id} className="atlas-flow-row">
                <button type="button" onClick={() => onSelectNode(src.id)}>
                  {src.shortTitle}
                </button>
                <span className="atlas-flow-arrow">
                  <ArrowRight size={13} />
                  <em>{edge.label || edge.kind}</em>
                </span>
                <button type="button" onClick={() => onSelectNode(dst.id)}>
                  {dst.shortTitle}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export const AlertMap: React.FC<RendererProps> = ({
  ir,
  selectedNodeId,
  onSelectNode,
  onOpenFile,
}) => {
  const zoneMap = useMemo(() => new Map(ir.zones.map((z) => [z.id, z])), [ir.zones]);

  const watchNodes = useMemo(() => {
    return ir.nodes
      .filter((n) => n.status === 'p0' || n.status === 'dry_run' || n.p0TaskCount > 0 || n.riskScore >= 40)
      .sort((a, b) => b.riskScore - a.riskScore || b.p0TaskCount - a.p0TaskCount);
  }, [ir.nodes]);

  const p0Tasks = useMemo(() => {
    const out: { node: AtlasNode; text: string; filePath: string; line?: number }[] = [];
    for (const node of ir.nodes) {
      for (const task of node.tasks) {
        if (!task.done && task.priority === 'P0') {
          out.push({ node, text: task.text, filePath: task.filePath, line: task.line });
        }
      }
    }
    return out;
  }, [ir.nodes]);

  return (
    <div className="atlas-signal-view">
      <div className="atlas-signal-bar">
        <div className="atlas-signal-title">
          <AlertTriangle size={16} />
          <h2>关注清单与 P0 任务台</h2>
          <span>聚合高优先级节点、沙盒试跑模块与所有未完成 P0 任务</span>
        </div>
      </div>

      <div className="atlas-alert-grid">
        <section className="atlas-alert-panel">
          <h3>
            <ShieldAlert size={15} /> 重点关注节点 ({watchNodes.length})
          </h3>
          {watchNodes.length === 0 ? (
            <p className="atlas-empty-hint">
              <CheckCircle2 size={15} /> 当前所有项目均处于稳态
            </p>
          ) : (
            <div className="atlas-alert-cards">
              {watchNodes.map((node) => {
                const status = STATUS_LABELS[node.status];
                const zone = zoneMap.get(node.zoneId);
                return (
                  <button
                    key={node.id}
                    type="button"
                    className="atlas-alert-card"
                    data-active={selectedNodeId === node.id ? 'true' : 'false'}
                    onClick={() => onSelectNode(node.id)}
                  >
                    <div className="atlas-alert-card-head">
                      <strong>{node.title}</strong>
                      <span style={{ color: status.color, background: status.bg }}>{status.label}</span>
                    </div>
                    <p>{node.nextAction || node.briefIntro}</p>
                    <div className="atlas-alert-card-foot">
                      <span>{zone?.shortName}</span>
                      <span>
                        待办 {node.openTaskCount} · 关注度 {node.riskScore}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="atlas-alert-panel">
          <h3>
            <AlertTriangle size={15} /> 未完成 P0 任务 ({p0Tasks.length})
          </h3>
          {p0Tasks.length === 0 ? (
            <p className="atlas-empty-hint">暂无未完成的 P0 任务</p>
          ) : (
            <div className="atlas-alert-cards">
              {p0Tasks.map((item, idx) => (
                <button
                  key={`${item.node.id}-${idx}`}
                  type="button"
                  className="atlas-alert-card"
                  onClick={() => {
                    onSelectNode(item.node.id);
                    onOpenFile(item.filePath, item.line);
                  }}
                >
                  <div className="atlas-alert-card-head">
                    <strong>{item.node.shortTitle}</strong>
                    <span style={{ color: PRIORITY_LABELS.P0.color }}>P0</span>
                  </div>
                  <p>{item.text}</p>
                  <div className="atlas-alert-card-foot">
                    <span>{item.filePath}</span>
                    {item.line ? <span>L{item.line}</span> : null}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
