import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  Minus,
  PanelRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Route as RouteIcon,
  Search,
  Sparkles,
  TrainFront,
  Ship,
  Plane,
  Car,
  X,
} from 'lucide-react';
import type { AtlasSyncBusLike, CityLane, CitySnapshot } from '../../types/atlas';
import { FallbackCity } from './FallbackCity';
import {
  layoutCity,
  overviewBounds,
  routeColor,
  routeModeNames,
  selectRoutes,
  type Focus,
  type RouteMode,
} from './layout';
import {
  categoryNames,
  formatSpeed,
  laneMeta,
  lights,
  routeId,
  stateNames,
  topicMeta,
  type CityRoute,
  type CitySite,
} from './model';
import { CityStage, type CameraAction, type CityFrame } from './stage';
import './city.css';

const TOPICS = ['all', 'ai', 'frontend', 'services', 'observability', 'knowledge', 'devops'] as const;
const LANES: readonly CityLane[] = ['road', 'rail', 'sea', 'air'];
const ROUTE_MODES: RouteMode[] = ['backbone', 'cross', 'all'];

const laneIcon = {
  road: Car,
  rail: TrainFront,
  sea: Ship,
  air: Plane,
};

export interface CityRendererProps {
  snapshot: CitySnapshot;
  selectedNodeId: string | null;
  syncBus?: AtlasSyncBusLike;
  onSelectProject?: (projectNodeId: string | null) => void;
  onOpenFile?: (filePath: string) => void;
}

export const CityRenderer: React.FC<CityRendererProps> = ({
  snapshot,
  selectedNodeId,
  syncBus,
  onSelectProject,
  onOpenFile,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<CityStage | null>(null);

  const [focus, setFocus] = useState<Focus>(
    selectedNodeId ? { type: 'site', id: `project:${selectedNodeId}` } : null,
  );
  const [topic, setTopic] = useState<string>('all');
  const [lane, setLane] = useState<CityLane | 'all'>('all');
  const [routeMode, setRouteMode] = useState<RouteMode>('backbone');
  const [selectedRouteKey, setSelectedRouteKey] = useState<string>('');
  const [labels, setLabels] = useState(true);
  const [frozen, setFrozen] = useState(false);
  const [skyline, setSkyline] = useState(false);
  const [panelOpen, setPanelOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth > 768,
  );
  const [panelTab, setPanelTab] = useState<'islands' | 'routes' | 'issues'>('islands');
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const [frame, setFrame] = useState<CityFrame | null>(null);
  const [fallback, setFallback] = useState(false);

  const layout = useMemo(() => layoutCity(snapshot), [snapshot]);
  const siteIndex = useMemo(() => new Map(snapshot.sites.map((s) => [s.id, s])), [snapshot.sites]);
  const townIndex = useMemo(() => new Map(layout.towns.map((t) => [t.key, t])), [layout.towns]);

  const selectedRoute = useMemo(
    () => snapshot.routes.find((r) => routeId(r) === selectedRouteKey),
    [snapshot.routes, selectedRouteKey],
  );

  const routes = useMemo(() => {
    if (selectedRoute) return [selectedRoute];
    return selectRoutes(snapshot.routes, siteIndex, topic, lane, focus, routeMode);
  }, [snapshot.routes, siteIndex, topic, lane, focus, routeMode, selectedRoute]);

  const activeSite = focus?.type === 'site' ? siteIndex.get(focus.id) : undefined;
  const activeTown = focus?.type === 'town'
    ? townIndex.get(focus.id)
    : activeSite
      ? townIndex.get(activeSite.town)
      : undefined;

  const matches = useCallback(
    (s: CitySite) => {
      if (selectedRoute) return s.id === selectedRoute.from || s.id === selectedRoute.to;
      if (activeSite) {
        if (s.id === activeSite.id) return true;
        return routes.some(
          (r) =>
            (r.from === activeSite.id && r.to === s.id) || (r.to === activeSite.id && r.from === s.id),
        );
      }
      if (focus?.type === 'town') return s.town === focus.id;
      return topic === 'all' || s.topic === topic;
    },
    [selectedRoute, activeSite, focus, topic, routes],
  );

  // Sync external node selection -> focus building
  useEffect(() => {
    if (selectedNodeId) {
      const targetId = `project:${selectedNodeId}`;
      if (siteIndex.has(targetId)) {
        setFocus({ type: 'site', id: targetId });
        setSelectedRouteKey('');
      }
    }
  }, [selectedNodeId, siteIndex]);

  useEffect(() => {
    return syncBus?.on('reset-camera', () => {
      setFocus(null);
      setTopic('all');
      setLane('all');
      setSelectedRouteKey('');
      setSkyline(false);
      stageRef.current?.action('reset');
    });
  }, [syncBus]);

  const handlePick = useCallback(
    (id: string | null) => {
      setSelectedRouteKey('');
      if (!id) {
        setFocus(null);
        return;
      }
      if (id.startsWith('island:')) {
        setFocus({ type: 'town', id: id.slice(7) });
        return;
      }
      setFocus({ type: 'site', id });
      const site = siteIndex.get(id);
      if (site?.projectNodeId) onSelectProject?.(site.projectNodeId);
    },
    [siteIndex, onSelectProject],
  );

  useEffect(() => {
    if (fallback || !hostRef.current) return;
    try {
      const stage = new CityStage(hostRef.current, {
        onFrame: setFrame,
        onHover: (id, x, y) => setHover(id ? { id, x, y } : null),
        onPick: handlePick,
        onLost: () => setFallback(true),
      });
      stageRef.current = stage;
      return () => {
        stage.destroy();
        stageRef.current = null;
      };
    } catch {
      setFallback(true);
    }
  }, [fallback, handlePick]);

  useEffect(() => {
    stageRef.current?.update({ layout, routes, matches, focus, selectedRoute });
  }, [layout, routes, matches, focus, selectedRoute]);

  useEffect(() => {
    stageRef.current?.pause(frozen);
  }, [frozen]);

  const cameraAct = (action: CameraAction) => {
    if (action === 'sky') setSkyline((v) => !v);
    if (action === 'reset') {
      setFocus(null);
      setSelectedRouteKey('');
      setSkyline(false);
    }
    stageRef.current?.action(action);
  };

  const filteredSites = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.sites.filter((s) => {
      if (focus?.type === 'town' && s.town !== focus.id && !q) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        (townIndex.get(s.town)?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [snapshot.sites, focus, query, townIndex]);

  const relatedRoutes = useMemo(() => {
    if (!activeSite) return routes;
    return snapshot.routes.filter((r) => r.from === activeSite.id || r.to === activeSite.id);
  }, [activeSite, routes, snapshot.routes]);

  const [ovX, ovY, ovW, ovH] = useMemo(() => overviewBounds(layout), [layout]);

  // De-overlap screen pins greedily by priority
  const visiblePins = useMemo(() => {
    if (!labels || !frame) return [];
    const sorted = [...frame.pins].sort((a, b) => b.priority - a.priority);
    const kept: typeof sorted = [];
    const boxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const pin of sorted) {
      const w = pin.kind === 'town' ? 116 : 96;
      const h = 24;
      const b = { x1: pin.x - w / 2, y1: pin.y - h / 2, x2: pin.x + w / 2, y2: pin.y + h / 2 };
      if (boxes.some((o) => !(b.x2 < o.x1 || b.x1 > o.x2 || b.y2 < o.y1 || b.y1 > o.y2))) continue;
      boxes.push(b);
      kept.push(pin);
    }
    return kept;
  }, [labels, frame]);

  const hoverEntity = hover
    ? hover.id.startsWith('island:')
      ? {
          title: townIndex.get(hover.id.slice(7))?.name || '',
          sub: townIndex.get(hover.id.slice(7))?.role || '',
          color: townIndex.get(hover.id.slice(7))?.color || '#7adef7',
        }
      : {
          title: siteIndex.get(hover.id)?.name || '',
          sub: siteIndex.get(hover.id)?.summary || '',
          color: lights[siteIndex.get(hover.id)?.status || 'ok'],
        }
    : null;

  return (
    <div className="mc-root">
      <div className="mc-bar">
        <div className="mc-tabs" role="tablist" aria-label="城市专题筛选">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => {
                setTopic(t);
                setSelectedRouteKey('');
              }}
            >
              <i className="mc-dot" style={{ color: topicMeta[t]?.color || '#7adef7', background: 'currentColor' }} />
              {topicMeta[t]?.label || t}
            </button>
          ))}
        </div>

        <div className="mc-tools">
          <div className="mc-seg">
            {ROUTE_MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={routeMode === m}
                onClick={() => {
                  setRouteMode(m);
                  setSelectedRouteKey('');
                }}
              >
                {routeModeNames[m]}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={skyline}
            title="切换黄昏天际线视角"
            onClick={() => cameraAct('sky')}
          >
            <Compass size={14} />
            天际线
          </button>
          <button
            type="button"
            aria-pressed={labels}
            title="显示或隐藏岛屿标牌"
            onClick={() => setLabels((v) => !v)}
          >
            {labels ? <Eye size={14} /> : <EyeOff size={14} />}
            标牌
          </button>
          <button
            type="button"
            aria-pressed={frozen}
            title={frozen ? '恢复交通动画' : '暂停交通动画'}
            onClick={() => setFrozen((v) => !v)}
          >
            {frozen ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <button
            type="button"
            data-city-panel="1"
            aria-pressed={panelOpen}
            title="展开或收起右侧建筑清单"
            onClick={() => setPanelOpen((v) => !v)}
          >
            <PanelRight size={14} />
            清单
          </button>
        </div>
      </div>

      <div className="mc-body">
        <div className="mc-map">
          {!fallback ? (
            <div ref={hostRef} className="mc-stage" />
          ) : (
            <FallbackCity layout={layout} routes={routes} focus={focus} onSelect={setFocus} />
          )}

          {/* Top-left telemetry stats */}
          <div className="mc-stats">
            <button
              type="button"
              onClick={() => {
                setPanelOpen(true);
                setPanelTab('islands');
                setFocus(null);
              }}
            >
              <Layers size={14} />
              <b>{layout.towns.length}</b> 浮岛
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelOpen(true);
                setPanelTab('islands');
              }}
            >
              <Building2 size={14} />
              <b>{snapshot.sites.length}</b> 建筑
            </button>
            <button
              type="button"
              onClick={() => {
                setPanelOpen(true);
                setPanelTab('routes');
              }}
            >
              <RouteIcon size={14} />
              <b>{routes.length}</b> 链路
            </button>
            {snapshot.issues.length > 0 && (
              <button
                type="button"
                className="mc-hot"
                onClick={() => {
                  setPanelOpen(true);
                  setPanelTab('issues');
                }}
              >
                <Sparkles size={14} />
                <b>{snapshot.issues.length}</b> 关注
              </button>
            )}
          </div>

          {/* 3D->2D projected labels */}
          {!fallback && visiblePins.length > 0 && (
            <div className="mc-pins">
              {visiblePins.map((pin) => {
                if (pin.kind === 'town') {
                  const town = townIndex.get(pin.id);
                  if (!town) return null;
                  const active = focus?.type === 'town' && focus.id === town.key;
                  return (
                    <button
                      key={`town:${town.key}`}
                      type="button"
                      className={`mc-pin mc-place${active ? ' is-selected' : ''}`}
                      style={{
                        left: `${pin.x}px`,
                        top: `${pin.y}px`,
                        transform: 'translate(-50%, -50%)',
                        ['--led' as string]: town.color,
                      }}
                      onClick={() => setFocus({ type: 'town', id: town.key })}
                    >
                      <i />
                      <span>{town.name}</span>
                      <small>{town.plots.length}</small>
                    </button>
                  );
                }
                const site = siteIndex.get(pin.id);
                if (!site) return null;
                const active = focus?.type === 'site' && focus.id === site.id;
                return (
                  <button
                    key={`site:${site.id}`}
                    type="button"
                    className={`mc-pin${active ? ' is-selected' : ''}`}
                    style={{
                      left: `${pin.x}px`,
                      top: `${pin.y}px`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    onClick={() => handlePick(site.id)}
                  >
                    <i className="mc-dot" style={{ color: lights[site.status], background: 'currentColor' }} />
                    <span>{site.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Hover preview card */}
          {hover && hoverEntity && hoverEntity.title && (
            <div
              className="mc-hover"
              style={{
                left: `${Math.min((frame?.w ?? 900) - 250, Math.max(12, hover.x + 14))}px`,
                top: `${Math.min((frame?.h ?? 600) - 96, Math.max(58, hover.y + 14))}px`,
              }}
            >
              <b style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <i className="mc-dot" style={{ color: hoverEntity.color, background: 'currentColor' }} />
                {hoverEntity.title}
              </b>
              <small>{hoverEntity.sub}</small>
            </div>
          )}

          {/* Bottom-right camera controls */}
          <div className="mc-zoom" aria-label="相机控制">
            <button type="button" title="放大" onClick={() => cameraAct('in')}>
              <Plus size={14} />
            </button>
            <button type="button" title="缩小" onClick={() => cameraAct('out')}>
              <Minus size={14} />
            </button>
            <button type="button" title="逆时针旋转" onClick={() => cameraAct('left')}>
              <RotateCcw size={14} />
            </button>
            <button type="button" title="顺时针旋转" onClick={() => cameraAct('right')}>
              <RotateCw size={14} />
            </button>
            <button type="button" title="重置全景" onClick={() => cameraAct('reset')}>
              <Crosshair size={14} />
            </button>
          </div>

          {/* Bottom bar: 2D tactical radar minimap + 4-lane filter */}
          <div className="mc-bottom">
            <div className="mc-radar" title="点击浮岛快速飞镜">
              <svg viewBox={`${ovX} ${ovY} ${ovW} ${ovH}`} width="100%" height="100%">
                {routes.map((r, idx) => {
                  const a = layout.plots.get(r.from);
                  const b = layout.plots.get(r.to);
                  if (!a || !b) return null;
                  return (
                    <line
                      key={idx}
                      x1={a.x}
                      y1={a.z}
                      x2={b.x}
                      y2={b.z}
                      stroke={routeColor(r)}
                      strokeWidth={1.1}
                      strokeOpacity={0.45}
                    />
                  );
                })}
                {layout.towns.map((t) => (
                  <g
                    key={t.key}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setFocus({ type: 'town', id: t.key })}
                  >
                    <circle
                      cx={t.x}
                      cy={t.z}
                      r={t.radius}
                      fill={focus?.type === 'town' && focus.id === t.key ? t.color : '#1b4150'}
                      fillOpacity={0.78}
                      stroke={t.color}
                      strokeWidth={2}
                    />
                  </g>
                ))}
              </svg>
            </div>

            <div className="mc-key" role="group" aria-label="四维通道筛选">
              <button
                type="button"
                aria-pressed={lane === 'all'}
                onClick={() => setLane('all')}
              >
                全部通道
              </button>
              {LANES.map((l) => {
                const Icon = laneIcon[l];
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={lane === l}
                    title={laneMeta[l].traits}
                    onClick={() => setLane((prev) => (prev === l ? 'all' : l))}
                  >
                    <Icon size={12} style={{ color: laneMeta[l].color }} />
                    {laneMeta[l].short}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right inspector / directory drawer */}
        {panelOpen && (
          <aside className="mc-panel" aria-label="浮岛与建筑清单">
            <div className="mc-panel-head">
              {focus ? (
                <button
                  type="button"
                  onClick={() => {
                    if (focus.type === 'site' && activeSite) setFocus({ type: 'town', id: activeSite.town });
                    else setFocus(null);
                    setSelectedRouteKey('');
                  }}
                >
                  <ArrowLeft size={14} />
                  {activeSite ? activeSite.name : activeTown?.name || '返回总览'}
                </button>
              ) : (
                <button type="button" onClick={() => cameraAct('reset')}>
                  <Building2 size={14} />
                  {snapshot.title}
                </button>
              )}
              <button type="button" title="收起面板" onClick={() => setPanelOpen(false)}>
                <X size={14} />
              </button>
            </div>

            <div className="mc-find">
              <Search size={14} />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="筛选浮岛、建筑或服务..."
              />
              {query && (
                <button type="button" onClick={() => setQuery('')}>
                  <X size={12} />
                </button>
              )}
            </div>

            {!activeSite && (
              <div className="mc-subtabs">
                <button type="button" aria-pressed={panelTab === 'islands'} onClick={() => setPanelTab('islands')}>
                  浮岛 ({layout.towns.length})
                </button>
                <button type="button" aria-pressed={panelTab === 'routes'} onClick={() => setPanelTab('routes')}>
                  链路 ({routes.length})
                </button>
                <button type="button" aria-pressed={panelTab === 'issues'} onClick={() => setPanelTab('issues')}>
                  关注 ({snapshot.issues.length})
                </button>
              </div>
            )}

            <div className="mc-scroll">
              {activeSite ? (
                <div className="mc-inspect">
                  <div className="mc-title">
                    <i
                      className="mc-dot"
                      style={{ color: lights[activeSite.status], background: 'currentColor' }}
                    />
                    <b>{activeSite.name}</b>
                  </div>
                  <p className="mc-caption">{activeSite.summary}</p>
                  {activeSite.next && <div className="mc-action">下一步：{activeSite.next}</div>}

                  <dl className="mc-dl">
                    <div>
                      <dt>所在浮岛</dt>
                      <dd>{townIndex.get(activeSite.town)?.name}</dd>
                    </div>
                    <div>
                      <dt>类型</dt>
                      <dd>{categoryNames[activeSite.category]}</dd>
                    </div>
                    <div>
                      <dt>状态</dt>
                      <dd style={{ color: lights[activeSite.status] }}>{stateNames[activeSite.status]}</dd>
                    </div>
                    <div>
                      <dt>参考速率</dt>
                      <dd>{formatSpeed(activeSite.rate)}</dd>
                    </div>
                    {activeSite.details.map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>

                  {activeSite.projectNodeId && onOpenFile && (
                    <button
                      type="button"
                      className="mc-more"
                      onClick={() => onOpenFile(activeSite.source)}
                    >
                      查看 Markdown 源文档 ({activeSite.source})
                    </button>
                  )}

                  <div className="mc-subhead">
                    <span>直连路线</span>
                    <b>{relatedRoutes.length} 条</b>
                  </div>
                  {relatedRoutes.map((r) => {
                    const peerId = r.from === activeSite.id ? r.to : r.from;
                    const peer = siteIndex.get(peerId);
                    return (
                      <button
                        key={routeId(r)}
                        type="button"
                        className="mc-row mc-peer"
                        onClick={() => {
                          setSelectedRouteKey(routeId(r));
                          if (peer) setFocus({ type: 'site', id: peer.id });
                        }}
                      >
                        <i
                          className="mc-dot"
                          style={{ color: laneMeta[r.lane].color, background: 'currentColor' }}
                        />
                        <span>
                          <b>
                            {r.from === activeSite.id ? '→ ' : '← '}
                            {peer?.name || peerId}
                          </b>
                          <small>
                            {laneMeta[r.lane].short} · {r.name}
                          </small>
                        </span>
                        <ChevronRight size={14} />
                      </button>
                    );
                  })}
                </div>
              ) : panelTab === 'routes' ? (
                <div>
                  <div className="mc-subhead">
                    <span>当前可见链路</span>
                    <b>{routes.length} 条</b>
                  </div>
                  {routes.map((r: CityRoute) => (
                    <button
                      key={routeId(r)}
                      type="button"
                      className="mc-row"
                      onClick={() => {
                        setSelectedRouteKey((prev) => (prev === routeId(r) ? '' : routeId(r)));
                        setFocus({ type: 'site', id: r.from });
                      }}
                    >
                      <i
                        className="mc-dot"
                        style={{ color: laneMeta[r.lane].color, background: 'currentColor' }}
                      />
                      <span>
                        <b>{r.name}</b>
                        <small>
                          {siteIndex.get(r.from)?.name} → {siteIndex.get(r.to)?.name} ({laneMeta[r.lane].short})
                        </small>
                      </span>
                      <ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              ) : panelTab === 'issues' ? (
                <div>
                  <div className="mc-subhead">
                    <span>重点关注（P0/待办）</span>
                    <b>{snapshot.issues.length} 栋</b>
                  </div>
                  {snapshot.issues.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="mc-row"
                      onClick={() => handlePick(s.id)}
                    >
                      <i className="mc-dot" style={{ color: lights[s.status], background: 'currentColor' }} />
                      <span>
                        <b>{s.name}</b>
                        <small>{s.next || s.summary}</small>
                      </span>
                      <ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              ) : (
                <div>
                  {!focus && !query && (
                    <>
                      <div className="mc-subhead">
                        <span>配置浮岛群</span>
                        <b>{layout.towns.length} 座</b>
                      </div>
                      {layout.towns.map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          className="mc-row"
                          onClick={() => setFocus({ type: 'town', id: t.key })}
                        >
                          <i className="mc-dot" style={{ color: t.color, background: 'currentColor' }} />
                          <span>
                            <b>
                              {t.name} {t.subtitle ? `· ${t.subtitle}` : ''}
                            </b>
                            <small>{t.role}</small>
                          </span>
                          <em>{t.plots.length} 栋</em>
                          <ChevronRight size={14} />
                        </button>
                      ))}
                    </>
                  )}
                  <div className="mc-subhead">
                    <span>{focus?.type === 'town' ? `${activeTown?.name} 建筑清单` : '全部建筑'}</span>
                    <b>{filteredSites.length} 栋</b>
                  </div>
                  {filteredSites.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className="mc-row"
                      onClick={() => handlePick(s.id)}
                    >
                      <i className="mc-dot" style={{ color: lights[s.status], background: 'currentColor' }} />
                      <span>
                        <b>{s.name}</b>
                        <small>
                          {townIndex.get(s.town)?.name} · {s.summary}
                        </small>
                      </span>
                      <ChevronRight size={14} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mc-legend">
              <span>
                <i style={{ background: lights.ok }} />
                健康
              </span>
              <span>
                <i style={{ background: lights.warn }} />
                P0 关注
              </span>
              <span>
                <i style={{ background: lights.unknown }} />
                试运行
              </span>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
