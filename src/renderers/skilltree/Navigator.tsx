import React, { useRef } from 'react';
import type { Camera, Frame, Placement, TreeLayout } from './skillLayout';

export interface PartnerArcInput {
  from: string;
  to: string;
  kind?: 'combo' | 'cross' | 'future' | 'apex';
  label?: string;
  step?: number;
}

export interface PartnerArc {
  id: string;
  from: string;
  to: string;
  d: string;
  midX: number;
  midY: number;
  kind: 'combo' | 'cross' | 'future' | 'apex';
  label?: string;
  step?: number;
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function buildPartnerArcs(layout: TreeLayout, pairs: PartnerArcInput[]): PartnerArc[] {
  const byId = new Map<string, Placement>();
  for (const item of layout.items) {
    const key = item.leaf?.id || item.future?.id;
    if (key) byId.set(key, item);
  }

  const arcs: PartnerArc[] = [];
  const seen = new Set<string>();

  pairs.forEach((pair, idx) => {
    const a = byId.get(pair.from);
    const b = byId.get(pair.to);
    if (!a || !b || a === b) return;
    const kind = pair.kind || 'cross';
    const dedup = `${pair.from}->${pair.to}:${kind}`;
    if (seen.has(dedup)) return;
    seen.add(dedup);

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (!Number.isFinite(dist) || dist < 1) return;

    const clip = (p: Placement) => 1 / Math.max(Math.abs(dx) / (p.w / 2 + 2), Math.abs(dy) / (p.h / 2 + 2));
    const sx = a.x + dx * clip(a);
    const sy = a.y + dy * clip(a);
    const ex = b.x - dx * clip(b);
    const ey = b.y - dy * clip(b);
    const lift = Math.min(220, dist * (0.1 + (idx % 3) * 0.025)) * (idx % 2 ? 1 : -1);
    const ox = (-dy / dist) * lift;
    const oy = (dx / dist) * lift;
    const c1x = sx + (ex - sx) / 3 + ox;
    const c1y = sy + (ey - sy) / 3 + oy;
    const c2x = ex - (ex - sx) / 3 + ox;
    const c2y = ey - (ey - sy) / 3 + oy;
    const midX = (sx + 3 * c1x + 3 * c2x + ex) / 8;
    const midY = (sy + 3 * c1y + 3 * c2y + ey) / 8;

    arcs.push({
      id: dedup,
      from: pair.from,
      to: pair.to,
      d: `M${r1(sx)} ${r1(sy)} C${r1(c1x)} ${r1(c1y)} ${r1(c2x)} ${r1(c2y)} ${r1(ex)} ${r1(ey)}`,
      midX: r1(midX),
      midY: r1(midY),
      kind,
      label: pair.label,
      step: pair.step,
    });
  });

  return arcs;
}

export function Navigator({
  layout,
  camera,
  view,
  selected,
  partners,
  onMove,
}: {
  layout: TreeLayout;
  camera: Camera;
  view: Frame;
  selected?: Placement;
  partners: Set<string>;
  onMove: (x: number, y: number) => void;
}) {
  const { width, height } = layout;
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);

  const project = (clientX: number, clientY: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    onMove(nx * width, ny * height);
  };

  const vpX = Math.max(0, -camera.x / camera.scale);
  const vpY = Math.max(0, -camera.y / camera.scale);
  const vpW = Math.max(0, Math.min(width, (view.w - camera.x) / camera.scale) - vpX);
  const vpH = Math.max(0, Math.min(height, (view.h - camera.y) / camera.scale) - vpY);

  return (
    <button
      type="button"
      style={{ touchAction: 'none' }}
      className="sk-navigator"
      aria-label="战术小地图，点击或拖动平移定位"
      title="点击或拖动平移星穹画布"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        dragging.current = true;
        project(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging.current) project(e.clientX, e.clientY);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerLeave={() => {
        dragging.current = false;
      }}
    >
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {layout.territories?.map((box) => (
          <rect
            key={box.id}
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            rx={36}
            fill={box.accent}
            fillOpacity=".18"
            stroke={box.accent}
            strokeOpacity=".8"
            strokeWidth=".8"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {layout.items
          .filter((p) => p.leaf || p.future)
          .map((p) => {
            const lit = Boolean(p.leaf?.lit);
            const hot = partners.has(p.leaf?.id || p.future?.id || '');
            return (
              <circle
                key={p.id}
                cx={p.x}
                cy={p.y}
                r={p.kind === 'apex' ? 86 : 52}
                fill={hot ? '#7ef2e2' : lit ? '#ffd06a' : p.future ? '#77d7cf' : '#857d6a'}
              />
            );
          })}
        <rect
          x={vpX}
          y={vpY}
          width={vpW}
          height={vpH}
          vectorEffect="non-scaling-stroke"
          stroke="#ffe29c"
          strokeWidth={1.6}
          fill="#f5d28822"
        />
        {selected && <circle cx={selected.x} cy={selected.y} r={76} fill="#96fff5" />}
      </svg>
    </button>
  );
}
