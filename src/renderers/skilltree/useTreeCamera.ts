import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as RPointer, KeyboardEvent as RKey, RefObject } from 'react';
import {
  fit,
  frameItems,
  limit,
  zoomAt,
  type Camera,
  type Frame,
  type Placement,
  type TreeLayout,
} from './skillLayout';

interface Point {
  x: number;
  y: number;
}

const territoryRatios = { far: 1, mid: 1.9, near: 3.1 };
const fanRatios = { far: 1, mid: 2.2, near: 3.6 };
const verticalRatios = { far: 1, mid: 1.9, near: 3.0 };

const separation = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function useStageSize(stage: RefObject<HTMLDivElement | null>, panelOpen: boolean) {
  const [view, set] = useState<Frame>({ w: 1200, h: 720 });
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w && h) set((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [stage, panelOpen]);
  return view;
}

export function useTreeCamera(
  ref: RefObject<SVGSVGElement | null>,
  layout: TreeLayout,
  view: Frame,
  key: string,
) {
  const territory = layout.layoutStyle === 'territory';
  const ratios = territory ? territoryRatios : layout.layoutStyle === 'fan' ? fanRatios : verticalRatios;
  const [camera, show] = useState<Camera>(() => fit(layout, view));
  const current = useRef(camera);
  const pointers = useRef(new Map<number, Point>());
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);

  const apply = useCallback((next: Camera) => {
    current.current = next;
    show(next);
  }, []);

  const reset = useCallback(() => apply(fit(layout, view)), [layout, view, apply]);
  const last = useRef({ view, layout, key });

  useLayoutEffect(() => {
    const prev = last.current;
    last.current = { view, layout, key };
    const c = current.current;
    if (prev.key !== key || c.scale <= fit(prev.layout, prev.view).scale + 0.0001) {
      reset();
    } else {
      apply(
        limit(
          {
            scale: Math.max(c.scale, fit(layout, view).scale),
            x: c.x + (view.w - prev.view.w) / 2,
            y: c.y + (view.h - prev.view.h) / 2,
          },
          layout,
          view,
        ),
      );
    }
  }, [key, layout.width, layout.height, view.w, view.h, apply, reset, layout, view]);

  const frame = useCallback(
    (parts: Placement[], minScale?: number) => {
      const base = fit(layout, view).scale;
      if (minScale === undefined && parts.length === 1) {
        const [p] = parts;
        const maxSingle = Math.min(view.w / (p.w + 48), view.h / (p.h + 48));
        const preferred = Math.min(base * 5.2, Math.max(base * ratios.near, 0.92));
        const scale = Math.max(base, Math.min(preferred, maxSingle));
        apply(limit({ scale, x: view.w / 2 - p.x * scale, y: view.h / 2 - p.y * scale }, layout, view));
        return;
      }
      apply(frameItems(parts, layout, view, minScale ?? 0));
    },
    [apply, layout, view, ratios.near],
  );

  const center = useCallback(
    (x: number, y: number) => {
      const base = fit(layout, view).scale;
      const cur = current.current.scale;
      const scale = cur > base * 1.05 ? cur : base * ratios.mid;
      apply(limit({ scale, x: view.w / 2 - x * scale, y: view.h / 2 - y * scale }, layout, view));
    },
    [apply, layout, view, ratios.mid],
  );

  const zoom = useCallback(
    (factor: number, point: Point = { x: view.w / 2, y: view.h / 2 }) => {
      apply(zoomAt(current.current, layout, view, point, factor));
    },
    [apply, layout, view],
  );

  const zoomToRatio = useCallback(
    (ratio: number, anchor?: Point) => {
      const baseCam = fit(layout, view);
      if (ratio <= 1.01 && !anchor) {
        apply(baseCam);
        return;
      }
      const maxScale = Math.max(5.5, baseCam.scale * 7.5);
      const targetScale = Math.min(maxScale, Math.max(baseCam.scale, baseCam.scale * ratio));
      const c = current.current;
      const worldX = anchor ? anchor.x : (view.w / 2 - c.x) / c.scale;
      const worldY = anchor ? anchor.y : (view.h / 2 - c.y) / c.scale;
      apply(
        limit(
          {
            scale: targetScale,
            x: view.w / 2 - worldX * targetScale,
            y: view.h / 2 - worldY * targetScale,
          },
          layout,
          view,
        ),
      );
    },
    [apply, layout, view],
  );

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = svg.getBoundingClientRect();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.h : 1);
      zoom(Math.exp(Math.max(-0.5, Math.min(0.5, -delta * (e.ctrlKey ? 0.012 : 0.0025)))), {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    };
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => svg.removeEventListener('wheel', wheel);
  }, [ref, view, zoom]);

  const pan = (dx: number, dy: number) => {
    const c = current.current;
    apply(limit({ ...c, x: c.x + dx, y: c.y + dy }, layout, view));
  };

  const down = (e: RPointer<SVGSVGElement>) => {
    if (e.button !== 0 || pointers.current.size >= 2) return;
    const pts = pointers.current;
    if (!pts.size) moved.current = false;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size > 1) moved.current = true;
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  };

  const move = (e: RPointer<SVGSVGElement>) => {
    const pts = pointers.current;
    const prev = pts.get(e.pointerId);
    if (!prev) return;
    const at = { x: e.clientX, y: e.clientY };
    if (!moved.current && separation(at, prev) < 5) return;
    moved.current = true;
    setDragging(true);
    const other = [...pts].find(([id]) => id !== e.pointerId)?.[1];
    pts.set(e.pointerId, at);
    if (!other) pan(at.x - prev.x, at.y - prev.y);
    else {
      const rect = e.currentTarget.getBoundingClientRect();
      zoom(Math.max(1, separation(at, other)) / Math.max(1, separation(prev, other)), {
        x: other.x - rect.left,
        y: other.y - rect.top,
      });
    }
  };

  const up = (e: RPointer<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setDragging(false);
  };

  const keyDown = (e: RKey<SVGSVGElement>) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    switch (e.key) {
      case '+':
      case '=':
        zoom(1.25);
        break;
      case '-':
        zoom(0.8);
        break;
      case '0':
        reset();
        break;
      case 'ArrowLeft':
        pan(70, 0);
        break;
      case 'ArrowRight':
        pan(-70, 0);
        break;
      case 'ArrowUp':
        pan(0, 70);
        break;
      case 'ArrowDown':
        pan(0, -70);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  const baseScale = fit(layout, view).scale;
  return {
    camera,
    baseScale,
    frame,
    center,
    percent: Math.round((camera.scale / baseScale) * 100),
    zoom,
    zoomToRatio,
    ratios,
    reset,
    dragging,
    moved,
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: up,
      onLostPointerCapture: up,
      onKeyDown: keyDown,
    },
  };
}
