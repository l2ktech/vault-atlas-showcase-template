import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Compass,
  FileText,
  GitFork,
  Globe2,
  Layers3,
  Monitor,
  Network as NetworkIcon,
  Router,
  Search,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import { TraceView } from './Trace';
import {
  healthLabels,
  indexTopology,
  kindLabels,
  type TopologyEntity,
  type TopologyGraph,
  type TopologyKind,
} from './types';
import './topology.css';

type PageTab = 'tree' | 'trace' | 'links';

const TABS: readonly [PageTab, string, typeof NetworkIcon][] = [
  ['tree', '分层拓扑', NetworkIcon],
  ['trace', '关系追踪', Compass],
  ['links', '依赖清单', GitFork],
];

function Glyph({ kind }: { kind: TopologyKind }) {
  switch (kind) {
    case 'site':
      return <Globe2 size={15} />;
    case 'router':
      return <Router size={15} />;
    case 'device':
      return <Monitor size={15} />;
    case 'app':
      return <Server size={15} />;
    case 'part':
      return <Layers3 size={15} />;
    case 'unit':
      return <FileText size={15} />;
    case 'entry':
      return <ArrowUpRight size={15} />;
  }
}

function Wires({
  containerRef,
  revision,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  revision: string;
}) {
  const [paths, setPaths] = useState<{ d: string; strong: boolean }[]>([]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    let frame = 0;
    const draw = () => {
      const bounds = root.getBoundingClientRect();
      const cols = Array.from(root.querySelectorAll<HTMLElement>('.nt-col'));
      const rows: { d: string; strong: boolean }[] = [];
      const boxOf = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        const clip = el.closest('.nt-scroll')?.getBoundingClientRect();
        const cy = r.top + r.height / 2;
        if (!r.width || (clip && (cy < clip.top || cy > clip.bottom))) return null;
        return { x: r.left - bounds.left, w: r.width, y: cy - bounds.top };
      };
      for (let i = 0; i < 3; i++) {
        const active = cols[i]?.querySelector<HTMLElement>('.nt-tile.current');
        if (!active) continue;
        const p = boxOf(active);
        if (!p) continue;
        for (const el of cols[i + 1]?.querySelectorAll<HTMLElement>('.nt-tile') || []) {
          const q = boxOf(el);
          if (!q) continue;
          const x = p.x + p.w;
          const delta = q.x - x;
          if (delta < 4) continue;
          rows.push({
            d: `M${x} ${p.y} C${x + delta * 0.55} ${p.y} ${q.x - delta * 0.55} ${q.y} ${q.x} ${q.y}`,
            strong: el.classList.contains('current'),
          });
        }
      }
      setPaths(rows);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const ro = new ResizeObserver(schedule);
    ro.observe(root);
    draw();
    root.addEventListener('scroll', schedule, true);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      root.removeEventListener('scroll', schedule, true);
    };
  }, [containerRef, revision]);

  return (
    <svg className="nt-wires" aria-hidden="true">
      {paths.map((p, i) => (
        <path key={i} d={p.d} className={p.strong ? 'strong' : ''} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

export interface TopologyViewProps {
  graph: TopologyGraph;
  onSelectProject?: (projectNodeId: string) => void;
}

export const TopologyView: React.FC<TopologyViewProps> = ({ graph, onSelectProject }) => {
  const index = useMemo(() => indexTopology(graph), [graph]);
  const layersRef = useRef<HTMLDivElement>(null);

  const sites = useMemo(() => graph.nodes.filter((n) => n.kind === 'site'), [graph.nodes]);
  const [tab, setTab] = useState<PageTab>('tree');
  const [siteId, setSiteId] = useState<string>(() => sites[1]?.id || sites[0]?.id || '');
  const routers = useMemo(() => index.children.get(siteId) || [], [index, siteId]);
  const [routerId, setRouterId] = useState<string>(() => routers[0]?.id || '');

  const activeRouter = routers.find((r) => r.id === routerId) || routers[0];
  const members = useMemo(
    () => (activeRouter ? index.children.get(activeRouter.id) || [] : []),
    [index, activeRouter],
  );
  const [hostId, setHostId] = useState<string>('');
  const activeHost = members.find((m) => m.id === hostId) || members[0] || activeRouter;

  const assets = useMemo(() => {
    if (!activeHost) return [];
    const direct = index.children.get(activeHost.id) || [];
    const peerIds = new Set<string>();
    const peers: TopologyEntity[] = [];
    for (const l of index.incident.get(activeHost.id) || []) {
      if (l.kind === '接入' || l.kind === '部署') continue;
      const peerId = l.from === activeHost.id ? l.to : l.from;
      if (peerIds.has(peerId)) continue;
      const peer = index.byId.get(peerId);
      if (peer) {
        peerIds.add(peerId);
        peers.push(peer);
      }
    }
    return [...direct, ...peers];
  }, [index, activeHost]);

  const [traceId, setTraceId] = useState<string>('');
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [linkFilter, setLinkFilter] = useState<string>('全部');

  const activeSite = sites.find((s) => s.id === siteId) || sites[0];
  const drawerNode = drawerId ? index.byId.get(drawerId) : undefined;

  const linkKinds = useMemo(
    () => ['全部', ...Array.from(new Set(graph.links.map((l) => l.kind)))],
    [graph.links],
  );

  const filteredLinks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return graph.links.filter((l) => {
      if (linkFilter !== '全部' && l.kind !== linkFilter) return false;
      if (!q) return true;
      const fromName = index.byId.get(l.from)?.name || l.from;
      const toName = index.byId.get(l.to)?.name || l.to;
      return `${fromName} ${toName} ${l.label} ${l.detail}`.toLowerCase().includes(q);
    });
  }, [graph.links, linkFilter, query, index]);

  const countKind = (k: TopologyKind) => graph.nodes.filter((n) => n.kind === k).length;
  const revision = `${activeSite?.id}:${activeRouter?.id}:${activeHost?.id}:${assets.length}`;

  return (
    <div className="nt-map">
      <header className="nt-header">
        <div className="nt-pages" role="tablist">
          {TABS.map(([key, title, Icon]) => (
            <button
              key={key}
              type="button"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                if (key === 'trace' && !traceId && activeHost) setTraceId(activeHost.id);
              }}
            >
              <Icon size={15} />
              {title}
            </button>
          ))}
        </div>
        <span className="nt-flex" />
        <div className="nt-search">
          <Search size={14} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="筛选拓扑节点、依赖关系或服务入口..."
          />
          {query && (
            <button type="button" onClick={() => setQuery('')}>
              <X size={13} />
            </button>
          )}
        </div>
      </header>

      <div className="nt-stats">
        <span>
          <Globe2 size={14} />
          <b>{countKind('site')}</b> 逻辑域
        </span>
        <span>
          <Router size={14} />
          <b>{countKind('router')}</b> 浮岛网关
        </span>
        <span>
          <Monitor size={14} />
          <b>{countKind('device')}</b> 项目节点
        </span>
        <span>
          <Server size={14} />
          <b>{countKind('app')}</b> 基础设施
        </span>
        <button type="button" onClick={() => setTab('links')}>
          <b>{graph.links.length}</b> 条依赖关系 <ArrowRight size={13} />
        </button>
        <i className="nt-flex" />
        <span style={{ color: '#7cbeae' }}>配置驱动静态快照 · 零私有网络硬编码</span>
      </div>

      {tab === 'tree' && activeSite && activeRouter && activeHost && (
        <>
          <div className="nt-trace">
            <span>当前路径</span>
            <button type="button" onClick={() => setDrawerId(activeSite.id)}>
              {activeSite.name}
            </button>
            <ChevronRight size={13} />
            <button type="button" onClick={() => setDrawerId(activeRouter.id)}>
              {activeRouter.name}
            </button>
            <ChevronRight size={13} />
            <button type="button" onClick={() => setDrawerId(activeHost.id)}>
              {activeHost.name}
            </button>
            <span className="nt-flex" />
            <button
              type="button"
              className="nt-detail-btn"
              onClick={() => {
                setTraceId(activeHost.id);
                setTab('trace');
              }}
            >
              追踪关系图 <Compass size={13} />
            </button>
          </div>

          <div className="nt-layers" ref={layersRef}>
            <Wires containerRef={layersRef} revision={revision} />

            {/* Column 1: Logical Regions */}
            <section className="nt-col">
              <div className="nt-col-head">
                <Globe2 size={15} />
                <strong>逻辑域</strong>
                <span>{sites.length}</span>
              </div>
              <div className="nt-scroll">
                {sites.map((s) => (
                  <div key={s.id} className={`nt-tile${s.id === activeSite.id ? ' current' : ''}`}>
                    <button
                      type="button"
                      className="nt-pick"
                      onClick={() => {
                        setSiteId(s.id);
                        const nextRouters = index.children.get(s.id) || [];
                        setRouterId(nextRouters[0]?.id || '');
                        setHostId('');
                      }}
                    >
                      <span className="nt-glyph">
                        <Glyph kind={s.kind} />
                      </span>
                      <span className="nt-body">
                        <b>{s.name}</b>
                        <small>{s.info}</small>
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Column 2: Floating Island Gateways */}
            <section className="nt-col">
              <div className="nt-col-head">
                <Router size={15} />
                <strong>浮岛网关</strong>
                <span>{routers.length}</span>
              </div>
              <div className="nt-scroll">
                {routers.map((r) => (
                  <div key={r.id} className={`nt-tile${r.id === activeRouter.id ? ' current' : ''}`}>
                    <button
                      type="button"
                      className="nt-pick"
                      onClick={() => {
                        setRouterId(r.id);
                        setHostId('');
                      }}
                    >
                      <span className="nt-glyph">
                        <Glyph kind={r.kind} />
                      </span>
                      <span className="nt-body">
                        <b>{r.name}</b>
                        <small>{r.info}</small>
                      </span>
                    </button>
                  </div>
                ))}
                <div className="nt-mode">
                  <span>
                    <ShieldCheck size={14} /> 岛屿配置元信息
                  </span>
                  <p>{activeRouter.carrier}</p>
                  <small>{activeRouter.detail}</small>
                </div>
              </div>
            </section>

            {/* Column 3: Buildings & Projects on this Island */}
            <section className="nt-col">
              <div className="nt-col-head">
                <Monitor size={15} />
                <strong>岛内项目与服务</strong>
                <span>{members.length}</span>
              </div>
              <div className="nt-scroll">
                {members.map((m) => (
                  <div key={m.id} className={`nt-tile${m.id === activeHost.id ? ' current' : ''}`}>
                    <button
                      type="button"
                      className="nt-pick"
                      onClick={() => {
                        setHostId(m.id);
                        if (m.projectNodeId) onSelectProject?.(m.projectNodeId);
                      }}
                    >
                      <span className="nt-glyph">
                        <Glyph kind={m.kind} />
                      </span>
                      <span className="nt-body">
                        <b>{m.name}</b>
                        <small>{m.info}</small>
                      </span>
                      <span className={`nt-status nt-${m.state}`}>
                        <i />
                        {healthLabels[m.state]}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="nt-inspect"
                      title="查看完整连接"
                      onClick={() => setDrawerId(m.id)}
                    >
                      <ArrowUpRight size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Column 4: Documents, Endpoints & Linked Peers */}
            <section className="nt-col">
              <div className="nt-col-head">
                <Server size={15} />
                <strong>{activeHost.name} · 端点与关联</strong>
                <span>{assets.length}</span>
              </div>
              <div className="nt-scroll">
                {assets
                  .filter(
                    (a) =>
                      !query.trim() ||
                      `${a.name} ${a.info} ${a.detail || ''}`.toLowerCase().includes(query.trim().toLowerCase()),
                  )
                  .map((a) => (
                    <div key={a.id} className="nt-tile">
                      <button
                        type="button"
                        className="nt-pick"
                        onClick={() => setDrawerId(a.id)}
                      >
                        <span className="nt-glyph">
                          <Glyph kind={a.kind} />
                        </span>
                        <span className="nt-body">
                          <b>{a.name}</b>
                          <small>
                            {kindLabels[a.kind]} · {a.info}
                          </small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="nt-inspect"
                        title="在关系图中追踪"
                        onClick={() => {
                          setTraceId(a.id);
                          setTab('trace');
                        }}
                      >
                        <Compass size={14} />
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        </>
      )}

      {tab === 'trace' && (
        <TraceView
          index={index}
          centerId={traceId || activeHost?.id || graph.nodes[0]?.id || ''}
          onSelect={(id) => setTraceId(id)}
        />
      )}

      {tab === 'links' && (
        <div className="nt-routes">
          <div className="nt-filters">
            {linkKinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={linkFilter === k}
                onClick={() => setLinkFilter(k)}
              >
                {k} ({k === '全部' ? graph.links.length : graph.links.filter((l) => l.kind === k).length})
              </button>
            ))}
          </div>
          <div className="nt-route-scroll">
            <div className="nt-headings">
              <span>来源</span>
              <span>关系</span>
              <span>去向</span>
              <span>说明</span>
              <span>状态</span>
            </div>
            {filteredLinks.map((l, idx) => (
              <div key={`${l.from}-${l.to}-${idx}`} className="nt-link">
                <div className="nt-route">
                  <button type="button" onClick={() => setDrawerId(l.from)}>
                    <b>{index.byId.get(l.from)?.name || l.from}</b>
                  </button>
                  <span className="nt-lane">{l.kind}</span>
                  <button type="button" onClick={() => setDrawerId(l.to)}>
                    <b>{index.byId.get(l.to)?.name || l.to}</b>
                  </button>
                  <small>{l.label} · {l.detail}</small>
                  <span className={`nt-status nt-${l.state}`}>
                    <i />
                    {healthLabels[l.state]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {drawerNode && (
        <>
          <div className="nt-shade" onClick={() => setDrawerId(null)} />
          <aside className="nt-detail" aria-label="拓扑节点详情">
            <div className="nt-title">
              <span>{kindLabels[drawerNode.kind]}</span>
              <button type="button" onClick={() => setDrawerId(null)}>
                <X size={15} />
              </button>
            </div>
            <div className="nt-detail-scroll">
              <div className="nt-core">
                <div>
                  <Glyph kind={drawerNode.kind} />
                  <h2>{drawerNode.name}</h2>
                </div>
                <span className={`nt-status nt-${drawerNode.state}`}>
                  <i />
                  {healthLabels[drawerNode.state]}
                </span>
              </div>
              <div className="nt-description">
                <p>{drawerNode.info}</p>
                {drawerNode.detail && <small>{drawerNode.detail}</small>}
              </div>
              <button
                type="button"
                className="nt-locate"
                onClick={() => {
                  setTraceId(drawerNode.id);
                  setTab('trace');
                  setDrawerId(null);
                }}
              >
                <Compass size={14} /> 在关系图中追踪此节点
              </button>

              <h3 className="nt-subtitle">
                关联连接（{(index.incident.get(drawerNode.id) || []).length}）
              </h3>
              {(index.incident.get(drawerNode.id) || []).map((l, idx) => (
                <div key={idx} className="nt-link">
                  <div className="nt-route" style={{ gridTemplateColumns: '1fr 64px 1fr' }}>
                    <button type="button" onClick={() => setDrawerId(l.from)}>
                      <b>{index.byId.get(l.from)?.name || l.from}</b>
                    </button>
                    <span className="nt-lane">{l.kind}</span>
                    <button type="button" onClick={() => setDrawerId(l.to)}>
                      <b>{index.byId.get(l.to)?.name || l.to}</b>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </>
      )}
    </div>
  );
};
