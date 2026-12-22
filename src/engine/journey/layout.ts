import { Vector3 } from 'three';
import { clamp } from '../../lib/math';
import type { Layout } from '../../lib/layout';
import { cameraPose } from '../path';
import { pathX, type JourneyConfig } from './config';

export interface Placement {
  center: Vector3;
  /** Multiplier of the objects' normalized radius. */
  scale: number;
}

/** The road on screen, sampled from the nearest object depth to the horizon. */
const ROAD_SAMPLES = 24;
const ROAD_FAR = 70;
const ROAD_Y = -1.2;

const UP = new Vector3(0, 1, 0);
const pos = new Vector3();
const look = new Vector3();
const fwd = new Vector3();
const right = new Vector3();
const up = new Vector3();
const v = new Vector3();
const road = { x: new Float32Array(ROAD_SAMPLES), y: new Float32Array(ROAD_SAMPLES), w: new Float32Array(ROAD_SAMPLES) };

/**
 * Places one view's objects (in order) for the camera resting at `stop`, in reading order: the near
 * row first (left, then right), then the farther rows. Screen slots of
 * `config.layout` are unprojected at depth `depth + row * depthStep` (farther rows cascade up) and
 * scaled to fit. With `avoidRoad`, each object, with room for its card below, is pushed sideways
 * off the road as it appears on screen. `sides` = preferred side per object (or undefined): two objects of a row take
 * opposite sides; a lone one takes the side that needs the smaller push.
 * Writes the first `sides.length` entries of `out`.
 */
export function placeView(
  stop: number,
  sides: readonly (number | undefined)[],
  layout: Layout,
  aspect: number,
  tanHalfFov: number,
  c: JourneyConfig,
  out: Placement[],
): void {
  cameraPose(stop, pos, look);
  fwd.subVectors(look, pos).normalize();
  right.crossVectors(fwd, UP).normalize();
  up.crossVectors(right, fwd);
  sampleRoad(c, tanHalfFov, aspect);

  const L = c.layout[layout];
  const R = c.objects.radius;
  const n = sides.length;
  let pairSide = 1;

  for (let j = 0; j < n; j++) {
    const row = Math.floor(j / 2);
    const slot = n === 1 ? L.single : L.rows[Math.min(row, L.rows.length - 1)];
    const d = c.layout.depth + row * c.layout.depthStep;
    const hh = d * tanHalfFov;
    const hw = hh * aspect;
    const scale = Math.min(1, (slot.r * hh) / R, (slot.rx * hw) / R);
    const rx = (scale * R) / hw;
    const ry = (scale * R) / hh;
    const alone = n === 1 || (j === n - 1 && j % 2 === 0);
    const x0 = alone ? slot.aloneX : slot.x;
    const top = slot.y + ry;
    const bottom = slot.y - ry - c.layout.cardSpace;

    let side = sides[j] ?? (j % 2 === 0 ? -1 : 1);
    if (j % 2 === 1 && side === pairSide) side = -side;
    let fit = L.avoidRoad ? clearOfRoad(x0 * side, side, rx, top, bottom, c.layout.edge) : { x: x0 * side, push: 0, shrink: 1 };
    if (L.avoidRoad && alone && sides[j] === undefined) {
      const other = clearOfRoad(-x0 * side, -side, rx, top, bottom, c.layout.edge);
      if (other.push < fit.push) {
        side = -side;
        fit = other;
      }
    }
    pairSide = side;

    const s = Math.max(scale * c.layout.minScale, scale * fit.shrink);
    out[j].center.copy(pos).addScaledVector(fwd, d).addScaledVector(right, fit.x * hw).addScaledVector(up, slot.y * hh);
    out[j].scale = s;
  }
}

/** Screen x (NDC), y and half width of the road center at depths from the nearest object to far ahead. */
function sampleRoad(c: JourneyConfig, tanHalfFov: number, aspect: number): void {
  const near = c.layout.depth * 0.7;
  for (let i = 0; i < ROAD_SAMPLES; i++) {
    const t = near + ((ROAD_FAR - near) * i) / (ROAD_SAMPLES - 1);
    const z = pos.z - t;
    v.set(pathX(z), ROAD_Y, z).sub(pos);
    const depth = Math.max(0.1, fwd.dot(v));
    road.x[i] = right.dot(v) / (depth * tanHalfFov * aspect);
    road.y[i] = up.dot(v) / (depth * tanHalfFov);
    road.w[i] = c.layout.roadHalfWidth / (depth * tanHalfFov * aspect);
  }
}

/**
 * Moves an object centered at x (NDC) on `side` past the road edge wherever the road is between
 * its top and bottom on screen, within the screen edge. `push` = how far it moved, `shrink` < 1
 * when the screen edge stopped it (the object is scaled down instead).
 */
function clearOfRoad(x: number, side: number, rx: number, top: number, bottom: number, edge: number) {
  let needed = x;
  for (let i = 0; i < ROAD_SAMPLES; i++) {
    if (road.y[i] > top || road.y[i] < bottom) continue;
    const roadEdge = road.x[i] + side * road.w[i];
    needed = side > 0 ? Math.max(needed, roadEdge + rx) : Math.min(needed, roadEdge - rx);
  }
  const limit = edge - rx;
  if (Math.abs(needed) <= limit) return { x: needed, push: Math.abs(needed - x), shrink: 1 };
  // No room at full size: shrink it into the space between the road edge and the screen edge.
  const roadEdge = needed - side * rx;
  const room = Math.max(0, side * (side * edge - roadEdge));
  return { x: clamp((roadEdge + side * edge) / 2, -limit, limit), push: Math.abs(needed - x), shrink: clamp(room / (2 * rx), 0, 1) };
}
