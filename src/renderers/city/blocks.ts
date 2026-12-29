import * as T from 'three';

// GPU InstancedMesh batcher so thousands of static architectural pieces render in ~10 draw calls.
export type BlockKind =
  | 'box'
  | 'light'
  | 'glass'
  | 'round'
  | 'tube'
  | 'cone'
  | 'pyramid'
  | 'stone'
  | 'sphere'
  | 'leaf'
  | 'disk'
  | 'stripe';

export type BlockColor = T.ColorRepresentation;
type Piece = { matrix: T.Matrix4; color: T.Color };

const vec = new T.Vector3();
const scale = new T.Vector3();
const quat = new T.Quaternion();
const angles = new T.Euler();
const yAxis = new T.Vector3(0, 1, 0);

function facadeMaterial(): T.ShaderMaterial {
  return new T.ShaderMaterial({
    vertexShader: `
      varying float depth;
      varying vec3 localPos;
      varying vec3 side;
      varying vec3 tint;
      varying float seed;
      void main() {
        vec3 size = vec3(
          length(instanceMatrix[0].xyz),
          length(instanceMatrix[1].xyz),
          length(instanceMatrix[2].xyz)
        );
        localPos = position * size;
        localPos.y += size.y * 0.5;
        side = normal;
        tint = instanceColor;
        seed = dot(instanceMatrix[3].xyz, vec3(0.88, 1.3, 1.73));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        depth = gl_Position.w;
      }
    `,
    fragmentShader: `
      varying float depth;
      varying vec3 localPos;
      varying vec3 side;
      varying vec3 tint;
      varying float seed;
      float dice(vec2 v) {
        return fract(sin(dot(v, vec2(32.717, 77.391)) + seed) * 4162.71);
      }
      void main() {
        float sideU = abs(side.x) > 0.6 ? localPos.z : localPos.x;
        vec2 g = vec2(sideU * 1.85, localPos.y * 1.68);
        vec2 box = fract(g);
        vec2 id = floor(g);
        float lights = dice(id);
        float shade = 0.58 + 0.38 * abs(side.z) + 0.18 * side.x;
        float band = step(0.82, dice(vec2(1.0, id.y)));
        vec3 wall = tint * shade * (0.70 + 0.3 * min(1.0, localPos.y * 0.18));
        vec3 shine = mix(vec3(0.09, 0.39, 0.62), vec3(1.0, 0.62, 0.21), step(0.50, dice(vec2(id.y, 13.0))));
        float windowLight = lights > 0.54 - band * 0.21 ? 0.94 : 0.026;
        float pane = step(0.13, box.x) * step(box.x, 0.85) * step(0.18, box.y) * step(box.y, 0.75);
        float mask = 1.0 - smoothstep(0.56, 1.75, max(fwidth(g.x), fwidth(g.y)));
        vec3 glass = wall + shine * mix(0.115, windowLight * pane, mask);
        vec3 line = mix(glass, wall * 0.7, step(0.86, box.y) * mask);
        if (abs(side.y) > 0.5) line = tint * 1.25;
        if (!isOrthographic) line = mix(line, vec3(0.32, 0.45, 0.51), smoothstep(115.0, 370.0, depth));
        gl_FragColor = vec4(line, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function geometryFor(kind: BlockKind): T.BufferGeometry {
  switch (kind) {
    case 'tube':
    case 'round':
    case 'disk':
      return new T.CylinderGeometry(0.5, 0.5, 1, 12);
    case 'cone':
      return new T.ConeGeometry(0.5, 1, 10);
    case 'pyramid':
      return new T.ConeGeometry(0.71, 1, 4).rotateY(Math.PI / 4);
    case 'stone':
      return new T.DodecahedronGeometry(0.5, 0);
    case 'leaf':
      return new T.ConeGeometry(0.55, 1, 6);
    case 'sphere':
      return new T.IcosahedronGeometry(0.5, 1);
    default:
      return new T.BoxGeometry(1, 1, 1);
  }
}

export class Batch {
  private entries = new Map<BlockKind, Piece[]>();

  private put(kind: BlockKind, c: BlockColor): void {
    const list = this.entries.get(kind) ?? [];
    list.push({ matrix: new T.Matrix4().compose(vec, quat, scale), color: new T.Color(c) });
    this.entries.set(kind, list);
  }

  /** Place a primitive whose bottom sits at `y`. */
  block(
    kind: BlockKind,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: BlockColor,
    a = 0,
  ): void {
    vec.set(x, y + h / 2, z);
    scale.set(w, h, d);
    quat.setFromEuler(angles.set(0, a, 0));
    this.put(kind, c);
  }

  beam(p: T.Vector3, q: T.Vector3, width: number, c: BlockColor, lit = false): void {
    const dir = q.clone().sub(p);
    if (dir.lengthSq() < 0.00001) return;
    vec.lerpVectors(p, q, 0.5);
    scale.set(width, dir.length(), width);
    quat.setFromUnitVectors(yAxis, dir.normalize());
    this.put(lit ? 'stripe' : 'tube', c);
  }

  flush(parent: T.Object3D): void {
    for (const [kind, entries] of this.entries) {
      const mat =
        kind === 'glass'
          ? facadeMaterial()
          : kind === 'light' || kind === 'stripe' || kind === 'disk'
            ? new T.MeshBasicMaterial()
            : new T.MeshLambertMaterial({ flatShading: true });
      const mesh = new T.InstancedMesh(geometryFor(kind), mat, entries.length);
      entries.forEach((p, i) => {
        mesh.setMatrixAt(i, p.matrix);
        mesh.setColorAt(i, p.color);
      });
      mesh.name = kind;
      mesh.castShadow = !['light', 'stripe', 'disk', 'leaf', 'stone'].includes(kind);
      mesh.receiveShadow = kind === 'box' || kind === 'round';
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
    this.entries.clear();
  }
}

export function disposeObject(root: T.Object3D): void {
  const resources = new Set<{ dispose(): void }>();
  root.traverse((o) => {
    if (o instanceof T.DirectionalLight && o.shadow.map) resources.add(o.shadow.map);
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite) {
      if (o instanceof T.InstancedMesh) resources.add(o);
      if (!(o instanceof T.Sprite)) resources.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.map) resources.add(m.map);
        resources.add(m);
      }
    }
  });
  root.removeFromParent();
  root.clear();
  for (const r of resources) r.dispose();
}
