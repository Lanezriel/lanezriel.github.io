import { put, rotate, type ShapeParams } from './primitives';

/** Normalized ink positions per image URL: [x0, y0, x1, y1, ...] in [-1, 1], y up. */
const samples = new Map<string, Float32Array>();
const loading = new Map<string, Promise<void>>();

const RASTER_SIZE = 640;
/** Ink is kept once per CELL x CELL block, so dense shading doesn't drown out thin lines. */
const CELL = 3;

/**
 * Rasterizes an image (e.g. line-art SVG, logo) once into an offscreen canvas and keeps the positions
 * of its ink pixels: opaque and not near white, so dark or colored ink on a transparent or white
 * background both work.
 */
export function loadImage(src: string): Promise<void> {
  const existing = loading.get(src);
  if (existing) return existing;
  const task = (async () => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    await img.decode();

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = RASTER_SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('2D canvas unavailable');
    const fit = RASTER_SIZE / Math.max(img.naturalWidth, img.naturalHeight);
    const w = img.naturalWidth * fit;
    const h = img.naturalHeight * fit;
    ctx.drawImage(img, (RASTER_SIZE - w) / 2, (RASTER_SIZE - h) / 2, w, h);

    const { data } = ctx.getImageData(0, 0, RASTER_SIZE, RASTER_SIZE);
    const S = RASTER_SIZE;
    const ink = new Uint8Array(S * S);
    for (let i = 0; i < S * S; i++) {
      const o = i * 4;
      const luminance = (data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114) / 255;
      ink[i] = data[o + 3] > 127 && luminance < 0.85 ? 1 : 0;
    }
    samples.set(src, collectCells(ink));
  })();
  loading.set(src, task);
  return task;
}

/** One point per CELL x CELL block containing ink (at the ink's centroid in that block). */
function collectCells(mask: Uint8Array): Float32Array {
  const S = RASTER_SIZE;
  const out: number[] = [];
  for (let cy = 0; cy < S; cy += CELL) {
    for (let cx = 0; cx < S; cx += CELL) {
      let hits = 0;
      let sx = 0;
      let sy = 0;
      for (let py = cy; py < Math.min(cy + CELL, S); py++) {
        for (let px = cx; px < Math.min(cx + CELL, S); px++) {
          if (!mask[py * S + px]) continue;
          hits++;
          sx += px;
          sy += py;
        }
      }
      if (hits) out.push(((sx / hits + 0.5) / S) * 2 - 1, 1 - ((sy / hits + 0.5) / S) * 2);
    }
  }
  return new Float32Array(out);
}

const JITTER = (2 * CELL) / RASTER_SIZE;

/**
 * Samples `count` points from a loaded image, `size` world units wide, keeping ink above `minY`
 * (normalized, -1 = bottom edge), centered vertically. Adds a gentle dome relief (`relief` high, 0 = flat) around
 * (`reliefX`, `reliefY`) and an optional thin frame (`frame` = 1).
 */
export function sampleImage(out: Float32Array, count: number, rng: () => number, src: string, p: ShapeParams): void {
  const all = samples.get(src);
  if (!all) throw new Error(`Image not loaded: ${src}`);
  if (all.length === 0) throw new Error(`Image has no ink: ${src}`);
  const minY = p.minY ?? -1;
  const kept: number[] = [];
  for (let k = 0; k < all.length; k += 2) if (all[k + 1] >= minY) kept.push(all[k], all[k + 1]);
  const ink = kept.length ? kept : Array.from(all);

  const half = (p.size ?? 5) / 2;
  const shiftY = -((1 + minY) / 2) * half;
  const rx = p.reliefX ?? 0;
  const ry = (p.reliefY ?? 0.5) + shiftY;
  const relief = p.relief ?? 0.3;
  const frameCount = p.frame ? Math.floor(count * 0.08) : 0;
  const n = ink.length / 2;
  const inkCount = count - frameCount;

  for (let i = 0; i < inkCount; i++) {
    const k = Math.floor(rng() * n) * 2;
    const x = (ink[k] + (rng() - 0.5) * JITTER) * half;
    const y = (ink[k + 1] + (rng() - 0.5) * JITTER) * half + shiftY;
    const z = relief * Math.max(0, 1 - ((x - rx) / 1.6) ** 2 - ((y - ry) / 2.2) ** 2);
    put(out, i, x, y, z);
  }

  // Thin rectangular frame around the (cropped) drawing.
  const fx = half + 0.15;
  const fy = ((1 - minY) / 2) * half + 0.15;
  for (let i = count - frameCount; i < count; i++) {
    const t = rng() * 4;
    const side = Math.floor(t);
    const u = (t - side) * 2 - 1;
    const x = side === 0 ? u * fx : side === 1 ? fx : side === 2 ? -u * fx : -fx;
    const y = side === 0 ? -fy : side === 1 ? u * fy : side === 2 ? fy : -u * fy;
    put(out, i, x, y, -0.15);
  }

  rotate(out, count, 0, p.turn ?? -0.3);
}
