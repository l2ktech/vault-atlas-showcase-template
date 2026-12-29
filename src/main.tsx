import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import rawBundle from '../examples/demo-bundle.json';
import { normalizeView, type AtlasBundle, type AtlasNode, type ViewMode } from './types/atlas';
import { AtlasShell } from './shell';
import './styles/styles.css';

const LIT_STORAGE_KEY = 'vault-atlas-showcase:skill-lit:v1';

function readInitialMode(): ViewMode {
  const params = new URLSearchParams(window.location.search);
  return normalizeView(params.get('mode'));
}

function readInitialSelect(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('select') || null;
}

function readLitOverrides(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(LIT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

const ShowcaseApp: React.FC = () => {
  const baseBundle = rawBundle as unknown as AtlasBundle;
  const [mode, setMode] = useState<ViewMode>(readInitialMode);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(readInitialSelect);
  const [litOverrides, setLitOverrides] = useState<Record<string, boolean>>(readLitOverrides);
  const [toast, setToast] = useState<string | null>(null);

  // 将本地浏览器中的手动点亮覆写应用到静态快照，实现零后端交互演示
  const bundle = useMemo<AtlasBundle>(() => {
    const nodes = baseBundle.ir.nodes.map((node) =>
      Object.prototype.hasOwnProperty.call(litOverrides, node.id)
        ? { ...node, skillLit: litOverrides[node.id] }
        : node,
    );
    return {
      ...baseBundle,
      ir: {
        ...baseBundle.ir,
        nodes,
      },
    };
  }, [baseBundle, litOverrides]);

  // 同步 URL 查询参数，便于分享或直达特定视图
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('mode', mode);
    if (selectedNodeId) params.set('select', selectedNodeId);
    else params.delete('select');
    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', nextUrl);
  }, [mode, selectedNodeId]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleSetSkillLit = useCallback((node: AtlasNode, lit: boolean) => {
    setLitOverrides((prev) => {
      const next = { ...prev, [node.id]: lit };
      try {
        window.localStorage.setItem(LIT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // 忽略无痕模式下的 localStorage 限制
      }
      return next;
    });
    setToast(`${lit ? '已点亮' : '已取消点亮'}技能节点：${node.skillName || node.shortTitle}`);
  }, []);

  const handleOpenFile = useCallback((filePath: string, line?: number) => {
    const suffix = line ? `:${line}` : '';
    setToast(`示例库文档路径：examples/demo-vault/${filePath}${suffix}（可在 Obsidian 中直接打开示例库）`);
  }, []);

  const handleOpenExternal = useCallback((url: string) => {
    if (/^https?:\/\//i.test(url)) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      setToast(`示例链接：${url}`);
    }
  }, []);

  return (
    <>
      <AtlasShell
        bundle={bundle}
        mode={mode}
        selectedNodeId={selectedNodeId}
        onModeChange={setMode}
        onSelectNode={setSelectedNodeId}
        onOpenFile={handleOpenFile}
        onOpenExternal={handleOpenExternal}
        onSetSkillLit={handleSetSkillLit}
      />
      {toast && (
        <div className="atlas-toast" role="status" aria-live="polite">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="关闭提示">
            ×
          </button>
        </div>
      )}
    </>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <ShowcaseApp />
    </React.StrictMode>,
  );
}
