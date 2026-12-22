import { mulberry32 } from '../../../lib/math';
import { sampleImage } from './image';
import * as P from './primitives';
import type { ShapeGenerator, ShapeParams } from './primitives';

/** Procedural shapes. Image-sampled shapes use `{ shape: 'image', src }` instead. */
export const SHAPES = {
  halo: P.halo,
  sphere: P.sphere,
  torus: P.torus,
  helix: P.helix,
  cube: P.cube,
  grid: P.grid,
  globe: P.globe,
  knot: P.knot,
  wave: P.wave,
  galaxy: P.galaxy,
  atom: P.atom,
  flower: P.flower,
  ring: P.ring,
  spire: P.spire,
  chaos: P.chaos,
  fingerprint: P.fingerprint,
  compass: P.compass,
  book: P.book,
  envelope: P.envelope,
  linkedin: P.linkedin,
  branches: P.branches,
  resume: P.resume,
  database: P.database,
  phone: P.phone,
  browser: P.browser,
  gamepad: P.gamepad,
} satisfies Record<string, ShapeGenerator>;

export type ShapeId = keyof typeof SHAPES;

interface BaseSpec {
  params?: ShapeParams;
  /** Overrides the generator's per-point w. */
  flow?: number;
  scale?: number;
  /** 0..1: a ghost of the shape (blurred, with wisps rising off it; objects also dim its color). */
  ghost?: number;
}

export interface GeneratedSpec extends BaseSpec {
  shape: ShapeId;
}

/** Points sampled from the ink of an image (e.g. a logo SVG); see image.ts for params. */
export interface ImageSpec extends BaseSpec {
  shape: 'image';
  src: string;
}

export type ShapeSpec = GeneratedSpec | ImageSpec;

/** Image URLs a shape needs loaded before it can be built. */
export function specImages(spec: ShapeSpec): string[] {
  return spec.shape === 'image' ? [spec.src] : [];
}

export function isShapeId(id: string): id is ShapeId {
  return id in SHAPES;
}

/** `count` points of one shape in local space (stride 4, w = flow), scaled by `spec.scale`. */
export function buildShape(spec: ShapeSpec, count: number): Float32Array {
  const out = new Float32Array(count * 4);
  const rng = mulberry32(hash(spec.shape === 'image' ? spec.src : spec.shape));
  if (spec.shape === 'image') sampleImage(out, count, rng, spec.src, spec.params ?? {});
  else SHAPES[spec.shape](out, count, rng, spec.params ?? {});
  if (spec.ghost) haunt(out, count, rng, spec.ghost);
  const k = spec.scale ?? 1;
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    out[o] *= k;
    out[o + 1] *= k;
    out[o + 2] *= k;
    out[o + 3] = spec.flow ?? out[o + 3];
  }
  return out;
}

/** Blurs the points by `g` and turns a share of them into wisps drifting up and out, thinning with height. */
function haunt(out: Float32Array, count: number, rng: () => number, g: number): void {
  const blur = () => (rng() + rng() - 1) * 0.22 * g;
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    if (rng() < 0.3 * g) {
      const rise = rng() ** 2 * 2.2 * g;
      out[o] += blur() * (1 + rise * 2);
      out[o + 1] += rise;
      out[o + 2] += blur() * (1 + rise);
    } else {
      out[o] += blur();
      out[o + 1] += blur();
      out[o + 2] += blur();
    }
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
