import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import type { AtlasNode, VaultMapIR } from '../types/atlas';
import { STATUS_LABELS } from './themeTokens';

export interface SearchModalProps {
  open: boolean;
  ir: VaultMapIR;
  onSelect: (nodeId: string) => void;
  onClose: () => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ open, ir, onSelect, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const zoneMap = useMemo(() => new Map(ir.zones.map((z) => [z.id, z])), [ir.zones]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ir.nodes.slice(0, 12);

    const scored: { node: AtlasNode; score: number }[] = [];
    for (const node of ir.nodes) {
      const hay = [
        node.title,
        node.shortTitle,
        node.skillName ?? '',
        node.briefIntro,
        node.quickUsage,
        node.nextAction,
        ...(node.tags ?? []),
        ...node.tasks.map((t) => t.text),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) continue;
      let score = 1;
      if (node.title.toLowerCase().includes(q) || node.shortTitle.toLowerCase().includes(q)) {
        score += 5;
      }
      if ((node.tags ?? []).some((t) => t.toLowerCase().includes(q))) score += 3;
      if (node.priority === 'P0') score += 1;
      scored.push({ node, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 14).map((s) => s.node);
  }, [ir.nodes, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setActiveIndex((idx) => (results.length ? Math.min(idx, results.length - 1) : 0));
  }, [results.length]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (results.length ? (idx + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) => (results.length ? (idx - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      onSelect(results[activeIndex].id);
      onClose();
    }
  };

  return (
    <div className="va-search-backdrop" role="dialog" aria-modal="true" aria-label="全局项目检索" onClick={onClose}>
      <div className="va-search-dialog" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="va-search-input-row">
          <Search size={16} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索项目名、技能名、标签、待办任务…"
          />
          <button type="button" className="va-icon-btn" onClick={onClose} aria-label="关闭搜索">
            <X size={14} />
          </button>
        </div>

        <div className="va-search-results">
          {results.length === 0 ? (
            <div className="va-search-empty">未找到匹配「{query}」的项目节点</div>
          ) : (
            results.map((node, index) => {
              const zone = zoneMap.get(node.zoneId);
              const status = STATUS_LABELS[node.status];
              return (
                <button
                  key={node.id}
                  type="button"
                  className="va-search-item"
                  data-active={index === activeIndex ? 'true' : 'false'}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => {
                    onSelect(node.id);
                    onClose();
                  }}
                >
                  <div className="va-search-item-main">
                    <strong>{node.title}</strong>
                    <span>{node.briefIntro}</span>
                  </div>
                  <div className="va-search-item-meta">
                    <em style={{ color: zone?.accentColor }}>{zone?.shortName}</em>
                    <span style={{ color: status.color }}>{status.label}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="va-search-foot">
          <span>↑↓ 选择</span>
          <span>
            <CornerDownLeft size={11} /> 聚焦定位
          </span>
          <span>ESC 关闭</span>
        </div>
      </div>
    </div>
  );
};
