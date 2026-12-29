import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AtlasBundle, AtlasNode, ViewMode } from '../types/atlas';
import { createEmptyLayoutOverrides } from '../types/atlas';
import { AtlasSyncBus } from '../core/syncBus';
import { SkillTreeRenderer } from '../renderers/skilltree';
import { TopologyView } from '../renderers/topology';
import { IsoMap } from '../renderers/isoflow';
import { TopCommandBar } from './TopCommandBar';
import { ActionInspector } from './ActionInspector';
import { SearchModal } from './SearchModal';
import { AlertMap, FlowMap } from './Signals';
import { resolveActiveTheme } from './themeTokens';

const LazyCityRenderer = React.lazy(() =>
  import('../renderers/city').then((mod) => ({ default: mod.CityRenderer })),
);

export interface AtlasShellProps {
  bundle: AtlasBundle;
  mode: ViewMode;
  selectedNodeId: string | null;
  onModeChange: (mode: ViewMode) => void;
  onSelectNode: (nodeId: string | null) => void;
  onOpenFile: (filePath: string, line?: number) => void;
  onOpenExternal: (url: string) => void;
  onSetSkillLit: (node: AtlasNode, lit: boolean) => void;
}

export const AtlasShell: React.FC<AtlasShellProps> = ({
  bundle,
  mode,
  selectedNodeId,
  onModeChange,
  onSelectNode,
  onOpenFile,
  onOpenExternal,
  onSetSkillLit,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const syncBus = useMemo(() => new AtlasSyncBus(), []);
  const layoutOverrides = useMemo(() => createEmptyLayoutOverrides(), []);

  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(
    () => mode !== 'codecity' && mode !== 'topology' && mode !== 'skilltree',
  );
  const [fullscreen, setFullscreen] = useState(false);

  const selectedNode = useMemo(
    () => (selectedNodeId ? bundle.ir.nodes.find((n) => n.id === selectedNodeId) ?? null : null),
    [bundle.ir.nodes, selectedNodeId],
  );

  const litCount = useMemo(
    () => bundle.ir.nodes.filter((n) => n.skillLit).length,
    [bundle.ir.nodes],
  );

  const alertCount = useMemo(
    () =>
      bundle.ir.nodes.filter(
        (n) => n.status === 'p0' || n.status === 'dry_run' || n.p0TaskCount > 0,
      ).length,
    [bundle.ir.nodes],
  );

  // 切换视图时合理设置右侧抽屉状态：3D 城市和拓扑自带独立侧栏，技能树默认沉浸展开
  useEffect(() => {
    if (mode === 'codecity' || mode === 'topology') {
      setInspectorOpen(false);
    } else if (mode === 'skilltree') {
      setInspectorOpen(Boolean(selectedNodeId));
    } else {
      setInspectorOpen(true);
    }
  }, [mode]);

  // ⌘K / Ctrl+K 全局检索快捷键
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 全屏状态监听
  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      onSelectNode(nodeId);
      if (mode !== 'codecity' && mode !== 'topology') {
        setInspectorOpen(true);
      }
      syncBus.emit('focus-node', { nodeId, source: 'shell' });
    },
    [mode, onSelectNode, syncBus],
  );

  const handleSelectFromRenderer = useCallback(
    (nodeId: string | null) => {
      onSelectNode(nodeId);
      if (nodeId && mode !== 'codecity' && mode !== 'topology') {
        setInspectorOpen(true);
      }
    },
    [mode, onSelectNode],
  );

  const activeTheme = resolveActiveTheme(mode);

  const sharedRendererProps = {
    ir: bundle.ir,
    theme: activeTheme,
    selectedNodeId,
    hoveredNodeId,
    activeIntentId: null,
    activeZoneId: null,
    layoutOverrides,
    syncBus,
    onSelectNode: handleSelectFromRenderer,
    onHoverNode: setHoveredNodeId,
    onOpenFile,
    onOpenExternal,
  };

  return (
    <div ref={rootRef} className="vault-atlas-root atlas-root" data-theme={activeTheme} data-mode={mode}>
      <TopCommandBar
        title={bundle.atlasTitle}
        vaultName={bundle.vaultName}
        mode={mode}
        nodeCount={bundle.ir.nodes.length}
        islandCount={bundle.city.islands.length}
        litCount={litCount}
        alertCount={alertCount}
        inspectorOpen={inspectorOpen}
        fullscreen={fullscreen}
        onModeChange={onModeChange}
        onOpenSearch={() => setSearchOpen(true)}
        onToggleInspector={() => setInspectorOpen((prev) => !prev)}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <main className="atlas-body">
        <div className="atlas-stage">
          {mode === 'codecity' && (
            <Suspense
              fallback={
                <div className="atlas-loading">
                  <span>正在初始化 3D 浮岛城市渲染管线…</span>
                </div>
              }
            >
              <LazyCityRenderer
                snapshot={bundle.city}
                selectedNodeId={selectedNodeId}
                syncBus={syncBus}
                onSelectProject={onSelectNode}
                onOpenFile={onOpenFile}
              />
            </Suspense>
          )}

          {mode === 'skilltree' && (
            <SkillTreeRenderer
              {...sharedRendererProps}
              theme="wukong"
              panelOpen={inspectorOpen}
              onLightsChange={(open) => {
                if (open) onSelectNode(null);
                setInspectorOpen(open);
              }}
            />
          )}

          {mode === 'topology' && (
            <TopologyView
              graph={bundle.topology}
              onSelectProject={(projectId) => {
                onSelectNode(projectId);
              }}
            />
          )}

          {mode === 'isoflow' && <IsoMap {...sharedRendererProps} />}
          {mode === 'flow' && <FlowMap {...sharedRendererProps} />}
          {mode === 'alerts' && <AlertMap {...sharedRendererProps} />}
        </div>

        {inspectorOpen && mode !== 'codecity' && mode !== 'topology' && (
          <ActionInspector
            ir={bundle.ir}
            mode={mode}
            selectedNode={selectedNode}
            onSelectNode={onSelectNode}
            onFocusNode={handleFocusNode}
            onOpenFile={onOpenFile}
            onOpenExternal={onOpenExternal}
            onSetSkillLit={onSetSkillLit}
            onClose={() => setInspectorOpen(false)}
          />
        )}
      </main>

      <footer className="atlas-foot">
        <span>
          L2K Vault Atlas · by Eric (L2K) ·{' '}
          <a href="https://learn.l2k.tech/demos/atlas/" target="_blank" rel="noopener noreferrer">
            learn.l2k.tech
          </a>{' '}
          · Apache-2.0
        </span>
        <span>
          {bundle.city.islands.length} 浮岛 · {bundle.city.sites.length} 建筑 ·{' '}
          {bundle.ir.zones.length} 知识域 · {bundle.ir.nodes.length} 项目节点 ·{' '}
          {bundle.topology.nodes.length} 拓扑节点
        </span>
      </footer>

      <SearchModal
        open={searchOpen}
        ir={bundle.ir}
        onSelect={handleFocusNode}
        onClose={() => setSearchOpen(false)}
      />
    </div>
  );
};
