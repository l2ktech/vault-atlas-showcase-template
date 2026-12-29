import React from 'react';
import { Flame, Sparkles, X } from 'lucide-react';
import type { AtlasNode, VaultMapIR } from '../../types/atlas';
import { buildSkillTree } from '../../core/skillIndex';

export function SkillMarker({
  node,
  onSetSkillLit,
}: {
  node: AtlasNode;
  onSetSkillLit?: (node: AtlasNode, lit: boolean) => void;
}) {
  const lit = Boolean(node.skillLit);
  return (
    <div className="sk-marker">
      <div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Flame size={14} />
          星穹点亮状态
        </span>
        <strong>{lit ? '已点亮' : '待点亮'}</strong>
      </div>
      {onSetSkillLit && (
        <button type="button" onClick={() => onSetSkillLit(node, !lit)}>
          <Sparkles size={14} />
          {lit ? '取消点亮（本地状态）' : '点亮此技能节点'}
        </button>
      )}
      <p>点击即可在本地浏览器即时切换点亮状态，驱动星轨与愿景星殿进度。</p>
    </div>
  );
}

export function LitIndex({
  ir,
  onFocus,
  onClose,
}: {
  ir: VaultMapIR;
  onFocus: (nodeId: string) => void;
  onClose: () => void;
}) {
  const tree = buildSkillTree(ir);
  const litCount = ir.nodes.filter((n) => n.skillLit).length;

  return (
    <aside className="va-inspector sk-index" aria-label="技能总谱点亮清单">
      <div className="va-inspector-scroll">
        <div className="va-inspector-top-row">
          <div>
            <span className="va-inspector-kicker">SKILL CONSTELLATION</span>
            <h2 className="va-inspector-title">技能点亮总览</h2>
          </div>
          <button type="button" className="va-icon-btn" onClick={onClose} title="关闭面板">
            <X size={14} />
          </button>
        </div>

        <p>
          当前已点亮 <strong>{litCount}</strong> / {ir.nodes.length} 项核心技能。点击任意节点可在画布聚焦并查看组合路径。
        </p>

        {tree.map((d) => (
          <section key={d.id}>
            <h3>
              <span>{d.short}</span>
              <small>
                {d.lit} / {d.count}
              </small>
            </h3>
            {d.groups.flatMap((g) => g.leaves).map((leaf) => (
              <button
                key={leaf.id}
                type="button"
                data-lit={String(leaf.lit)}
                onClick={() => onFocus(leaf.id)}
              >
                <Flame size={13} style={{ color: leaf.lit ? '#ffd36b' : '#6f7e8a' }} />
                <span>{leaf.name}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </aside>
  );
}
