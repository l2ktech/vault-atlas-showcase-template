import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  Flame,
  GitFork,
  Minus,
  Plus,
  Scan,
  Sparkles,
  Waypoints,
  X,
} from 'lucide-react';
import type { SkillTreeRendererProps } from '../../types/atlas';
import { buildSkillTree } from '../../core/skillIndex';
import {
  buildGrowth,
  buildLifePaths,
  listGoalPlans,
  type FrontierNodeSpec,
} from '../../core/skillGrowth';
import {
  useFogDiscovery,
  useLitPreview,
  usePlannedNodes,
  useStudyQueue,
} from '../../core/skillPlanned';
import { fanSkillLayout } from './fanLayout';
import { Navigator, buildPartnerArcs, type PartnerArcInput } from './Navigator';
import { PlannedCreatorModal, PlannedInspector, type PlannedFormInput } from './PlannedDrawer';
import {
  locate,
  resolveSkillLod,
  verticalSkillLayout,
  type Focus,
  type Placement,
  type SkillLod,
} from './skillLayout';
import { territorySkillLayout } from './territoryLayout';
import { AstrolabeBackdrop, ItemArt, Metal, Scenery, TerritoryBackdrop, type NodeCardData } from './TreeArt';
import { useStageSize, useTreeCamera } from './useTreeCamera';
import './skilltree.css';

const LAYOUT_LABELS = { territory: '分块', fan: '扇面', vertical: '纵树' } as const;
type LayoutStyle = keyof typeof LAYOUT_LABELS;
const NEXT_LAYOUT: Record<LayoutStyle, LayoutStyle> = {
  territory: 'fan',
  fan: 'vertical',
  vertical: 'territory',
};

export interface SkillTreeViewProps extends SkillTreeRendererProps {
  panelOpen?: boolean;
  onLightsChange?: (open: boolean) => void;
}

export const SkillTreeRenderer: React.FC<SkillTreeViewProps> = ({
  ir,
  selectedNodeId,
  activeZoneId,
  panelOpen = false,
  onSelectNode,
  onLodChange,
  syncBus,
}) => {
  const uid = 'sk' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const litPreview = useLitPreview(ir);
  const effectiveIr = litPreview.effectiveIr;

  const tree = useMemo(() => buildSkillTree(effectiveIr), [effectiveIr]);
  const planned = usePlannedNodes(effectiveIr);
  const { allFrontiers } = planned;
  const fog = useFogDiscovery(effectiveIr, allFrontiers);
  const lifePaths = useMemo(() => buildLifePaths(effectiveIr, allFrontiers), [effectiveIr, allFrontiers]);
  const lifePathById = useMemo(() => new Map(lifePaths.map((p) => [p.apexId, p])), [lifePaths]);
  const queue = useStudyQueue(effectiveIr);
  const goalPlans = useMemo(() => listGoalPlans(effectiveIr), [effectiveIr]);
  const growth = useMemo(
    () => new Map(effectiveIr.nodes.map((n) => [n.id, buildGrowth(effectiveIr, n.id)])),
    [effectiveIr],
  );
  const nodeById = useMemo(() => new Map(effectiveIr.nodes.map((n) => [n.id, n])), [effectiveIr]);
  const frontierById = useMemo(() => new Map(allFrontiers.map((f) => [f.id, f])), [allFrontiers]);

  const [layoutStyle, setLayoutStyle] = useState<LayoutStyle>('territory');
  const [focus, setFocus] = useState<Focus>(null);
  const [statusFilter, setStatusFilter] = useState<'' | 'lit' | 'unlit' | 'planned'>('');
  const [crossAll, setCrossAll] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [selectedFutureId, setSelectedFutureId] = useState<string | null>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [editingFuture, setEditingFuture] = useState<FrontierNodeSpec | null>(null);

  const view = useStageSize(stageRef, panelOpen || Boolean(selectedFutureId));

  const layout = useMemo(() => {
    if (layoutStyle === 'territory') return territorySkillLayout(tree, view, allFrontiers);
    if (layoutStyle === 'fan') return fanSkillLayout(tree, allFrontiers);
    return verticalSkillLayout(tree, allFrontiers);
  }, [layoutStyle, tree, view, allFrontiers]);

  const chosen = useMemo(
    () => (selectedNodeId ? layout.items.find((p) => p.leaf?.id === selectedNodeId) : undefined),
    [layout.items, selectedNodeId],
  );
  const chosenFuture = useMemo(
    () => (selectedFutureId ? layout.items.find((p) => p.future?.id === selectedFutureId) : undefined),
    [layout.items, selectedFutureId],
  );
  const selectedFuture = chosenFuture?.future;
  const activeLifePath = lifePathById.get(selectedPlanId ?? '');
  const selectedGoalPlan = selectedPlanId ? goalPlans.find((gp) => gp.id === selectedPlanId) : undefined;

  // Build luminous constellation arcs
  const arcSpec = useMemo(() => {
    const pairs: PartnerArcInput[] = [];
    const highlightIds = new Set<string>();

    if (activeLifePath) {
      for (const id of activeLifePath.allIds) highlightIds.add(id);
      for (const to of activeLifePath.allIds) {
        for (const from of frontierById.get(to)?.prereqIds ?? []) {
          if (highlightIds.has(from)) pairs.push({ from, to, kind: 'apex' });
        }
      }
      return { pairs, highlightIds };
    }

    if (selectedFuture) {
      highlightIds.add(selectedFuture.id);
      selectedFuture.prereqIds.forEach((pid, idx) => {
        highlightIds.add(pid);
        pairs.push({ from: pid, to: selectedFuture.id, kind: 'future', step: idx + 1 });
      });
      return { pairs, highlightIds };
    }

    if (selectedGoalPlan && selectedGoalPlan.steps.length > 1) {
      selectedGoalPlan.steps.forEach((s) => highlightIds.add(s.id));
      for (let i = 0; i < selectedGoalPlan.steps.length - 1; i++) {
        pairs.push({
          from: selectedGoalPlan.steps[i].id,
          to: selectedGoalPlan.steps[i + 1].id,
          kind: 'combo',
          label: `${i + 1}→${i + 2}`,
          step: i + 1,
        });
      }
      return { pairs, highlightIds };
    }

    if (selectedNodeId) {
      highlightIds.add(selectedNodeId);
      for (const e of effectiveIr.edges) {
        if (e.source !== selectedNodeId && e.target !== selectedNodeId) continue;
        const peer = e.source === selectedNodeId ? e.target : e.source;
        highlightIds.add(peer);
        pairs.push({ from: e.source, to: e.target, kind: e.kind === 'flow' ? 'combo' : 'cross', label: e.label });
        if (pairs.length >= 8) break;
      }
      return { pairs, highlightIds };
    }

    if (crossAll) {
      const seenPair = new Set<string>();
      for (const e of effectiveIr.edges) {
        if (e.kind !== 'flow') continue;
        const src = nodeById.get(e.source);
        const dst = nodeById.get(e.target);
        if (!src || !dst || src.zoneId === dst.zoneId) continue;
        const pairKey = [src.zoneId, dst.zoneId].sort().join('::');
        if (seenPair.has(pairKey)) continue;
        seenPair.add(pairKey);
        highlightIds.add(src.id);
        highlightIds.add(dst.id);
        pairs.push({ from: src.id, to: dst.id, kind: 'cross', label: e.label });
        if (pairs.length >= 8) break;
      }
    }

    return { pairs, highlightIds };
  }, [activeLifePath, selectedFuture, selectedGoalPlan, selectedNodeId, crossAll, effectiveIr.edges, frontierById, nodeById]);

  const arcs = useMemo(() => buildPartnerArcs(layout, arcSpec.pairs), [layout, arcSpec.pairs]);
  const partners = arcSpec.highlightIds;

  const {
    camera,
    baseScale,
    zoom,
    zoomToRatio,
    ratios,
    percent,
    dragging,
    moved,
    handlers,
    reset,
    frame,
    center,
  } = useTreeCamera(svgRef, layout, view, `${ir.vaultName}-${layoutStyle}`);

  const lod: SkillLod = resolveSkillLod(camera.scale, baseScale, layout.layoutStyle);

  useEffect(() => {
    onLodChange?.(lod);
  }, [lod, onLodChange]);

  useEffect(() => {
    return syncBus?.on('reset-camera', () => {
      setFocus(null);
      setStatusFilter('');
      setSelectedPlanId(null);
      setSelectedFutureId(null);
      reset();
    });
  }, [syncBus, reset]);

  useEffect(() => {
    if (activeZoneId) {
      setFocus({ zone: activeZoneId });
      setSelectedFutureId(null);
    }
  }, [activeZoneId]);

  useLayoutEffect(() => {
    if (chosenFuture) {
      frame([chosenFuture]);
      return;
    }
    if (chosen) {
      frame([chosen]);
      return;
    }
    if (focus) {
      const parts = layout.items.filter(
        (p) => p.domain?.id === focus.zone && (!focus.group || p.group?.name === focus.group),
      );
      if (parts.length) frame(parts);
    }
  }, [chosen, chosenFuture, focus, frame, layout.items]);

  const litCount = tree.reduce((sum, d) => sum + d.lit, 0);

  const cardByPlacementId = useMemo(() => {
    const map = new Map<string, NodeCardData>();
    for (const p of layout.items) {
      const base = {
        isFanLayout: layoutStyle === 'fan',
        isTerritoryLayout: layoutStyle === 'territory',
        accent: p.accent || p.domain?.accentColor,
      };
      if (p.kind === 'root') {
        map.set(p.id, {
          ...base,
          short: '',
          gain: '',
          unlockTags: [],
          totalLit: litCount,
          totalCount: effectiveIr.nodes.length,
          plannedCount: allFrontiers.length,
        });
      } else if (p.kind === 'leaf' && p.leaf) {
        const g = growth.get(p.leaf.id);
        map.set(p.id, {
          ...base,
          short: g?.short || p.leaf.name,
          gain: g?.gain || p.leaf.node?.briefIntro || '',
          unlockTags: g?.unlockTags || [],
          comboSteps: g?.steps || [],
          partnerCount: g?.partners.length || 0,
          nextStep: p.leaf.node?.nextAction || '',
          openTaskCount: p.leaf.node?.openTaskCount || 0,
        });
      } else if (p.future) {
        const f = p.future;
        const veiled = fog.isVeiled(f);
        const discoverable = fog.isDiscoverable(f);
        const prereqLitCount = f.prereqIds.filter((id) => Boolean(nodeById.get(id)?.skillLit)).length;
        map.set(p.id, {
          ...base,
          short: f.short,
          gain: f.gain,
          unlockTags: f.unlockTags,
          nextStep: f.nextStep,
          veiled,
          discoverable,
          mysteryHint: f.mysteryHint,
          lifeRealm: f.lifeRealm,
          prereqLitCount,
          prereqTotalCount: f.prereqIds.length,
        });
      }
    }
    return map;
  }, [layout.items, layoutStyle, litCount, effectiveIr.nodes.length, allFrontiers.length, growth, fog, nodeById]);

  const handleActivate = (p: Placement) => {
    if (moved.current) return;
    if (p.future) {
      if (fog.isVeiled(p.future)) fog.revealNode(p.future.id);
      if (selectedNodeId) onSelectNode(null);
      setSelectedFutureId(p.future.id);
      if (p.future.tier === 'apex') setSelectedPlanId(p.future.id);
      return;
    }
    if (p.leaf) {
      setSelectedFutureId(null);
      onSelectNode(p.leaf.id);
      syncBus?.emit('select-node', { nodeId: p.leaf.id, source: 'skilltree' });
      return;
    }
    if (p.domain) {
      setFocus({ zone: p.domain.id, group: p.group?.name });
    }
  };

  const handleLodSwitch = (targetLod: SkillLod) => {
    const anchor = chosen || chosenFuture;
    zoomToRatio(ratios[targetLod], targetLod === 'far' ? undefined : anchor ? { x: anchor.x, y: anchor.y } : undefined);
  };

  const handleTogglePreview = () => {
    if (!litPreview.previewActive) litPreview.seedDemoLights();
    else litPreview.clearPreview();
  };

  const handleSavePlanned = (input: PlannedFormInput, editingId?: string) => {
    const saved = editingId ? planned.updatePlanned(editingId, input) : planned.addPlanned(input);
    setCreatorOpen(false);
    setEditingFuture(null);
    if (saved) {
      if (selectedNodeId) onSelectNode(null);
      setSelectedFutureId(saved.id);
    }
  };

  const handleDeletePlanned = (id: string) => {
    planned.removePlanned(id);
    if (selectedFutureId === id) setSelectedFutureId(null);
  };

  const matchesItem = (p: Placement): boolean => {
    if (!statusFilter) return true;
    if (p.leaf) {
      if (statusFilter === 'lit') return p.leaf.lit;
      if (statusFilter === 'unlit') return !p.leaf.lit;
      if (statusFilter === 'planned') return queue.isQueued(p.leaf.id);
    }
    if (p.future) return statusFilter === 'planned';
    return true;
  };

  return (
    <div className="sk-tree">
      <div className="sk-controls">
        <div className="sk-breadcrumb">
          <button
            type="button"
            onClick={() => {
              setFocus(null);
              setSelectedFutureId(null);
              setSelectedPlanId(null);
              onSelectNode(null);
              reset();
            }}
          >
            <GitFork size={13} />
            全图星穹
          </button>
          <span className="sk-tally">
            {litCount}/{effectiveIr.nodes.length} 已点亮 · {allFrontiers.length} 规划
          </span>
        </div>

        <div className="sk-filter">
          <button
            type="button"
            title="切换排布形态：分块 / 扇面 / 纵树"
            onClick={() => setLayoutStyle((cur) => NEXT_LAYOUT[cur])}
          >
            <Compass size={13} />
            {LAYOUT_LABELS[layoutStyle]}
          </button>

          <select
            aria-label="状态筛选"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | 'lit' | 'unlit' | 'planned')}
          >
            <option value="">全部节点</option>
            <option value="lit">已点亮 ({litCount})</option>
            <option value="unlit">待点亮 ({effectiveIr.nodes.length - litCount})</option>
            <option value="planned">规划节点 ({allFrontiers.length})</option>
          </select>

          <select
            className="sk-plan-select"
            aria-label="选择组合路线"
            value={selectedPlanId || ''}
            onChange={(e) => {
              const val = e.target.value || null;
              setSelectedPlanId(val);
              if (val && lifePathById.has(val)) {
                setSelectedFutureId(val);
              }
            }}
          >
            <option value="">目标路线 / 星殿</option>
            {lifePaths.map((lp) => (
              <option key={lp.apexId} value={lp.apexId}>
                ★ {lp.label} ({lp.progressPct}%)
              </option>
            ))}
            {goalPlans.map((gp) => (
              <option key={gp.id} value={gp.id}>
                {gp.goal}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="sk-btn-cross"
            aria-pressed={crossAll}
            onClick={() => setCrossAll((v) => !v)}
          >
            <Waypoints size={13} />
            星轨
          </button>

          <button
            type="button"
            aria-pressed={fog.mode === 'reveal-all'}
            title="切换渐进迷雾 / 全部显露"
            onClick={() => fog.setFogMode(fog.mode === 'reveal-all' ? 'progressive' : 'reveal-all')}
          >
            <Eye size={13} />
            {fog.mode === 'reveal-all' ? '迷雾已开' : '显露迷雾'}
          </button>

          <button
            type="button"
            className="sk-btn-preview"
            aria-pressed={litPreview.previewActive}
            onClick={handleTogglePreview}
          >
            <Flame size={13} />
            {litPreview.previewActive ? '退出试看' : '试看点亮'}
          </button>

          <button
            type="button"
            className="sk-btn-add"
            onClick={() => {
              setEditingFuture(null);
              setCreatorOpen(true);
            }}
          >
            <Plus size={13} />
            新增规划
          </button>
        </div>

        <div className="sk-tools-right">
          <div className="sk-lod-pills" role="group" aria-label="三档语义缩放">
            {(['far', 'mid', 'near'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                aria-pressed={lod === tier}
                onClick={() => handleLodSwitch(tier)}
              >
                {tier === 'far' ? '全景' : tier === 'mid' ? '中景' : '详卡'}
              </button>
            ))}
          </div>

          <div className="sk-camera">
            <button type="button" title="缩小" onClick={() => zoom(0.8)}>
              <Minus size={13} />
            </button>
            <button type="button" title="重置全景" onClick={reset}>
              <Scan size={12} />
              {percent}%
            </button>
            <button type="button" title="放大" onClick={() => zoom(1.25)}>
              <Plus size={13} />
            </button>
          </div>

          <Navigator
            layout={layout}
            camera={camera}
            view={view}
            selected={chosen || chosenFuture}
            partners={partners}
            onMove={center}
          />
        </div>
      </div>

      {litPreview.previewActive && (
        <div className="sk-preview-banner">
          <span className="sk-preview-banner-text">
            <Sparkles size={14} />
            <strong>本地试看点亮模式</strong> · 仅在内存预览点亮效果，不会修改原始快照。
          </span>
          <div className="sk-preview-banner-actions">
            <button type="button" className="is-exit" onClick={() => litPreview.clearPreview()}>
              退出试看
            </button>
          </div>
        </div>
      )}

      {(selectedGoalPlan || activeLifePath) && (
        <div className="sk-ribbon">
          <span className="sk-ribbon-title">
            <Sparkles size={13} />
            {activeLifePath ? `愿景星殿：${activeLifePath.title}` : selectedGoalPlan?.goal}
          </span>
          <div>
            {(activeLifePath
              ? activeLifePath.leafIds.map((id) => ({
                  id,
                  label: locate(tree, id)?.leaf.label || id,
                  lit: Boolean(nodeById.get(id)?.skillLit),
                }))
              : selectedGoalPlan?.steps || []
            ).map((step) => (
              <button
                key={step.id}
                type="button"
                className={step.lit ? 'is-lit-step' : ''}
                onClick={() => {
                  setSelectedFutureId(null);
                  onSelectNode(step.id);
                }}
              >
                {step.label}
              </button>
            ))}
          </div>
          <button type="button" className="sk-ribbon-close" onClick={() => setSelectedPlanId(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="sk-body">
        <div className="sk-stage" ref={stageRef}>
          <Scenery uid={uid} />
          <svg
            ref={svgRef}
            className={`sk-scene${dragging ? ' is-dragging' : ''}`}
            tabIndex={0}
            aria-label="水墨暗金星穹技能树画布"
            {...handlers}
          >
            <Metal uid={uid} />
            <g
              data-testid="skill-canvas"
              transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}
            >
              {layout.layoutStyle === 'fan' && <AstrolabeBackdrop uid={uid} layout={layout} />}
              {layout.layoutStyle === 'territory' && <TerritoryBackdrop uid={uid} layout={layout} />}

              {/* Structural tree connectors for fan / vertical layouts */}
              {layout.layoutStyle !== 'territory' && (
                <g fill="none" strokeLinecap="round">
                  {layout.lines.map((line, i) => (
                    <path
                      key={i}
                      d={line.d}
                      stroke={line.lit ? '#ffd982' : line.kind === 'future' ? '#56b9aa' : '#7b8c98'}
                      strokeWidth={line.lit ? 3.2 : 1.8}
                      strokeDasharray={line.kind === 'future' ? '7 6' : undefined}
                      opacity={line.lit ? 0.92 : 0.45}
                    />
                  ))}
                </g>
              )}

              {/* Cross-domain luminous constellation arcs */}
              {arcs.length > 0 && (
                <g pointerEvents="none">
                  {arcs.map((arc) => {
                    const cls =
                      arc.kind === 'combo' || arc.kind === 'apex'
                        ? 'sk-arc-combo'
                        : arc.kind === 'future'
                          ? 'sk-arc-future'
                          : 'sk-arc-cross';
                    return (
                      <g key={arc.id}>
                        <path
                          d={arc.d}
                          className={`sk-arc-glow ${cls}`}
                          strokeWidth={10}
                        />
                        <path
                          d={arc.d}
                          className={`sk-arc-path ${cls}`}
                          strokeWidth={3.2}
                          markerEnd={`url(#${uid}${arc.kind === 'combo' || arc.kind === 'apex' ? 'arrowGold' : 'arrowJade'})`}
                        />
                        {arc.label && (
                          <g className="sk-arc-label" transform={`translate(${arc.midX} ${arc.midY})`}>
                            <rect x={-48} y={-13} width={96} height={26} rx={13} fill="#0c1822eb" stroke="#6ccab988" strokeWidth={1.5} />
                            <text textAnchor="middle" dominantBaseline="central" fontSize={14} fill="#d7fff7">
                              {arc.label.slice(0, 8)}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Interactive nodes */}
              {layout.items.map((p) => {
                const isSelected =
                  (p.leaf && p.leaf.id === selectedNodeId) ||
                  (p.future && p.future.id === selectedFutureId);
                const isLit = Boolean(p.leaf?.lit);
                const isMatched = matchesItem(p);
                const isPartner = partners.has(p.leaf?.id || p.future?.id || '');
                const baseCard = cardByPlacementId.get(p.id);
                const card: NodeCardData = {
                  short: '',
                  gain: '',
                  unlockTags: [],
                  ...baseCard,
                  isTerritoryLayout: layout.layoutStyle === 'territory',
                  isFanLayout: layout.layoutStyle === 'fan',
                };
                return (
                  <g
                    key={p.id}
                    className={`sk-item${isSelected ? ' is-selected' : ''}${isLit ? ' is-lit' : ''}${isPartner ? ' is-related' : ''}${p.future ? ' sk-future' : ''}`}
                    transform={`translate(${p.x} ${p.y})`}
                    opacity={isMatched ? 1 : 0.28}
                    role="button"
                    tabIndex={0}
                    aria-label={p.future?.title || p.leaf?.name || p.domain?.name || '技能总谱'}
                    onClick={() => handleActivate(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleActivate(p);
                      }
                    }}
                  >
                    <ItemArt uid={uid} item={p} selected={Boolean(isSelected)} lod={lod} card={card} />
                    <rect className="sk-hit" x={-p.w / 2} y={-p.h / 2} width={p.w} height={p.h} rx={12} />
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {selectedFuture && (
          <PlannedInspector
            ir={effectiveIr}
            spec={selectedFuture}
            isQueued={queue.isQueued(selectedFuture.id)}
            onToggleQueue={() => queue.toggleQueue(selectedFuture.id)}
            onFocusNode={(id) => {
              setSelectedFutureId(null);
              onSelectNode(id);
            }}
            onEdit={
              selectedFuture.source === 'custom'
                ? () => {
                    setEditingFuture(selectedFuture);
                    setCreatorOpen(true);
                  }
                : undefined
            }
            onDelete={
              selectedFuture.source === 'custom'
                ? () => handleDeletePlanned(selectedFuture.id)
                : undefined
            }
            onClose={() => setSelectedFutureId(null)}
          />
        )}
      </div>

      <div className="sk-guide">
        <span className="sk-golden">● 鎏金已点亮</span>
        <span className="sk-planned-legend">◆ 翠玉演进规划</span>
        <span className="sk-jade">✦ 滚轮触发三档语义缩放（全景 / 中景 / 详卡）</span>
        <i />
        <span>当前档位：{{ far: '全景', mid: '中景', near: '详卡' }[lod]} ({percent}%)</span>
      </div>

      {creatorOpen && (
        <PlannedCreatorModal
          zones={effectiveIr.zones}
          editing={editingFuture}
          onSave={handleSavePlanned}
          onClose={() => {
            setCreatorOpen(false);
            setEditingFuture(null);
          }}
        />
      )}
    </div>
  );
};
