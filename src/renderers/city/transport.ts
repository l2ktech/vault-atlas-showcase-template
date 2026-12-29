import * as T from 'three';
import { Batch } from './blocks';
import { lampPoint } from './lamps';
import {
  distance,
  ground,
  routeBasis,
  routeColor,
  world,
  type CityLayout,
  type Coord,
  type Plot,
  type Town,
} from './layout';
import { hash, routePower, type CityRoute } from './model';

export interface RouteSlot {
  index: number;
  total: number;
}

export const LANE_SPEEDS = {
  air: 24,
  rail: 13.5,
  road: 8.2,
  sea: 3.8,
} as const;

export interface TransportHandle {
  tick: (seconds: number) => void;
}

const yAxis = new T.Vector3(0, 1, 0);
const vec3 = (p: Coord, y = ground + 0.18) => new T.Vector3(p.x, y, p.z);
const ROAD_Y = ground + 0.42;
const RAIL_Y = ground + 2.24;

export function routeSlots(routes: CityRoute[], layout: CityLayout): Map<CityRoute, RouteSlot> {
  const buckets = new Map<string, CityRoute[]>();
  for (const r of routes) {
    const a = layout.plots.get(r.from);
    const b = layout.plots.get(r.to);
    if (!a || !b) continue;
    const pair = [a.site.town, b.site.town].sort().join('|');
    const key = `${r.lane}:${pair}`;
    const list = buckets.get(key) ?? [];
    list.push(r);
    buckets.set(key, list);
  }
  const map = new Map<CityRoute, RouteSlot>();
  for (const list of buckets.values()) {
    list.forEach((r, index) => map.set(r, { index, total: list.length }));
  }
  return map;
}

function port(t: Town, target: Town, y: number): T.Vector3 {
  const angle = Math.atan2(target.z - t.z, target.x - t.x);
  const r = t.radius * 0.94;
  return new T.Vector3(t.x + Math.cos(angle) * r, y, t.z + Math.sin(angle) * r);
}

function streetStem(t: Town, p: Plot, y: number): T.Vector3[] {
  const side = p.u > 0 ? -1 : 1;
  const edge = Math.min(p.w * 0.48, t.step * 0.28);
  const x = p.u + side * t.step * 0.5;
  return [
    vec3(world(t, p.u + side * edge, p.v), Math.min(y, ground + 0.55)),
    vec3(world(t, x, p.v), y),
    vec3(t, y),
  ];
}

function polylineCurve(points: T.Vector3[]): T.CurvePath<T.Vector3> {
  const compact: T.Vector3[] = [];
  for (const pt of points) {
    if (!compact.length || compact[compact.length - 1].distanceTo(pt) > 0.02) compact.push(pt);
  }
  const path = new T.CurvePath<T.Vector3>();
  for (let i = 1; i < compact.length; i++) path.add(new T.LineCurve3(compact[i - 1], compact[i]));
  if (!path.curves.length) path.add(new T.LineCurve3(points[0], points[points.length - 1]));
  return path;
}

function pointToSegDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return { dist: Math.hypot(px - ax, pz - az), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return { dist: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), t };
}

function seaCurve(
  layout: CityLayout,
  left: Town,
  right: Town,
  spread: number,
  seed: number,
): T.Curve<T.Vector3> {
  const seaY = 0.16;
  const startAngle = Math.atan2(right.z - left.z, right.x - left.x);
  const endAngle = Math.atan2(left.z - right.z, left.x - right.x);
  const start = new T.Vector3(
    left.x + Math.cos(startAngle) * left.radius * 1.16,
    seaY,
    left.z + Math.sin(startAngle) * left.radius * 1.16,
  );
  const end = new T.Vector3(
    right.x + Math.cos(endAngle) * right.radius * 1.16,
    seaY,
    right.z + Math.sin(endAngle) * right.radius * 1.16,
  );

  const pts = [start, end];
  for (const obs of layout.towns) {
    if (obs === left || obs === right) continue;
    const { dist, t } = pointToSegDist(obs.x, obs.z, start.x, start.z, end.x, end.z);
    if (t > 0.05 && t < 0.95 && dist < obs.radius * 1.28) {
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const sign = spread !== 0 ? Math.sign(spread) : seed % 2 === 0 ? 1 : -1;
      const avoidR = obs.radius * 1.38 + 6;
      pts.splice(1, 0, new T.Vector3(obs.x + nx * avoidR * sign, seaY, obs.z + nz * avoidR * sign));
      break;
    }
  }

  if (pts.length === 2) {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const bend = (Math.min(12, len * 0.08) + Math.abs(spread) * 2.2) * (seed % 2 === 0 ? 1 : -1);
    pts.splice(1, 0, new T.Vector3((start.x + end.x) / 2 + nx * bend, seaY, (start.z + end.z) / 2 + nz * bend));
  }

  return new T.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
}

export function buildTrack(
  layout: CityLayout,
  a: Plot,
  b: Plot,
  r: CityRoute,
  slot?: RouteSlot,
): T.Curve<T.Vector3> {
  const left = layout.towns.find((t) => t.key === a.site.town)!;
  const right = layout.towns.find((t) => t.key === b.site.town)!;
  const spread = slot && slot.total > 1 ? slot.index - (slot.total - 1) / 2 : 0;

  if (r.lane === 'air') {
    const la = lampPoint(a);
    const lb = lampPoint(b);
    const start = new T.Vector3(la.x, la.y, la.z);
    const end = new T.Vector3(lb.x, lb.y, lb.z);
    const span = Math.hypot(end.x - start.x, end.z - start.z);
    const flip = r.from > r.to ? -1 : 1;
    const dx = (end.x - start.x) * flip;
    const dz = (end.z - start.z) * flip;
    const dLen = Math.hypot(dx, dz) || 1;
    const perp = new T.Vector3(-dz / dLen, 0, dx / dLen);
    const mid = start.clone().lerp(end, 0.5).addScaledVector(perp, spread * 3.4);
    mid.y = Math.max(start.y, end.y) + Math.min(36, span * 0.22 + 9) + Math.abs(spread) * 1.8;
    return new T.QuadraticBezierCurve3(start, mid, end);
  }

  if (r.lane === 'sea' && left !== right) {
    return seaCurve(layout, left, right, spread, hash(r.from + r.to + r.name));
  }

  const y = (r.lane === 'rail' ? RAIL_Y : ROAD_Y) + (slot ? (slot.index % 4) * 0.08 : 0);
  if (left === right) {
    return polylineCurve([
      vec3(a, ground + 0.42),
      vec3({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, y),
      vec3(b, ground + 0.42),
    ]);
  }

  const startStem = streetStem(left, a, y);
  const endStem = streetStem(right, b, y).reverse();
  const pFrom = port(left, right, y);
  const pTo = port(right, left, y);
  return polylineCurve([...startStem, pFrom, pTo, ...endStem]);
}

function buildBridge(batch: Batch, p: T.Vector3, q: T.Vector3, isRail: boolean): void {
  const forward = q.clone().sub(p);
  const length = forward.length();
  if (length < 0.2) return;
  const normal = new T.Vector3(q.z - p.z, 0, p.x - q.x).normalize();
  const mid = p.clone().lerp(q, 0.5);
  const yaw = Math.atan2(forward.x, forward.z);
  batch.block('box', mid.x, p.y - 0.24, mid.z, isRail ? 1.18 : 1.0, 0.24, length + 0.25, isRail ? '#4c6476' : '#334858', yaw);
  for (const sign of [-1, 1]) {
    const off = normal.clone().multiplyScalar(sign * (isRail ? 0.38 : 0.44));
    batch.beam(p.clone().add(off), q.clone().add(off), isRail ? 0.1 : 0.06, isRail ? '#d3c09d' : '#7ba4ba', true);
  }
  for (let i = 4; i < length - 2; i += 7) {
    const m = p.clone().lerp(q, i / length);
    batch.block('round', m.x, 0, m.z, 0.42, p.y - 0.18, 0.42, '#61747a');
    batch.block('box', m.x, p.y - 0.46, m.z, 1.12, 0.26, 0.42, '#899197', yaw);
    if (i % 14 === 4) {
      batch.block('light', m.x + 0.56 * normal.x, p.y + 0.12, m.z + 0.56 * normal.z, 0.13, 0.1, 0.13, '#ffe1a1');
    }
  }
}

type Seg = { matrix: T.Matrix4; color: T.Color };
const segPos = new T.Vector3();
const segScale = new T.Vector3();
const segQuat = new T.Quaternion();

function pushSeg(list: Seg[], p: T.Vector3, q: T.Vector3, width: number, color: string): void {
  const dir = q.clone().sub(p);
  if (dir.lengthSq() < 0.0001) return;
  segPos.lerpVectors(p, q, 0.5);
  segScale.set(width, dir.length(), width);
  segQuat.setFromUnitVectors(yAxis, dir.normalize());
  list.push({ matrix: new T.Matrix4().compose(segPos, segQuat, segScale), color: new T.Color(color) });
}

export function buildTransport(
  root: T.Group,
  layout: CityLayout,
  routes: CityRoute[],
  selectedRoute?: CityRoute,
): TransportHandle {
  const construction = new Batch();
  const bridgeSeen = new Set<string>();
  const slots = routeSlots(routes, layout);
  const townIndex = new Map(layout.towns.map((t) => [t.key, t]));

  const primarySegs: Seg[] = [];
  const secondarySegs: Seg[] = [];

  type Motion = {
    route: CityRoute;
    curve: T.Curve<T.Vector3>;
    color: string;
    length: number;
    phase: number;
  };
  const trains: Motion[] = [];
  const ships: Motion[] = [];
  const pulses: Motion[] = [];

  for (const r of routes) {
    const a = layout.plots.get(r.from);
    const b = layout.plots.get(r.to);
    if (!a || !b) continue;
    const left = townIndex.get(a.site.town);
    const right = townIndex.get(b.site.town);
    if (!left || !right) continue;
    const cross = left !== right;
    const isAir = r.lane === 'air';
    const isSea = r.lane === 'sea' && cross;
    const accent = isSea ? '#38bdf8' : routeColor(r);
    const curve = buildTrack(layout, a, b, r, slots.get(r));
    const length = curve.getLength();
    if (length < 0.2) continue;

    if (!isAir && !isSea && cross) {
      const bridgeKey = [left.key, right.key].sort().join('|') + ':' + r.lane;
      if (!bridgeSeen.has(bridgeKey)) {
        bridgeSeen.add(bridgeKey);
        const by = r.lane === 'rail' ? RAIL_Y : ROAD_Y;
        buildBridge(construction, port(left, right, by), port(right, left, by), r.lane === 'rail');
      }
    }

    const pts = curve instanceof T.CurvePath
      ? curve.curves.map((c) => c.getPoint(0)).concat(curve.getPoint(1))
      : curve.getPoints(32);
    const isHigh = selectedRoute === r || routeBasis(r) === 'live' || r.status === 'warn' || r.status === 'bad';
    const target = isHigh ? primarySegs : secondarySegs;
    const width = isHigh ? (isSea ? 0.34 : 0.2) : 0.12;
    for (let i = 1; i < pts.length; i++) pushSeg(target, pts[i - 1], pts[i], width, accent);

    const phase = (hash(r.from + r.to + r.name) % 397) / 397;
    const motion: Motion = { route: r, curve, color: accent, length, phase };
    if (isSea && length > 10) ships.push(motion);
    else if (r.lane === 'rail' && length > 14 && isHigh) trains.push(motion);
    else if (isHigh) pulses.push(motion);
  }

  construction.flush(root);

  const flush = (list: Seg[], opacity: number, order: number) => {
    if (!list.length) return;
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false }),
      list.length,
    );
    list.forEach((s, i) => {
      mesh.setMatrixAt(i, s.matrix);
      mesh.setColorAt(i, s.color);
    });
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    root.add(mesh);
  };
  flush(secondarySegs, 0.45, 1);
  flush(primarySegs, 0.92, 3);

  const trainCap = trains.slice(0, 16);
  const shipCap = ships.slice(0, 12);
  const pulseCap = pulses.slice(0, 48);

  const carBody = new T.InstancedMesh(
    new T.BoxGeometry(0.84, 0.7, 2.4),
    new T.MeshLambertMaterial(),
    Math.max(1, trainCap.length * 4),
  );
  const shipHull = new T.InstancedMesh(
    new T.BoxGeometry(1.9, 0.56, 5.2),
    new T.MeshLambertMaterial(),
    Math.max(1, shipCap.length),
  );
  const shipDeck = new T.InstancedMesh(
    new T.BoxGeometry(1.4, 0.72, 2.8),
    new T.MeshLambertMaterial(),
    Math.max(1, shipCap.length),
  );
  const pulseSpheres = new T.InstancedMesh(
    new T.SphereGeometry(0.36, 7, 5),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.94, depthWrite: false }),
    Math.max(1, pulseCap.length * 3),
  );

  for (let i = 0; i < trainCap.length * 4; i++) {
    carBody.setColorAt(i, new T.Color(i % 4 === 0 ? '#ff9f43' : '#e7efec'));
  }
  for (let i = 0; i < shipCap.length; i++) {
    shipHull.setColorAt(i, new T.Color('#1d4e89'));
    shipDeck.setColorAt(i, new T.Color(i % 2 === 0 ? '#f59e0b' : '#38bdf8'));
  }
  for (let i = 0; i < pulseCap.length * 3; i++) {
    pulseSpheres.setColorAt(i, new T.Color(i % 3 === 0 ? '#fff5db' : pulseCap[Math.floor(i / 3)].color));
  }

  carBody.count = trainCap.length * 4;
  shipHull.count = shipCap.length;
  shipDeck.count = shipCap.length;
  pulseSpheres.count = pulseCap.length * 3;

  for (const m of [carBody, shipHull, shipDeck, pulseSpheres]) {
    m.frustumCulled = false;
    root.add(m);
  }

  const obj = new T.Object3D();
  const pt = new T.Vector3();
  const nextPt = new T.Vector3();

  const tick = (seconds: number) => {
    for (let i = 0; i < trainCap.length; i++) {
      const m = trainCap[i];
      for (let j = 0; j < 4; j++) {
        const s = ((seconds * LANE_SPEEDS.rail + m.phase * m.length) % (m.length + 12)) - j * 2.6;
        const t = Math.min(1, Math.max(0, s / m.length));
        pt.copy(m.curve.getPoint(t));
        nextPt.copy(m.curve.getPoint(Math.min(1, t + 1 / m.length)));
        obj.position.set(pt.x, pt.y + 0.42, pt.z);
        obj.rotation.set(0, Math.atan2(nextPt.x - pt.x, nextPt.z - pt.z), 0);
        obj.scale.setScalar(s < 0 || s > m.length ? 0 : 1);
        obj.updateMatrix();
        carBody.setMatrixAt(i * 4 + j, obj.matrix);
      }
    }
    for (let i = 0; i < shipCap.length; i++) {
      const m = shipCap[i];
      const t = (m.phase + (seconds * LANE_SPEEDS.sea) / Math.max(36, m.length)) % 1;
      pt.copy(m.curve.getPoint(t));
      nextPt.copy(m.curve.getPoint(Math.min(1, t + 1.2 / Math.max(20, m.length))));
      const yaw = Math.atan2(nextPt.x - pt.x, nextPt.z - pt.z);
      const bob = Math.sin(seconds * 2.2 + m.phase * 10) * 0.03;
      obj.position.set(pt.x, 0.28 + bob, pt.z);
      obj.rotation.set(0, yaw, 0);
      obj.scale.setScalar(1);
      obj.updateMatrix();
      shipHull.setMatrixAt(i, obj.matrix);

      obj.position.set(pt.x, 0.78 + bob, pt.z);
      obj.updateMatrix();
      shipDeck.setMatrixAt(i, obj.matrix);
    }
    for (let i = 0; i < pulseCap.length; i++) {
      const m = pulseCap[i];
      const air = m.route.lane === 'air';
      const spd = air ? LANE_SPEEDS.air : LANE_SPEEDS.road;
      const t = (m.phase + (seconds * spd) / Math.max(28, m.length)) % 1;
      for (let j = 0; j < 3; j++) {
        const pos = t - (j * 0.65) / m.length;
        pt.copy(m.curve.getPoint(Math.max(0, pos)));
        obj.position.set(pt.x, pt.y + (air ? 0 : 0.18), pt.z);
        obj.rotation.set(0, 0, 0);
        obj.scale.setScalar(pos < 0 ? 0 : (air ? 1.45 : 1.1) * (1 - j * 0.22));
        obj.updateMatrix();
        pulseSpheres.setMatrixAt(i * 3 + j, obj.matrix);
      }
    }
    if (trainCap.length) carBody.instanceMatrix.needsUpdate = true;
    if (shipCap.length) {
      shipHull.instanceMatrix.needsUpdate = true;
      shipDeck.instanceMatrix.needsUpdate = true;
    }
    if (pulseCap.length) pulseSpheres.instanceMatrix.needsUpdate = true;
  };

  tick(0);
  return { tick };
}
