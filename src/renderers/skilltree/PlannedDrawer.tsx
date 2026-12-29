import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Circle, Compass, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import type { AtlasZone, VaultMapIR } from '../../types/atlas';
import type { FrontierNodeSpec, FrontierTier } from '../../core/skillGrowth';

export interface PlannedFormInput {
  zoneId: string;
  tier: FrontierTier;
  label: string;
  title: string;
  short: string;
  gain: string;
  unlockTags: string[];
  nextStep: string;
  prereqIds: string[];
}

export function PlannedInspector({
  ir,
  spec,
  isQueued,
  onToggleQueue,
  onFocusNode,
  onEdit,
  onDelete,
  onClose,
}: {
  ir: VaultMapIR;
  spec: FrontierNodeSpec;
  isQueued: boolean;
  onToggleQueue: () => void;
  onFocusNode: (id: string) => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onClose: () => void;
}) {
  const zone = ir.zones.find((z) => z.id === spec.zoneId);
  const nodeById = new Map(ir.nodes.map((n) => [n.id, n]));
  const prereqs = spec.prereqIds
    .map((id) => nodeById.get(id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n));
  const litCount = prereqs.filter((n) => n.skillLit).length;

  return (
    <aside className={`sk-planned-drawer is-${spec.tier}`} aria-label="规划节点详情">
      <div className="sk-planned-scroll">
        <div className="sk-planned-top">
          <div className="sk-planned-badges">
            {zone && <span className="sk-planned-domain-badge">{zone.name}</span>}
            <span className={`sk-planned-source-badge${spec.source === 'custom' ? ' is-custom' : ''}`}>
              {spec.tier === 'apex'
                ? '愿景星殿'
                : spec.tier === 'fusion'
                  ? '跨域融合'
                  : spec.source === 'custom'
                    ? '自定规划'
                    : '分支演进'}
            </span>
          </div>
          <button type="button" className="sk-planned-close" onClick={onClose} title="关闭抽屉">
            <X size={14} />
          </button>
        </div>

        <div className="sk-planned-head">
          <h2 className="sk-planned-title">{spec.title}</h2>
          <div className="sk-planned-sub">
            <span className="sk-planned-short-chip">{spec.label}</span>
            <span>{spec.short}</span>
          </div>
        </div>

        <div className="sk-planned-actions-row">
          <button type="button" className="sk-queue-btn" aria-pressed={isQueued} onClick={onToggleQueue}>
            <Sparkles size={13} />
            {isQueued ? '已在研究队列' : '加入研究队列'}
          </button>
          {spec.source === 'custom' && onEdit && (
            <button type="button" className="sk-planned-edit-btn" onClick={onEdit}>
              <Pencil size={13} />
              编辑
            </button>
          )}
        </div>

        <section className="sk-planned-section">
          <h3>
            <Compass size={14} />
            解锁后获得的能力
          </h3>
          <p className="sk-planned-gain">{spec.gain}</p>
          <div className="sk-unlock-tags">
            {spec.unlockTags.map((tag) => (
              <span key={tag} className="sk-unlock-pill is-future">
                {tag}
              </span>
            ))}
          </div>
        </section>

        {prereqs.length > 0 && (
          <section className="sk-planned-section">
            <div className="sk-planned-prereq-box">
              <div className="sk-planned-prereq-head">
                <h3>前置能力进度</h3>
                <span className={`sk-gap-pill${litCount >= prereqs.length ? ' is-ready' : ''}`}>
                  {litCount} / {prereqs.length} 已亮
                </span>
              </div>
              <div className="sk-planned-prereq-list" style={{ marginTop: 8 }}>
                {prereqs.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    className={`sk-planned-prereq-item${n.skillLit ? ' is-lit' : ''}`}
                    onClick={() => onFocusNode(n.id)}
                  >
                    <span className="sk-prereq-status">
                      {n.skillLit ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                    </span>
                    <span className="sk-prereq-info">
                      <strong>{n.title}</strong>
                      <small>{n.skillLit ? '已点亮' : '未点亮 · 点击聚焦'}</small>
                    </span>
                    <ArrowUpRight size={13} className="sk-prereq-arrow" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="sk-planned-section">
          <h3>下一步验证动作</h3>
          <p className="sk-planned-next">{spec.nextStep}</p>
        </section>

        {spec.source === 'custom' && onDelete && (
          <div className="sk-planned-danger-zone">
            <button type="button" className="sk-planned-delete-btn" onClick={onDelete}>
              <Trash2 size={13} />
              删除该自定义规划
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

export function PlannedCreatorModal({
  zones,
  editing,
  onSave,
  onClose,
}: {
  zones: AtlasZone[];
  editing?: FrontierNodeSpec | null;
  onSave: (input: PlannedFormInput, editingId?: string) => void;
  onClose: () => void;
}) {
  const [zoneId, setZoneId] = useState(editing?.zoneId || zones[0]?.id || '');
  const [tier, setTier] = useState<FrontierTier>(editing?.tier || 'branch');
  const [label, setLabel] = useState(editing?.label || '');
  const [title, setTitle] = useState(editing?.title || '');
  const [gain, setGain] = useState(editing?.gain || '');
  const [nextStep, setNextStep] = useState(editing?.nextStep || '');
  const [tagsText, setTagsText] = useState((editing?.unlockTags || ['系统深化', '自动化']).join('、'));
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('请填写 2~8 字节点短名');
      return;
    }
    const tags = tagsText
      .split(/[,，、\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 3);
    onSave(
      {
        zoneId,
        tier,
        label: label.trim(),
        title: (title || label).trim(),
        short: (gain || label).trim().slice(0, 14),
        gain: (gain || `推进「${label.trim()}」相关模块建设与自动化回归。`).trim(),
        unlockTags: tags.length ? tags : ['自定义规划'],
        nextStep: (nextStep || `在 ${zones.find((z) => z.id === zoneId)?.name || '目标大区'} 建立首个可验证样例。`).trim(),
        prereqIds: editing?.prereqIds || [],
      },
      editing?.id,
    );
  };

  return (
    <div
      className="sk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="自定义技能规划节点"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sk-modal">
        <div className="sk-modal-head">
          <h2>
            <Plus size={16} />
            {editing ? '编辑自定义规划节点' : '新增技能演进规划'}
          </h2>
          <button type="button" className="sk-planned-close" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
        <form className="sk-modal-form" onSubmit={handleSubmit}>
          <div className="sk-form-grid-2">
            <label className="sk-form-row">
              <span>归属大区</span>
              <select value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="sk-form-row">
              <span>规划层级</span>
              <select value={tier} onChange={(e) => setTier(e.target.value as FrontierTier)}>
                <option value="branch">分支演进节点</option>
                <option value="fusion">跨域融合里程碑</option>
                <option value="apex">外环愿景星殿</option>
              </select>
            </label>
          </div>
          <div className="sk-form-grid-2">
            <label className="sk-form-row">
              <span>短名（图内显示）*</span>
              <input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="如：分布式压测" maxLength={12} />
            </label>
            <label className="sk-form-row">
              <span>完整名称</span>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="如：多节点端到端性能压测体系" maxLength={40} />
            </label>
          </div>
          <label className="sk-form-row">
            <span>解锁后获得什么</span>
            <textarea rows={2} value={gain} onChange={(e) => setGain(e.target.value)} placeholder="描述达成后的能力复利..." />
          </label>
          <label className="sk-form-row">
            <span>能力标签（逗号或顿号分隔）</span>
            <input type="text" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
          </label>
          <label className="sk-form-row">
            <span>下一步行动</span>
            <input type="text" value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="具体可验证的第一步" />
          </label>
          {error && <p className="sk-form-error">{error}</p>}
          <div className="sk-modal-foot">
            <span className="sk-modal-tip">仅保存在本地浏览器，不改动示例笔记文件</span>
            <div className="sk-modal-btns">
              <button type="button" onClick={onClose}>
                取消
              </button>
              <button type="submit" className="is-primary">
                保存规划
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
