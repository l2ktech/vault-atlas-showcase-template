import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  FolderOpen,
  Layers,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type { AtlasNode, VaultMapIR, ViewMode } from '../types/atlas';
import { LitIndex, SkillMarker } from '../renderers/skilltree';
import { ARCHETYPE_LABELS, getRiskBadge, PRIORITY_LABELS, STATUS_LABELS } from './themeTokens';

export interface ActionInspectorProps {
  ir: VaultMapIR;
  mode: ViewMode;
  selectedNode: AtlasNode | null;
  onSelectNode: (nodeId: string | null) => void;
  onFocusNode: (nodeId: string) => void;
  onOpenFile: (filePath: string, line?: number) => void;
  onOpenExternal: (url: string) => void;
  onSetSkillLit: (node: AtlasNode, lit: boolean) => void;
  onClose: () => void;
}

const ROLE_LABEL: Record<string, string> = {
  overview: '总览',
  status: '状态',
  tasks: '任务',
  troubleshooting: '排障',
  changelog: '记录',
  agents: '指南',
  guide: '说明',
  other: '文档',
};

export const ActionInspector: React.FC<ActionInspectorProps> = ({
  ir,
  mode,
  selectedNode,
  onSelectNode,
  onFocusNode,
  onOpenFile,
  onOpenExternal,
  onSetSkillLit,
  onClose,
}) => {
  const zoneById = useMemo(() => new Map(ir.zones.map((z) => [z.id, z])), [ir.zones]);
  const nodeById = useMemo(() => new Map(ir.nodes.map((n) => [n.id, n])), [ir.nodes]);

  const relations = useMemo(() => {
    if (!selectedNode) return { upstream: [] as { node: AtlasNode; label: string }[], downstream: [] as { node: AtlasNode; label: string }[] };
    const upSeen = new Set<string>();
    const downSeen = new Set<string>();
    const upstream: { node: AtlasNode; label: string }[] = [];
    const downstream: { node: AtlasNode; label: string }[] = [];

    for (const edge of ir.edges) {
      if (edge.target === selectedNode.id && edge.source !== selectedNode.id) {
        const src = nodeById.get(edge.source);
        if (src && !upSeen.has(src.id)) {
          upSeen.add(src.id);
          upstream.push({ node: src, label: edge.label || edge.kind });
        }
      }
      if (edge.source === selectedNode.id && edge.target !== selectedNode.id) {
        const dst = nodeById.get(edge.target);
        if (dst && !downSeen.has(dst.id)) {
          downSeen.add(dst.id);
          downstream.push({ node: dst, label: edge.label || edge.kind });
        }
      }
    }
    return { upstream, downstream };
  }, [ir.edges, nodeById, selectedNode]);

  if (!selectedNode) {
    if (mode === 'skilltree') {
      return <LitIndex ir={ir} onFocus={onFocusNode} onClose={onClose} />;
    }

    const totalOpenTasks = ir.nodes.reduce((sum, n) => sum + n.openTaskCount, 0);
    const totalP0 = ir.nodes.reduce((sum, n) => sum + n.p0TaskCount, 0);

    return (
      <aside className="va-inspector" aria-label="知识库总览面板">
        <div className="va-inspector-scroll">
          <div className="va-inspector-top-row">
            <div>
              <span className="va-inspector-kicker">ATLAS OVERVIEW</span>
              <h2 className="va-inspector-title">{ir.vaultName}</h2>
            </div>
            <button type="button" className="va-icon-btn" onClick={onClose} title="收起面板">
              <X size={14} />
            </button>
          </div>

          <div className="va-stat-grid">
            <div className="va-stat-card">
              <span>知识分区</span>
              <strong>{ir.zones.length}</strong>
            </div>
            <div className="va-stat-card">
              <span>项目节点</span>
              <strong>{ir.nodes.length}</strong>
            </div>
            <div className="va-stat-card">
              <span>关联链路</span>
              <strong>{ir.edges.length}</strong>
            </div>
            <div className="va-stat-card">
              <span>待办 / P0</span>
              <strong>
                {totalOpenTasks} / {totalP0}
              </strong>
            </div>
          </div>

          <section className="va-section">
            <h3 className="va-section-title">
              <Layers size={13} />
              按分区浏览项目
            </h3>
            <div className="va-zone-list">
              {ir.zones.map((zone) => {
                const items = ir.nodes.filter((n) => n.zoneId === zone.id);
                return (
                  <div key={zone.id} className="va-zone-group">
                    <div className="va-zone-head">
                      <span className="va-zone-dot" style={{ background: zone.color }} />
                      <strong>{zone.shortName}</strong>
                      <small>{items.length} 项</small>
                    </div>
                    <div className="va-zone-items">
                      {items.map((node) => (
                        <button
                          key={node.id}
                          type="button"
                          className="va-node-pill"
                          onClick={() => onFocusNode(node.id)}
                        >
                          <span className="va-node-pill-name">{node.shortTitle}</span>
                          <span className="va-node-pill-tag">{STATUS_LABELS[node.status].label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </aside>
    );
  }

  const zone = zoneById.get(selectedNode.zoneId);
  const statusMeta = STATUS_LABELS[selectedNode.status];
  const prioMeta = PRIORITY_LABELS[selectedNode.priority];
  const riskMeta = getRiskBadge(selectedNode.riskScore);
  const openTasks = selectedNode.tasks.filter((t) => !t.done);
  const doneTasks = selectedNode.tasks.filter((t) => t.done);

  return (
    <aside className="va-inspector" aria-label={`项目详情：${selectedNode.title}`}>
      <div className="va-inspector-scroll">
        <div className="va-inspector-top-row">
          <div>
            <span className="va-inspector-kicker" style={{ color: zone?.accentColor }}>
              {zone ? zone.name : selectedNode.zoneId}
            </span>
            <h2 className="va-inspector-title">{selectedNode.title}</h2>
          </div>
          <div className="va-inspector-top-actions">
            <button
              type="button"
              className="va-icon-btn"
              onClick={() => onSelectNode(null)}
              title="返回总览"
            >
              <Sparkles size={13} />
            </button>
            <button type="button" className="va-icon-btn" onClick={onClose} title="收起面板">
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="va-badge-row">
          <span className="va-badge" style={{ color: statusMeta.color, background: statusMeta.bg }}>
            {statusMeta.label}
          </span>
          <span className="va-badge" style={{ color: prioMeta.color }}>
            优先级 {prioMeta.label}
          </span>
          <span className="va-badge" style={{ color: riskMeta.color }}>
            {riskMeta.label}
          </span>
          {selectedNode.nodeArchetype && (
            <span className="va-badge">{ARCHETYPE_LABELS[selectedNode.nodeArchetype]}</span>
          )}
        </div>

        {mode === 'skilltree' && (
          <SkillMarker node={selectedNode} onSetSkillLit={onSetSkillLit} />
        )}

        <section className="va-section">
          <p className="va-lead">{selectedNode.briefIntro}</p>
          {selectedNode.quickUsage && (
            <div className="va-callout">
              <span>快速用法</span>
              <p>{selectedNode.quickUsage}</p>
            </div>
          )}
          {selectedNode.nextAction && (
            <div className="va-callout va-callout-accent">
              <span>下一步动作</span>
              <p>{selectedNode.nextAction}</p>
            </div>
          )}
        </section>

        {selectedNode.tags && selectedNode.tags.length > 0 && (
          <section className="va-section">
            <h3 className="va-section-title">
              <Tag size={13} />
              标签
            </h3>
            <div className="va-tag-wrap">
              {selectedNode.tags.map((tag) => (
                <span key={tag} className="va-tag">
                  #{tag}
                </span>
              ))}
            </div>
          </section>
        )}

        <section className="va-section">
          <h3 className="va-section-title">
            <FileText size={13} />
            关联文档 ({selectedNode.relatedFiles.length})
          </h3>
          <div className="va-file-list">
            {selectedNode.relatedFiles.map((file) => (
              <button
                key={file.path}
                type="button"
                className="va-file-btn"
                onClick={() => onOpenFile(file.path)}
              >
                <FolderOpen size={13} />
                <span className="va-file-label">{file.label}</span>
                <em className="va-file-role">{ROLE_LABEL[file.role] ?? '文档'}</em>
              </button>
            ))}
          </div>
        </section>

        {selectedNode.webLinks.length > 0 && (
          <section className="va-section">
            <h3 className="va-section-title">
              <ExternalLink size={13} />
              示例入口链接
            </h3>
            <div className="va-link-list">
              {selectedNode.webLinks.map((link) => (
                <button
                  key={link.url}
                  type="button"
                  className="va-link-btn"
                  onClick={() => onOpenExternal(link.url)}
                >
                  <span>{link.label}</span>
                  <small>{link.url}</small>
                </button>
              ))}
            </div>
          </section>
        )}

        {(relations.upstream.length > 0 || relations.downstream.length > 0) && (
          <section className="va-section">
            <h3 className="va-section-title">上下游依赖雷达</h3>
            {relations.upstream.length > 0 && (
              <div className="va-rel-group">
                <span className="va-rel-heading">
                  <ArrowDownLeft size={12} /> 上游输入 ({relations.upstream.length})
                </span>
                <div className="va-rel-list">
                  {relations.upstream.map((item) => (
                    <button
                      key={item.node.id}
                      type="button"
                      className="va-rel-btn"
                      onClick={() => onFocusNode(item.node.id)}
                    >
                      <span>{item.node.shortTitle}</span>
                      <small>{item.label}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {relations.downstream.length > 0 && (
              <div className="va-rel-group">
                <span className="va-rel-heading">
                  <ArrowUpRight size={12} /> 下游输出 ({relations.downstream.length})
                </span>
                <div className="va-rel-list">
                  {relations.downstream.map((item) => (
                    <button
                      key={item.node.id}
                      type="button"
                      className="va-rel-btn"
                      onClick={() => onFocusNode(item.node.id)}
                    >
                      <span>{item.node.shortTitle}</span>
                      <small>{item.label}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {selectedNode.tasks.length > 0 && (
          <section className="va-section">
            <h3 className="va-section-title">
              待办事项 ({openTasks.length} 未完成 / {doneTasks.length} 已完成)
            </h3>
            <div className="va-task-list">
              {selectedNode.tasks.map((task, idx) => (
                <button
                  key={`${task.filePath}-${idx}`}
                  type="button"
                  className="va-task-item"
                  data-done={task.done ? 'true' : 'false'}
                  onClick={() => onOpenFile(task.filePath, task.line)}
                >
                  {task.done ? (
                    <CheckCircle2 size={14} className="va-task-icon-done" />
                  ) : (
                    <Circle size={14} className="va-task-icon-open" />
                  )}
                  <span className="va-task-text">{task.text}</span>
                  {task.priority !== 'none' && (
                    <em
                      className="va-task-prio"
                      style={{ color: PRIORITY_LABELS[task.priority].color }}
                    >
                      {task.priority}
                    </em>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        <footer className="va-inspector-meta">
          <span>入口：{selectedNode.entryFile}</span>
          <span>
            更新于 {selectedNode.updatedAt} · {selectedNode.wordCount} 字
          </span>
        </footer>
      </div>
    </aside>
  );
};
