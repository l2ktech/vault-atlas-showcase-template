import React from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Compass,
  GitBranch,
  Layers,
  Maximize2,
  Minimize2,
  Network,
  PanelRight,
  Search,
  Sparkles,
} from 'lucide-react';
import type { ViewMode } from '../types/atlas';

export interface TopCommandBarProps {
  title: string;
  vaultName: string;
  mode: ViewMode;
  nodeCount: number;
  islandCount: number;
  litCount: number;
  alertCount: number;
  inspectorOpen: boolean;
  fullscreen: boolean;
  onModeChange: (mode: ViewMode) => void;
  onOpenSearch: () => void;
  onToggleInspector: () => void;
  onToggleFullscreen: () => void;
}

const MODE_ITEMS: ReadonlyArray<{
  id: ViewMode;
  label: string;
  shortLabel: string;
  hint: string;
  icon: typeof Building2;
}> = [
  { id: 'codecity', label: '3D 立体城市', shortLabel: '城市', hint: '6 座浮岛与 3D 建筑群', icon: Building2 },
  { id: 'skilltree', label: '星穹技能树', shortLabel: '星穹', hint: '水墨暗金技能树与愿景星轨', icon: Sparkles },
  { id: 'topology', label: '分层拓扑', shortLabel: '拓扑', hint: '岛屿 → 网关 → 项目 → 链路追踪', icon: Network },
  { id: 'isoflow', label: '等距架构', shortLabel: '等距', hint: '2.5D 等距跨区引用地图', icon: Layers },
  { id: 'flow', label: '数据流向', shortLabel: '流向', hint: '上下游链路与数据管线', icon: GitBranch },
  { id: 'alerts', label: '关注清单', shortLabel: '关注', hint: 'P0 任务与试跑节点聚焦', icon: AlertTriangle },
];

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  title,
  vaultName,
  mode,
  nodeCount,
  islandCount,
  litCount,
  alertCount,
  inspectorOpen,
  fullscreen,
  onModeChange,
  onOpenSearch,
  onToggleInspector,
  onToggleFullscreen,
}) => {
  return (
    <header className="atlas-head" role="banner">
      <div className="atlas-brand">
        <span className="atlas-brand-mark" aria-hidden="true">
          <Compass size={16} />
        </span>
        <div className="atlas-brand-text">
          <h1>{title}</h1>
          <span className="atlas-brand-sub">
            {vaultName} · {islandCount} 浮岛 · {nodeCount} 项目 · {litCount} 已点亮
          </span>
        </div>
      </div>

      <nav className="atlas-mode-tabs" aria-label="视图切换">
        {MODE_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className="atlas-mode-btn"
              data-active={active ? 'true' : 'false'}
              title={item.hint}
              onClick={() => onModeChange(item.id)}
            >
              <Icon size={14} />
              <span className="atlas-mode-full">{item.label}</span>
              <span className="atlas-mode-short">{item.shortLabel}</span>
              {item.id === 'alerts' && alertCount > 0 && (
                <em className="atlas-mode-badge">{alertCount}</em>
              )}
            </button>
          );
        })}
      </nav>

      <div className="atlas-head-actions">
        <button
          type="button"
          className="atlas-cmd-btn atlas-search-trigger"
          onClick={onOpenSearch}
          title="全局检索项目、标签与任务 (⌘K)"
        >
          <Search size={13} />
          <span>检索</span>
          <kbd>⌘K</kbd>
        </button>

        {mode !== 'codecity' && mode !== 'topology' && (
          <button
            type="button"
            className="atlas-cmd-btn"
            data-active={inspectorOpen ? 'true' : 'false'}
            onClick={onToggleInspector}
            title={inspectorOpen ? '收起右侧详情面板' : '展开右侧详情面板'}
          >
            <PanelRight size={14} />
            <span className="atlas-cmd-label">{mode === 'skilltree' ? '星谱' : '详情'}</span>
          </button>
        )}

        <button
          type="button"
          className="atlas-cmd-btn atlas-icon-only"
          onClick={onToggleFullscreen}
          title={fullscreen ? '退出全屏' : '全屏沉浸浏览'}
          aria-label={fullscreen ? '退出全屏' : '全屏沉浸浏览'}
        >
          {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>

        <span className="atlas-demo-pill" title="100% 静态示例数据，无后端依赖">
          <Activity size={12} />
          Demo
        </span>
      </div>
    </header>
  );
};
