import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Minus, Network, Plus, Scan, X } from 'lucide-react';
import type { RendererProps } from '../../types/atlas';
import { Device } from './Device';
import { collectReferences, place, route, type Cable } from './geometry';

const styles = `
.va-iso{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;isolation:isolate;color:#e4f2ff;background:radial-gradient(ellipse at 50% 47%,#132b44 0%,#0b1829 53%,#07111f 100%);font:13px/1.5 var(--va-font-sans,sans-serif)}
.va-iso .iso-toolbar,.va-iso .iso-key{display:flex;align-items:center;flex:none;gap:9px;flex-wrap:wrap;padding:10px 16px;color:#adbed1;z-index:1}
.va-iso .iso-toolbar button,.va-iso .iso-toolbar select{display:inline-flex;align-items:center;justify-content:center;color:#d8edf8;gap:5px;font:inherit;margin:0;height:31px;background:#0f2336;border:1px solid #2e4c65;border-radius:7px;cursor:pointer;padding:0 9px}
.va-iso .iso-toolbar button[aria-pressed=true]{border-color:#59e3f5;color:#91f4ff}
.va-iso .iso-key{justify-content:center;font-size:12px;column-gap:18px;min-height:40px}
.va-iso .iso-key b{font-weight:500;color:#79dff9}
.va-iso .iso-canvas{flex:1;min-height:0;overflow:auto;display:flex}
.va-iso .iso-plan{flex:none;display:block;margin:auto;user-select:none}
.va-iso .iso-plan .iso-unit{cursor:pointer;outline:none;transition:opacity .16s ease}
.va-iso .iso-plan text{font-family:var(--va-font-sans,sans-serif);pointer-events:none}
.va-iso .iso-plan .iso-label{font-size:15px;font-weight:600;fill:#eef7ff}
.va-iso .iso-plan .iso-detail{font-size:13px;fill:#a9cee4}
.va-iso .iso-plan .iso-num{font:600 13px var(--va-font-mono,monospace);fill:#cbf6ff}
.va-iso .iso-edge{cursor:pointer}
.va-iso .iso-links{position:absolute;z-index:3;right:12px;bottom:12px;width:min(400px,calc(100% - 24px));max-height:68%;overflow:auto;background:#0c1c2dfc;border:1px solid #3c718b;border-radius:10px;box-shadow:0 6px 32px #0007;padding:0 15px 14px}
.va-iso .iso-links header{position:sticky;top:0;display:flex;align-items:center;gap:8px;padding:12px 0;background:#0c1c2d;color:#adcfeb}
.va-iso .iso-links header span{flex:1}
.va-iso .iso-links div{display:grid;grid-template-columns:1fr 24px 1fr;align-items:center;border-top:1px solid #294054;padding:6px 0}
.va-iso .iso-links button{display:block;text-align:left;border:0;color:#e5f6ff;font:inherit;cursor:pointer;background:none;padding:5px}
.va-iso .iso-links button:hover{color:#62e3ff}
`;

export function IsoMap({
  ir,
  selectedNodeId,
  onSelectNode,
  onHoverNode,
  activeZoneId,
  syncBus,
  showAllEdges,
}: RendererProps) {
  const gridId = 'iso-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const canvasRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1120, h: 640 });
  const [zoom, setZoom] = useState(1);
  const [all, setAll] = useState(Boolean(showAllEdges));
  const [inspected, setInspected] = useState<Pick<Cable, 'a' | 'b'> | null>(null);
  const selectionZone = ir.nodes.find((n) => n.id === selectedNodeId)?.zoneId;
  const [drill, setDrill] = useState<string | undefined>(selectionZone ?? activeZoneId ?? undefined);
  const [hover, setHover] = useState<string | null>(null);

  const zone = ir.zones.find((z) => z.id === drill);
  const compact = size.w < 740;
  const graph = useMemo(() => collectReferences(ir, zone?.id), [ir, zone?.id]);
  const { stations, cables, total } = graph;
  const layout = useMemo(() => place(stations, cables, compact), [stations, cables, compact]);
  const { positions, width, height, main, isNear } = layout;

  const focus = hover ?? (zone ? selectedNodeId : null);
  const current = stations.find((s) => s.id === focus);
  const related = current ? cables.filter((c) => c.a === focus || c.b === focus) : [];
  const lines = current ? related : all ? cables : main;
  const detailCable = inspected ? cables.find((c) => c.a === inspected.a && c.b === inspected.b) : undefined;

  const stationName = (id: string) => stations.find((s) => s.id === id)?.title ?? '';
  const nodeTitle = (id: string) => ir.nodes.find((n) => n.id === id)?.title ?? '';

  const fit = compact
    ? Math.max(0.66, Math.min(1.1, size.w / width))
    : Math.max(0.68, Math.min(size.w / width, size.h / height, 1.35));
  const scale = fit * zoom;

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (w && h) setSize({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return syncBus?.on('reset-camera', () => {
      setZoom(1);
      setDrill(undefined);
      setHover(null);
    });
  }, [syncBus]);

  const openZone = (id?: string) => {
    setHover(null);
    onHoverNode?.(null);
    if (selectedNodeId) onSelectNode(null);
    setDrill(id);
    setInspected(null);
  };

  return (
    <section className="va-iso" aria-label="等距架构与知识关联图">
      <style>{styles}</style>
      <div className="iso-toolbar">
        {zone && (
          <button type="button" onClick={() => openZone()}>
            <ArrowLeft size={15} /> 全局
          </button>
        )}
        <select aria-label="选择架构大区" value={zone?.id ?? ''} onChange={(e) => openZone(e.target.value || undefined)}>
          <option value="">全部 {ir.zones.length} 个大区</option>
          {ir.zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
        <span>
          {zone ? `${zone.nodeCount} 项目` : `${ir.nodes.length} 项目`} · {zone ? '区内' : '跨区'}关联 {total} 对
        </span>
        <div style={{ flex: 1 }} />
        <button type="button" aria-pressed={all} onClick={() => setAll((v) => !v)}>
          <Network size={15} /> 全部连线
        </button>
        <button type="button" disabled={zoom <= 0.6} onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}>
          <Minus size={14} />
        </button>
        <button type="button" onClick={() => setZoom(1)}>
          <Scan size={14} /> {Math.round(zoom * 100)}%
        </button>
        <button type="button" disabled={zoom >= 2} onClick={() => setZoom((z) => Math.min(2, z + 0.2))}>
          <Plus size={14} />
        </button>
      </div>

      <div className="iso-canvas" ref={canvasRef}>
        <svg className="iso-plan" width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`}>
          <defs>
            <pattern id={gridId} width="60.5" height="30.75" patternUnits="userSpaceOnUse">
              <path d="M0 0L60.5 30.75M0 30.75L60.5 0" stroke="#6296af" opacity=".12" strokeWidth=".85" />
            </pattern>
          </defs>
          <rect width={width} height={height} fill={`url(#${gridId})`} onClick={() => setInspected(null)} />
          {lines.map((c) => {
            const a = positions.get(c.a)!;
            const b = positions.get(c.b)!;
            const d = route(a, b, compact);
            const weight = Math.min(1, c.count / (cables[0]?.count || 1));
            const tint = current ? '#54ffdd' : weight >= 0.65 ? '#59e3f5' : '#578fbc';
            const badge = !zone && isNear(c);
            return (
              <g key={`${c.a}-${c.b}`} fill="none" strokeLinejoin="round">
                <path d={d} stroke="#061524" strokeWidth={10} />
                <path d={d} stroke={tint} opacity=".2" strokeWidth={8} />
                <path d={d} stroke={tint} strokeWidth={1.8 + weight * 1.6} />
                {badge && (
                  <g
                    className="iso-edge"
                    onClick={() => setInspected({ a: c.a, b: c.b })}
                    transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`}
                  >
                    <rect x={-15} y={-11} width={30} height={22} rx="7" fill="#102639" stroke={tint} />
                    <text className="iso-num" textAnchor="middle" y={5}>
                      {c.count}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {stations.map((s) => {
            const { x, y } = positions.get(s.id)!;
            const active = s.id === focus;
            const cable = related.find((c) => c.a === s.id || c.b === s.id);
            const dim = !active && Boolean(current) && !cable;
            return (
              <g
                key={s.id}
                transform={`translate(${x} ${y})`}
                className="iso-unit"
                opacity={dim ? 0.36 : 1}
                onMouseEnter={() => setHover(s.id)}
                onMouseLeave={() => setHover(null)}
                onClick={() => (zone ? onSelectNode(s.id) : openZone(s.id))}
              >
                <Device title={s.title} number={s.order} focus={active} overview={!zone} />
                <rect
                  x={-98}
                  y={42}
                  width={196}
                  height={52}
                  rx={9}
                  fill={active ? '#12394a' : '#0d2033'}
                  stroke={active ? '#7fffea' : '#2b4e68'}
                />
                <text textAnchor="middle" className="iso-label" y={63}>
                  {s.title.slice(0, 16)}
                </text>
                <text textAnchor="middle" className="iso-detail" y={83}>
                  {zone ? `区内关联 ${s.total} 项` : `${s.projects} 项目 · 跨区 ${s.total} 对`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {detailCable && !zone && (
        <aside className="iso-links">
          <header>
            <span>
              {stationName(detailCable.a)} × {stationName(detailCable.b)}（{detailCable.count} 对关联）
            </span>
            <button type="button" onClick={() => setInspected(null)}>
              <X size={16} />
            </button>
          </header>
          {detailCable.links.map((link, idx) => (
            <div key={idx}>
              <button type="button" onClick={() => onSelectNode(link.source)}>
                {nodeTitle(link.source)}
              </button>
              <span style={{ textAlign: 'center', color: '#7bdbe8' }}>{link.mutual ? '↔' : '→'}</span>
              <button type="button" onClick={() => onSelectNode(link.target)}>
                {nodeTitle(link.target)}
              </button>
            </div>
          ))}
        </aside>
      )}

      <div className="iso-key">
        <b>等距架构与知识关联</b>
        <span>连线 {lines.length} / {cables.length}</span>
        <span>{zone ? '点击项目查看右侧详情' : '点击大区下钻内部架构，点击数字查看关联明细'}</span>
      </div>
    </section>
  );
}
