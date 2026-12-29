import React from 'react';
import { overviewBounds, routeColor, type CityLayout, type Focus } from './layout';
import { lights, type CityRoute } from './model';

/** Lightweight 2.5D vector fallback rendered automatically if WebGL context is unavailable. */
export function FallbackCity({
  layout,
  routes,
  focus,
  onSelect,
}: {
  layout: CityLayout;
  routes: CityRoute[];
  focus: Focus;
  onSelect: (next: Focus) => void;
}) {
  const [x, y, w, h] = overviewBounds(layout);
  return (
    <svg
      className="mc-flat"
      viewBox={`${x} ${y} ${w} ${h}`}
      width="100%"
      height="100%"
      role="img"
      aria-label="2D Floating-Island City Fallback Map"
    >
      <rect x={x} y={y} width={w} height={h} fill="#081828" />
      {routes.map((r, idx) => {
        const a = layout.plots.get(r.from);
        const b = layout.plots.get(r.to);
        if (!a || !b) return null;
        return (
          <line
            key={`${r.from}-${r.to}-${idx}`}
            x1={a.x}
            y1={a.z}
            x2={b.x}
            y2={b.z}
            stroke={routeColor(r)}
            strokeWidth={0.9}
            strokeOpacity={0.62}
          />
        );
      })}
      {layout.towns.map((t) => {
        const active = focus?.type === 'town' && focus.id === t.key;
        return (
          <g key={t.key} style={{ cursor: 'pointer' }} onClick={() => onSelect({ type: 'town', id: t.key })}>
            <circle
              cx={t.x}
              cy={t.z}
              r={t.radius}
              fill="#193d45"
              stroke={active ? '#fff2b2' : t.color}
              strokeWidth={active ? 2 : 1.1}
            />
            <text
              x={t.x}
              y={t.z + t.radius + 7}
              textAnchor="middle"
              fill="#e2f2ff"
              fontSize={5.5}
              fontWeight={600}
            >
              {t.name}
            </text>
          </g>
        );
      })}
      {[...layout.plots.values()].map((p) => {
        const active = focus?.type === 'site' && focus.id === p.site.id;
        return (
          <rect
            key={p.site.id}
            x={p.x - p.w / 2}
            y={p.z - p.d / 2}
            width={p.w}
            height={p.d}
            rx={0.6}
            fill={active ? '#7ae8ff' : lights[p.site.status]}
            stroke="#06121d"
            strokeWidth={0.5}
            style={{ cursor: 'pointer' }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect({ type: 'site', id: p.site.id });
            }}
          >
            <title>{p.site.name}</title>
          </rect>
        );
      })}
    </svg>
  );
}
