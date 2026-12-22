import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
  Vector3,
  Vector4,
  type IUniform,
  type PerspectiveCamera,
} from 'three';
import type { Layout } from '../../lib/layout';
import { clamp, damp, mulberry32 } from '../../lib/math';
import fragmentShader from '../landing/shaders/ocean.frag.glsl?raw';
import { buildShape, isShapeId, type ShapeSpec } from '../particles/shapes/registry';
import waveChunk from '../shaders/wave.glsl?raw';
import type { JourneyConfig } from './config';
import { placeView, type Placement } from './layout';
import vertexShader from './shaders/objects.vert.glsl?raw';

/** Engine-side description of a journey object (see content/visuals.ts). */
export interface ObjectDef {
  id: string;
  /** Stop index (1 = first road stop). */
  stop: number;
  /** Group id for a group's kids. */
  parent: string | null;
  /** null = a cluster of mini versions of its kids' shapes, in their colors (a group without a shape). */
  spec: ShapeSpec | null;
  /** Used if `spec`'s image fails to load (null = a cluster); defaults to a sphere. */
  fallback?: ShapeSpec | null;
  color: keyof JourneyConfig['objects']['colors'];
  side?: -1 | 1;
  particles?: number;
  /** Spin speed multiplier; negative = sways by that many radians around facing the camera. */
  spin?: number;
}

/** An object on screen, in CSS pixels. */
export interface ObjectScreen {
  x: number;
  y: number;
  /** Radius (hover scale included). */
  r: number;
  /** Top center of its card. */
  cardX: number;
  cardY: number;
  /** Card opacity (0 = hidden). */
  opacity: number;
  /** Assembled and selectable (click, hover, focus). */
  active: boolean;
  /** 0..1 hover highlight. */
  hover: number;
}

/** Hard cap: per-object uniforms take 4 vec4 each (4 x 48 = 192 vectors). */
export const MAX_OBJECTS = 48;
/** How much a full ghost (`spec.ghost` = 1) dims its object's color (additive blending: dimmer = more see-through). */
const GHOST_DIM = 0.5;

/** A cluster shows at most this many kids. */
const CLUSTER_PARTS = 4;

export type ObjectUniforms = Record<'uTime' | 'uPath' | 'uPx' | 'uFovScale', IUniform>;

/**
 * Every journey object as one point cloud: each object is a shape whose particles detach from the
 * stream and assemble beside the path when its stop is reached (with trails while moving), and
 * dissolve back when leaving. Positions come from screen slots (layout.ts), recomputed on resize.
 */
export class Objects {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly uniforms;
  /** Index-aligned with the defs. */
  readonly screens: ObjectScreen[];
  /** Id of the hovered (or card-hovered / focused) object, if any. */
  hovered: string | null = null;

  private readonly defs: ObjectDef[];
  private readonly index = new Map<string, number>();
  /** View key (`stop|group`) -> object indices, in content order. */
  private readonly views = new Map<string, number[]>();
  private readonly act: Float32Array;
  private readonly vel: Float32Array;
  private readonly hov: Float32Array;
  /** Seconds left of each object's pulse. */
  private readonly pulses: Float32Array;
  private readonly mini: Float32Array;
  /** Kids of a cluster group: 1 while they assemble out of its mini shapes, 0 from the stream. */
  private readonly from: Float32Array;
  /** Cluster group index of each kid shown in it, else -1. */
  private readonly clusterOf: Int32Array;
  /** Cluster group index -> its kids' indices (max CLUSTER_PARTS). */
  private readonly parts = new Map<number, number[]>();
  private readonly centers: Vector3[];
  private readonly scales: Float32Array;
  private readonly targets: Placement[];
  private readonly scratch: Placement[] = Array.from({ length: 8 }, () => ({ center: new Vector3(), scale: 1 }));
  private readonly v = new Vector3();
  private placed = false;
  private quality = { particles: 0, trail: 0 };
  private group: string | null = null;
  private cardHover: string | null = null;
  private pointer: { x: number; y: number } | null = null;
  private readonly tokenAnchor = { x: 0, y: 0 };
  private tanHalf = 0.5;

  constructor(
    private readonly config: JourneyConfig,
    defs: readonly ObjectDef[],
    shared: ObjectUniforms,
    private readonly motion: number,
  ) {
    if (defs.length > MAX_OBJECTS) console.error(`Objects: ${defs.length} objects, only the first ${MAX_OBJECTS} are shown.`);
    this.defs = defs.slice(0, MAX_OBJECTS);
    const n = this.defs.length;
    this.defs.forEach((d, i) => {
      this.index.set(d.id, i);
      const key = viewKey(d.stop, d.parent);
      const list = this.views.get(key) ?? [];
      list.push(i);
      this.views.set(key, list);
    });
    this.act = new Float32Array(n);
    this.vel = new Float32Array(n);
    this.hov = new Float32Array(n);
    this.pulses = new Float32Array(n);
    this.mini = new Float32Array(n);
    this.from = new Float32Array(n);
    this.clusterOf = new Int32Array(n).fill(-1);
    this.defs.forEach((d, i) => {
      const g = d.parent === null ? undefined : this.index.get(d.parent);
      if (g === undefined || this.defs[g].spec) return;
      const list = this.parts.get(g) ?? [];
      if (list.length >= CLUSTER_PARTS) return;
      list.push(i);
      this.parts.set(g, list);
      this.clusterOf[i] = g;
    });
    this.scales = new Float32Array(n).fill(1);
    this.centers = this.defs.map(() => new Vector3());
    this.targets = this.defs.map(() => ({ center: new Vector3(), scale: 1 }));
    this.screens = this.defs.map(() => ({ x: 0, y: 0, r: 0, cardX: 0, cardY: 0, opacity: 0, active: false, hover: 0 }));

    const o = config.objects;
    this.uniforms = {
      ...shared,
      uOn: { value: 0 },
      uMotion: { value: motion },
      uState: { value: this.defs.map(() => new Vector4()) },
      uCenter: { value: this.defs.map(() => new Vector4()) },
      uColor: {
        value: this.defs.map((d) => {
          const c = o.colors[d.color];
          return new Vector4(c.r, c.g, c.b, d.spin ?? 1);
        }),
      },
      uFrom: {
        value: this.defs.map((d, i) => {
          const g = this.clusterOf[i];
          const scale = g >= 0 ? clusterSlot(0, this.parts.get(g)!.length, o.radius, o.cluster).scale : 1;
          return new Vector4(0, g >= 0 ? g : i, scale, d.spec ? 0 : 1);
        }),
      },
      uToken: { value: new Vector4() },
      uLook: { value: new Vector4() },
      uHover: { value: new Vector4() },
      uMotionLook: { value: new Vector4() },
      uStart: { value: new Vector3() },
      uTokenLook: { value: new Vector3() },
    };
    const material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `#define OBJECTS ${Math.max(1, n)}\n${waveChunk}\n${vertexShader}`,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.quality = { particles: o.particles, trail: o.trail };
    this.points = new Points(this.build(), material);
    this.points.frustumCulled = false;
    this.sync();
  }

  sync(): void {
    const o = this.config.objects;
    const u = this.uniforms;
    u.uLook.value.set(o.size, o.sizeRandom, o.maxPx, o.alpha);
    u.uHover.value.set(o.hover.scale, o.hover.size, o.hover.bright, o.hover.alpha);
    u.uMotionLook.value.set(o.trailLag, o.trailGain, o.swirl, o.spin);
    u.uStart.value.set(o.startSpread, o.startAlong, o.startLift);
    u.uTokenLook.value.set(o.token.scale, o.token.size, o.token.alpha);
    u.uToken.value.w = o.token.share;
    this.defs.forEach((d, i) => {
      const c = o.colors[d.color];
      const k = 1 - (d.spec?.ghost ?? 0) * GHOST_DIM;
      u.uColor.value[i].set(c.r * k, c.g * k, c.b * k, d.spin ?? 1);
    });
  }

  /** Rebuilds the particles for a quality level: particles per object (overrides scale along), trail points. */
  setQuality(particles: number, trail: number): void {
    if (particles === this.quality.particles && trail === this.quality.trail) return;
    this.quality = { particles, trail };
    const old = this.points.geometry;
    this.points.geometry = this.build();
    old.dispose();
  }

  /** Recomputes every view's placement (resize, layout change). Objects glide to their new spot. */
  layout(layout: Layout, aspect: number, tanHalfFov: number): void {
    this.tanHalf = tanHalfFov;
    for (const [key, list] of this.views) {
      const stop = Number(key.split('|')[0]);
      while (this.scratch.length < list.length) this.scratch.push({ center: new Vector3(), scale: 1 });
      placeView(stop, list.map((i) => this.defs[i].side), layout, aspect, tanHalfFov, this.config, this.scratch);
      list.forEach((i, j) => {
        this.targets[i].center.copy(this.scratch[j].center);
        this.targets[i].scale = this.scratch[j].scale;
      });
    }
    if (!this.placed) {
      this.placed = true;
      this.defs.forEach((_, i) => {
        this.centers[i].copy(this.targets[i].center);
        this.scales[i] = this.targets[i].scale;
      });
    }
  }

  /** Opened group (its kids are shown, it shrinks into the token), or null. */
  setGroup(id: string | null): void {
    this.group = id;
  }

  /** Screen point (CSS px) the opened group shrinks into, or null. */
  setTokenAnchor(x: number, y: number): void {
    this.tokenAnchor.x = x;
    this.tokenAnchor.y = y;
  }

  /** Mouse position in CSS pixels, or null (touch / left the window). */
  setPointer(x: number, y: number): void {
    this.pointer = { x, y };
  }

  clearPointer(): void {
    this.pointer = null;
  }

  /** Card hovered or focused: highlights its object like a pointer hover. */
  setCardHover(id: string | null): void {
    this.cardHover = id;
  }

  /** A short highlight burst on top of the hover (e.g. after a copy). Off with reduced motion. */
  pulse(id: string): void {
    const i = this.index.get(id);
    if (i !== undefined && this.motion > 0) this.pulses[i] = this.config.objects.pulse.duration;
  }

  screenOf(id: string): ObjectScreen | undefined {
    const i = this.index.get(id);
    return i === undefined ? undefined : this.screens[i];
  }

  /** Selectable object under a point (CSS px), nearest first. */
  pick(x: number, y: number): string | null {
    const i = this.hit(x, y);
    return i < 0 ? null : this.defs[i].id;
  }

  reset(): void {
    this.act.fill(0);
    this.vel.fill(0);
    this.hov.fill(0);
    this.pulses.fill(0);
    this.mini.fill(0);
    this.from.fill(0);
    this.group = null;
    this.hovered = null;
    this.uniforms.uOn.value = 0;
    for (const s of this.screens) {
      s.opacity = 0;
      s.active = false;
    }
  }

  /**
   * `stop` = target stop, `progress` = camera progress (objects assemble once it is close),
   * `width` / `height` = viewport in CSS pixels. Call after the camera moved.
   */
  update(dt: number, camera: PerspectiveCamera, stop: number, progress: number, width: number, height: number): void {
    const o = this.config.objects;
    const u = this.uniforms;
    u.uOn.value = damp(u.uOn.value, 1, o.onRate, dt);
    const near = Math.abs(progress - stop) < o.arriveWithin;
    const kAct = Math.min(1, dt * o.assembleRate);
    const kVel = Math.min(1, dt * o.velocityRate);
    const kMini = Math.min(1, dt * o.token.rate);
    const ease = 1 - Math.exp(-4 * dt);
    camera.updateMatrixWorld();
    this.placeToken(camera, width, height);

    for (let i = 0; i < this.defs.length; i++) {
      const d = this.defs[i];
      let target = 0;
      let shrink = 0;
      if (near && d.stop === stop) {
        if (d.parent) target = this.group === d.parent ? 1 : 0;
        else if (this.group) target = shrink = this.group === d.id ? 1 : 0;
        else target = 1;
      }
      this.mini[i] += (shrink - this.mini[i]) * kMini;
      // Switched only once settled, so particles never jump: kids unfold out of their group at its stop.
      if (this.clusterOf[i] >= 0 && (this.act[i] < 0.01 || this.act[i] > 0.99)) this.from[i] = near && d.stop === stop ? 1 : 0;
      const next = this.act[i] + (target - this.act[i]) * kAct;
      this.vel[i] += ((dt > 0 ? (next - this.act[i]) / dt : 0) - this.vel[i]) * kVel;
      this.act[i] = next;
      this.centers[i].lerp(this.targets[i].center, ease);
      this.scales[i] += (this.targets[i].scale - this.scales[i]) * ease;
      this.project(i, camera, width, height);
    }

    // Hover: a hovered / focused card wins, else the object under the mouse.
    const card = this.cardHover === null ? -1 : (this.index.get(this.cardHover) ?? -1);
    const hovered = card >= 0 && this.screens[card].active ? card : this.pointer ? this.hit(this.pointer.x, this.pointer.y) : -1;
    this.hovered = hovered < 0 ? null : this.defs[hovered].id;
    const kHov = Math.min(1, dt * o.hover.rate);
    for (let i = 0; i < this.defs.length; i++) {
      this.hov[i] += ((i === hovered ? 1 : 0) - this.hov[i]) * kHov;
      this.screens[i].hover = this.hov[i];
      let hov = this.hov[i];
      if (this.pulses[i] > 0) {
        this.pulses[i] = Math.max(0, this.pulses[i] - dt);
        hov += Math.sin(Math.PI * (1 - this.pulses[i] / o.pulse.duration)) * o.pulse.amount;
      }
      u.uState.value[i].set(this.act[i], this.vel[i], hov, this.mini[i]);
      u.uFrom.value[i].x = this.from[i];
      const c = this.centers[i];
      u.uCenter.value[i].set(c.x, c.y, c.z, this.scales[i]);
    }
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }

  /** The token sits `distance` in front of the camera, under the anchor point. */
  private placeToken(camera: PerspectiveCamera, width: number, height: number): void {
    const t = this.config.objects.token;
    const v = this.v.set((this.tokenAnchor.x / width) * 2 - 1, 1 - (this.tokenAnchor.y / height) * 2, 0.5).unproject(camera);
    v.sub(camera.position).normalize().multiplyScalar(t.distance).add(camera.position);
    this.uniforms.uToken.value.set(v.x, v.y, v.z, t.share);
  }

  private project(i: number, camera: PerspectiveCamera, width: number, height: number): void {
    const s = this.screens[i];
    const o = this.config.objects;
    const act = this.act[i];
    if (act < 0.01) {
      s.opacity = 0;
      s.active = false;
      return;
    }
    const v = this.v.copy(this.centers[i]).applyMatrix4(camera.matrixWorldInverse);
    const depth = -v.z;
    if (depth < 0.5) {
      s.opacity = 0;
      s.active = false;
      return;
    }
    v.applyMatrix4(camera.projectionMatrix);
    s.x = ((v.x + 1) / 2) * width;
    s.y = ((1 - v.y) / 2) * height;
    s.r = (o.radius * this.scales[i] * (1 + this.hov[i] * o.hover.scale) * height) / (2 * depth * this.tanHalf);
    s.cardX = s.x;
    s.cardY = s.y + s.r * o.card.gap + o.card.px;
    const shown = clamp((act - o.card.showFrom) / (1 - o.card.showFrom), 0, 1);
    s.opacity = shown * shown * (1 - this.mini[i]);
    s.active = act > o.card.activeFrom && this.mini[i] < 0.2;
  }

  private hit(x: number, y: number): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < this.screens.length; i++) {
      const s = this.screens[i];
      if (!s.active) continue;
      const d = Math.hypot(x - s.x, y - s.y);
      if (d < s.r * this.config.objects.hover.hit && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  private build(): BufferGeometry {
    const o = this.config.objects;
    const { particles, trail } = this.quality;
    const counts = this.defs.map((d) => Math.round(((d.particles ?? o.particles) * particles) / o.particles));
    const total = counts.reduce((a, b) => a + b, 0) * trail;
    const pos = new Float32Array(total * 3);
    const seed = new Float32Array(total * 4);
    const meta = new Float32Array(total * 2);
    const from = new Float32Array(total * 4);
    const rng = mulberry32(31);
    let v = 0;
    this.defs.forEach((d, i) => {
      const n = counts[i];
      const { points: local, tint, offsets } = d.spec ? { points: shapePoints(d.id, d.spec, n, o.radius), tint: null, offsets: null } : this.clusterPoints(i, n);
      const g = this.clusterOf[i];
      const slot = g >= 0 ? clusterSlot(this.parts.get(g)!.indexOf(i), this.parts.get(g)!.length, o.radius, o.cluster) : null;
      for (let p = 0; p < n; p++) {
        const r0 = rng(), r1 = rng(), r2 = rng(), r3 = rng();
        for (let k = 0; k < trail; k++, v++) {
          pos[v * 3] = local[p * 4];
          pos[v * 3 + 1] = local[p * 4 + 1];
          pos[v * 3 + 2] = local[p * 4 + 2];
          seed.set([r0, r1, r2, r3], v * 4);
          meta[v * 2] = i;
          meta[v * 2 + 1] = trail > 1 ? k / (trail - 1) : 0;
          // The center of the point's mini shape in a cluster (a cluster's own point or a kid's), and the object whose color it takes.
          const offset = tint ? offsets![p] : slot?.offset;
          if (offset) from.set(offset, v * 4);
          from[v * 4 + 3] = tint ? tint[p] : i;
        }
      }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(pos, 3));
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
    geometry.setAttribute('aMeta', new BufferAttribute(meta, 2));
    geometry.setAttribute('aFrom', new BufferAttribute(from, 4));
    return geometry;
  }

  /**
   * A cluster group's points: its kids' shapes, shrunk (centered on their slot, see `offsets`), splitting
   * the group's count. `tint` = the kid each point belongs to.
   */
  private clusterPoints(g: number, count: number): { points: Float32Array; tint: Float32Array; offsets: (readonly number[])[] } {
    const o = this.config.objects;
    const parts = this.parts.get(g) ?? [];
    const points = new Float32Array(count * 4);
    const tint = new Float32Array(count).fill(g);
    const offsets: (readonly number[])[] = Array.from({ length: count }, () => [0, 0, 0]);
    let start = 0;
    parts.forEach((kid, j) => {
      const n = Math.floor(count / parts.length) + (j < count % parts.length ? 1 : 0);
      const kidDef = this.defs[kid];
      if (!kidDef.spec || n === 0) return;
      const local = shapePoints(kidDef.id, kidDef.spec, n, o.radius);
      const slot = clusterSlot(j, parts.length, o.radius, o.cluster);
      for (let p = 0; p < n; p++) {
        const q = (start + p) * 4;
        for (let c = 0; c < 3; c++) points[q + c] = local[p * 4 + c] * slot.scale;
        points[q + 3] = local[p * 4 + 3];
        tint[start + p] = kid;
        offsets[start + p] = slot.offset;
      }
      start += n;
    });
    return { points, tint, offsets };
  }
}

/** Where kid `j` of `n` sits in its group's cluster: evenly on a circle facing the camera (2 side by side). */
function clusterSlot(j: number, n: number, radius: number, cluster: JourneyConfig['objects']['cluster']) {
  const a0 = n === 3 ? Math.PI / 2 : n === 4 ? Math.PI / 4 : 0;
  const a = a0 + (j * 2 * Math.PI) / Math.max(1, n);
  const r = n > 1 ? cluster.spread * radius : 0;
  return { offset: [Math.cos(a) * r, Math.sin(a) * r, 0], scale: n > 1 ? cluster.scale : 1 };
}

function viewKey(stop: number, parent: string | null): string {
  return `${stop}|${parent ?? ''}`;
}

/** The object's shape (stride 4), centered and normalized so 98% of its points lie within `radius`. */
function shapePoints(id: string, spec: ShapeSpec, count: number, radius: number): Float32Array {
  if (spec.shape !== 'image' && !isShapeId(spec.shape)) throw new Error(`Object "${id}": unknown shape "${spec.shape}".`);
  const out = buildShape(spec, count);
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < count; i++) {
    cx += out[i * 4];
    cy += out[i * 4 + 1];
    cz += out[i * 4 + 2];
  }
  cx /= count;
  cy /= count;
  cz /= count;
  const lengths = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    out[i * 4] -= cx;
    out[i * 4 + 1] -= cy;
    out[i * 4 + 2] -= cz;
    lengths[i] = Math.hypot(out[i * 4], out[i * 4 + 1], out[i * 4 + 2]);
  }
  lengths.sort();
  const k = radius / Math.max(1e-3, lengths[Math.floor((count - 1) * 0.98)]);
  for (let i = 0; i < count * 4; i++) if (i % 4 !== 3) out[i] *= k;
  return out;
}
