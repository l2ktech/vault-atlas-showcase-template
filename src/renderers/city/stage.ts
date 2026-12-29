import * as T from 'three';
import { disposeObject } from './blocks';
import { buildBuildings, markerHeight } from './buildings';
import { lampPoint, makeLamps } from './lamps';
import { ground, type CityLayout, type Coord, type Focus, type Plot } from './layout';
import type { CityRoute, CitySite } from './model';
import { buildLandscape } from './terrain';
import { buildTransport, type TransportHandle } from './transport';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface CityPin {
  id: string;
  kind: 'town' | 'site';
  x: number;
  y: number;
  priority: number;
}

export interface CityFrame {
  pins: CityPin[];
  w: number;
  h: number;
  scale: number;
  span: number;
  center: Coord;
  street: boolean;
}

export interface CitySceneInput {
  layout: CityLayout;
  routes: CityRoute[];
  matches: (s: CitySite) => boolean;
  focus: Focus;
  selectedRoute?: CityRoute;
}

export type CameraAction = 'reset' | 'in' | 'out' | 'left' | 'right' | 'sky' | 'top';

interface CameraState {
  x: number;
  z: number;
  scale: number;
  yaw: number;
  pitch: number;
}

type StageHandlers = {
  onFrame: (frame: CityFrame) => void;
  onPick: (id: string | null) => void;
  onHover: (id: string | null, x: number, y: number) => void;
  onLost: () => void;
};

function duskSkyTexture(aspect = 2): T.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const ramp = ctx.createLinearGradient(0, 0, 0, canvas.height);
  ramp.addColorStop(0, '#344e82');
  ramp.addColorStop(0.16, '#bba1ae');
  ramp.addColorStop(0.24, '#f4c899');
  ramp.addColorStop(0.36, '#95aab8');
  ramp.addColorStop(1, '#516878');
  ctx.fillStyle = ramp;
  ctx.fillRect(0, 0, 768, 384);
  ctx.translate(565, 76);
  ctx.scale(2 / Math.max(0.5, aspect), 1);
  ctx.translate(-565, -76);
  const glow = ctx.createRadialGradient(565, 76, 0, 565, 76, 124);
  glow.addColorStop(0, '#fff7cb');
  glow.addColorStop(0.11, '#ffd69899');
  glow.addColorStop(1, '#fdbe8000');
  ctx.fillStyle = glow;
  ctx.fillRect(350, -120, 450, 460);
  const bg = new T.CanvasTexture(canvas);
  bg.colorSpace = T.SRGBColorSpace;
  return bg;
}

export class CityStage {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private plan = new T.OrthographicCamera(-140, 140, 90, -90, 0.5, 1800);
  private perspective = new T.PerspectiveCamera(44, 1, 0.35, 1800);
  private street = false;
  private sky = duskSkyTexture();
  private baseRoot = new T.Group();
  private siteRoot = new T.Group();
  private laneRoot = new T.Group();
  private transportHandle?: TransportHandle;
  private lamps?: ReturnType<typeof makeLamps>;
  private boxes: { p: Plot; box: T.Box3 }[] = [];
  private state?: CitySceneInput;
  private baseSig = '';

  private w = 1;
  private h = 1;
  private fitX = 250;
  private fitY = 175;
  private homeCenterX = 0;
  private homeCenterZ = 8;
  private span = 260;

  private view: CameraState = { x: 0, z: 8, scale: 1, yaw: 0.14, pitch: 0.62 };
  private goal: CameraState = { x: 0, z: 8, scale: 1, yaw: 0.14, pitch: 0.62 };

  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private ray = new T.Raycaster();
  private ev = new AbortController();
  private resize: ResizeObserver;
  private raf = 0;
  private last = 0;
  private lastUi = 0;
  private elapsed = 0;
  private dirty = true;
  private stopped = false;

  private get camera() {
    return this.street ? this.perspective : this.plan;
  }

  constructor(
    private host: HTMLDivElement,
    private handlers: StageHandlers,
  ) {
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(1.8, window.devicePixelRatio || 1));
    this.renderer.setClearColor(0x091d30);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    const canvas = this.renderer.domElement;
    canvas.setAttribute('aria-label', '3D Floating-Island Knowledge City');
    canvas.style.cssText = 'display:block;touch-action:none;width:100%;height:100%;cursor:grab';
    host.appendChild(canvas);

    const hemi = new T.HemisphereLight(0xd4e8ff, 0x597382, 1.65);
    const sun = new T.DirectionalLight(0xffdeaa, 2.4);
    sun.position.set(-140, 220, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 1, far: 720 });
    sun.shadow.normalBias = 0.12;
    sun.shadow.bias = -0.00028;
    sun.shadow.camera.updateProjectionMatrix();

    const rim = new T.DirectionalLight(0x8cbefe, 0.92);
    rim.position.set(85, 52, -130);
    this.scene.add(hemi, sun, rim, this.baseRoot, this.siteRoot, this.laneRoot);

    const opt = { signal: this.ev.signal };
    canvas.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault();
        handlers.onLost();
      },
      opt,
    );
    canvas.addEventListener('pointerdown', this.onDown, opt);
    canvas.addEventListener('pointermove', this.onMove, opt);
    canvas.addEventListener('pointerup', this.onUp, opt);
    canvas.addEventListener('pointercancel', this.onUp, opt);
    canvas.addEventListener('pointerleave', () => handlers.onHover(null, 0, 0), opt);
    canvas.addEventListener('wheel', this.onWheel, { ...opt, passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opt);

    this.resize = new ResizeObserver(this.measure);
    this.resize.observe(host);
    this.measure();
  }

  private home(): CameraState {
    return { x: this.homeCenterX, z: this.homeCenterZ, scale: 1, yaw: 0.12, pitch: 0.62 };
  }

  private baseSpan(): number {
    const aspect = this.w / Math.max(1, this.h);
    return Math.max(this.fitX, this.fitY * aspect);
  }

  private measure = () => {
    this.w = Math.max(1, this.host.clientWidth);
    this.h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(this.w, this.h, false);
    this.sky.dispose();
    this.sky = duskSkyTexture(this.w / this.h);
    this.invalidate();
  };

  private movePlane(dx: number, dy: number): void {
    const unit = this.span / this.w;
    const s = Math.sin(this.view.yaw);
    const c = Math.cos(this.view.yaw);
    const forward = (dy * unit) / Math.sin(this.view.pitch);
    this.goal.x = clamp(this.goal.x - dx * unit * c - forward * s, -220, 220);
    this.goal.z = clamp(this.goal.z + dx * unit * s - forward * c, -220, 220);
  }

  private onDown = (e: PointerEvent) => {
    if (e.button > 2) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.moved = this.pointers.size > 1 ? 10 : 0;
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    this.renderer.domElement.style.cursor = 'grabbing';
    this.handlers.onHover(null, 0, 0);
  };

  private onMove = (e: PointerEvent) => {
    const known = this.pointers.get(e.pointerId);
    if (!known) {
      if (e.pointerType === 'touch') return;
      const id = this.identify(e);
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      this.handlers.onHover(id, e.offsetX, e.offsetY);
      return;
    }
    const dx = e.clientX - known.x;
    const dy = e.clientY - known.y;
    this.moved += Math.hypot(dx, dy);
    if (e.buttons & 2 || e.shiftKey || e.buttons === 4) {
      this.goal.yaw -= dx * 0.006;
      this.goal.pitch = clamp(this.goal.pitch + dy * 0.005, 0.28, 1.5);
    } else if (this.moved > 2) {
      this.movePlane(dx, dy);
    }
    known.x = e.clientX;
    known.y = e.clientY;
    this.invalidate();
  };

  private onUp = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    this.renderer.domElement.style.cursor = 'grab';
    if (e.button === 0 && this.moved < 5) {
      this.handlers.onPick(this.identify(e));
    }
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const start = this.goal.scale;
    const next = clamp(start * Math.exp(-clamp(e.deltaY * 0.0018, -0.5, 0.5)), 0.6, 8);
    this.goal.scale = next;
    this.invalidate();
  };

  private identify(e: PointerEvent): string | null {
    const pt = new T.Vector2((2 * e.offsetX) / this.w - 1, 1 - (2 * e.offsetY) / this.h);
    this.ray.setFromCamera(pt, this.camera);
    let best = Infinity;
    let hit: string | null = null;
    const pos = new T.Vector3();
    for (const { box, p } of this.boxes) {
      if (!this.ray.ray.intersectBox(box, pos)) continue;
      const d = this.camera.position.distanceToSquared(pos);
      if (d < best) {
        best = d;
        hit = p.site.id;
      }
    }
    if (hit) return hit;
    const groundPt = this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -ground), new T.Vector3());
    const island =
      groundPt && this.state?.layout.towns.find((t) => Math.hypot(t.x - groundPt.x, t.z - groundPt.z) <= t.radius * 1.1);
    return island ? 'island:' + island.key : null;
  }

  private invalidate = () => {
    this.dirty = true;
    if (this.ev.signal.aborted) return;
    if (this.stopped) {
      this.view = { ...this.goal };
      this.draw(true);
      return;
    }
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  };

  private tick = (now: number) => {
    this.raf = 0;
    if (this.ev.signal.aborted || this.stopped || !this.state) return;
    const elapsed = Math.min(80, Math.max(16, now - this.last || 16));
    const progress = 1 - Math.exp(-elapsed / 100);
    let moving = false;
    for (const k of ['x', 'z', 'scale', 'pitch', 'yaw'] as const) {
      const delta = this.goal[k] - this.view[k];
      if (Math.abs(delta) > 0.0004) {
        this.view[k] += delta * progress;
        moving = true;
      } else {
        this.view[k] = this.goal[k];
      }
    }
    const project = this.dirty || (moving && now - this.lastUi >= 28);
    this.elapsed += Math.min(0.1, elapsed * 0.001);
    this.last = now;
    this.draw(project);
    if (project) this.lastUi = now;
    this.raf = requestAnimationFrame(this.tick);
  };

  private draw(project: boolean): void {
    if (!this.state || this.w <= 1 || this.h <= 1) return;
    if (project) {
      const { yaw, pitch, scale, x, z } = this.view;
      this.span = this.baseSpan() / scale;
      const half = this.span / 2;
      this.plan.left = -half;
      this.plan.right = half;
      this.plan.top = (half * this.h) / this.w;
      this.plan.bottom = -this.plan.top;

      const lift = this.street ? 7 : 3;
      const dist = this.street ? Math.max(46, (this.span * this.h) / this.w / 0.85) : 520;
      const r = dist * Math.cos(pitch);
      if (this.street) {
        this.perspective.aspect = this.w / this.h;
        this.scene.background = this.sky;
        this.scene.fog = new T.Fog(0x88a8b8, dist * 1.1, dist + 300);
      } else {
        this.scene.background = null;
        this.scene.fog = null;
      }
      this.camera.position.set(x + r * Math.sin(yaw), dist * Math.sin(pitch) + lift, z + r * Math.cos(yaw));
      this.camera.lookAt(x, lift, z);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      this.emitPins();
    }
    this.transportHandle?.tick(this.elapsed);
    this.lamps?.(this.elapsed, this.w / this.span, this.renderer.getPixelRatio(), !this.stopped);
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  }

  private emitPins(): void {
    if (!this.state) return;
    const { layout, focus } = this.state;
    const pins: CityPin[] = [];
    const pt = new T.Vector3();
    const project = (x: number, y: number, z: number) => {
      pt.set(x, y, z).project(this.camera);
      return { x: ((pt.x + 1) * this.w) / 2, y: ((1 - pt.y) * this.h) / 2, z: pt.z };
    };

    const showSites = this.span < 205 || Boolean(focus);
    for (const t of layout.towns) {
      const south = project(t.x, ground, t.z + t.radius * 1.06);
      if (south.z >= -1 && south.z <= 1 && south.x > 16 && south.x < this.w - 16 && south.y > 24 && south.y < this.h - 24) {
        pins.push({
          id: t.key,
          kind: 'town',
          x: south.x,
          y: south.y,
          priority: focus?.type === 'town' && focus.id === t.key ? 120 : 90,
        });
      }
      if (!showSites) continue;
      for (const p of t.plots) {
        const chosen = focus?.type === 'site' && focus.id === p.site.id;
        const inFocusTown = focus?.type === 'town' && focus.id === t.key;
        if (!chosen && !inFocusTown && this.span >= 175 && p.site.category === 'project') continue;
        const lp = lampPoint(p);
        const roof = project(lp.x, lp.y + 0.6, lp.z);
        if (roof.z < -1 || roof.z > 1 || roof.x < 12 || roof.x > this.w - 12 || roof.y < 16 || roof.y > this.h - 16) continue;
        pins.push({
          id: p.site.id,
          kind: 'site',
          x: roof.x,
          y: roof.y,
          priority: chosen ? 150 : p.site.status === 'warn' ? 105 : 70,
        });
      }
    }

    this.handlers.onFrame({
      pins,
      w: this.w,
      h: this.h,
      scale: this.view.scale,
      span: this.span,
      center: { x: this.view.x, z: this.view.z },
      street: this.street,
    });
  }

  update(next: CitySceneInput): void {
    const first = !this.state;
    const prevFocus = this.state?.focus;
    this.state = next;

    const { layout, routes, matches, focus, selectedRoute } = next;
    if (layout.towns.length) {
      const minX = Math.min(...layout.towns.map((t) => t.x - t.radius * 1.15));
      const maxX = Math.max(...layout.towns.map((t) => t.x + t.radius * 1.15));
      const minZ = Math.min(...layout.towns.map((t) => t.z - t.radius * 1.15));
      const maxZ = Math.max(...layout.towns.map((t) => t.z + t.radius * 1.15));
      this.homeCenterX = (minX + maxX) / 2;
      this.homeCenterZ = (minZ + maxZ) / 2;
      this.fitX = Math.max(210, (maxX - minX) * 1.16);
      this.fitY = Math.max(150, (maxZ - minZ) * Math.sin(0.62) * 1.24 + 34);
    }

    const sig = layout.towns.map((t) => `${t.key}:${t.x}:${t.z}:${t.radius}:${t.plots.length}`).join(',');
    if (this.baseSig !== sig) {
      disposeObject(this.baseRoot);
      this.baseRoot = new T.Group();
      this.scene.add(this.baseRoot);
      buildLandscape(this.baseRoot, layout);
      this.baseSig = sig;
    }

    disposeObject(this.siteRoot);
    disposeObject(this.laneRoot);
    this.siteRoot = new T.Group();
    this.laneRoot = new T.Group();
    this.scene.add(this.siteRoot, this.laneRoot);

    buildBuildings(this.siteRoot, layout, matches);
    this.transportHandle = buildTransport(this.laneRoot, layout, routes, selectedRoute);
    this.lamps = makeLamps(this.siteRoot, layout, matches);

    this.boxes = [];
    for (const p of layout.plots.values()) {
      const r = Math.max(p.w, p.d) * 0.56;
      this.boxes.push({
        p,
        box: new T.Box3(
          new T.Vector3(p.x - r, ground, p.z - r),
          new T.Vector3(p.x + r, markerHeight(p), p.z + r),
        ),
      });
      const chosen = focus?.type === 'site' && focus.id === p.site.id;
      if (chosen) {
        const ring = new T.Mesh(
          new T.RingGeometry(r + 0.35, r + 0.78, 36),
          new T.MeshBasicMaterial({ color: '#7ae8ff', side: T.DoubleSide }),
        );
        ring.position.set(p.x, ground + 0.36, p.z);
        ring.rotation.x = -Math.PI / 2;
        this.siteRoot.add(ring);
      }
    }

    this.renderer.shadowMap.needsUpdate = true;
    const focusChanged = prevFocus?.type !== focus?.type || prevFocus?.id !== focus?.id;
    if (first) {
      this.goal = this.home();
      this.view = { ...this.goal };
    } else if (focusChanged) {
      this.fly(focus);
    }
    this.invalidate();
  }

  fly(focus: Focus): void {
    this.street = false;
    const map = this.state?.layout;
    if (!map) return;
    if (focus?.type === 'site') {
      const p = map.plots.get(focus.id);
      if (p) {
        this.goal = { x: p.x, z: p.z, scale: 2.5, yaw: p.a + 0.4, pitch: 0.72 };
      }
    } else if (focus?.type === 'town') {
      const t = map.towns.find((item) => item.key === focus.id);
      if (t) {
        this.goal = { x: t.x, z: t.z, scale: 1.75, yaw: 0.14, pitch: 0.66 };
      }
    } else {
      this.goal = this.home();
    }
    this.invalidate();
  }

  action(a: CameraAction): void {
    switch (a) {
      case 'reset':
        this.street = false;
        this.goal = this.home();
        break;
      case 'in':
        this.goal.scale = clamp(this.goal.scale * 1.35, 0.6, 8);
        break;
      case 'out':
        this.goal.scale = clamp(this.goal.scale / 1.35, 0.6, 8);
        break;
      case 'left':
        this.goal.yaw -= Math.PI / 6;
        break;
      case 'right':
        this.goal.yaw += Math.PI / 6;
        break;
      case 'top':
        this.street = false;
        this.goal.pitch = 1.44;
        break;
      case 'sky':
        this.street = !this.street;
        this.goal.pitch = this.street ? 0.25 : 0.62;
        if (this.street) this.goal.scale = clamp(Math.max(this.goal.scale, 1.85), 1.4, 4);
        break;
    }
    this.invalidate();
  }

  pause(stopped: boolean): void {
    this.stopped = stopped;
    if (stopped) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
    this.invalidate();
  }

  destroy(): void {
    this.ev.abort();
    this.resize.disconnect();
    cancelAnimationFrame(this.raf);
    this.sky.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
