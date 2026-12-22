/**
 * Shape generators write `count` points into `out` (stride 4: xyz + w) in local space,
 * roughly within a radius of 3.5 units. w is the default flow (usually 0); a spec's `flow` overrides it.
 */
export type ShapeParams = Readonly<Record<string, number>>;
export type ShapeGenerator = (out: Float32Array, count: number, rng: () => number, params: ShapeParams) => void;

const TAU = Math.PI * 2;
const num = (p: ShapeParams, key: string, fallback: number) => p[key] ?? fallback;
const gauss = (rng: () => number) => (rng() + rng() + rng() - 1.5) * 0.8;

export function put(out: Float32Array, i: number, x: number, y: number, z: number): void {
  const o = i * 4;
  out[o] = x;
  out[o + 1] = y;
  out[o + 2] = z;
  out[o + 3] = 0;
}

/** Rotates every point around X, then Y, then Z. */
export function rotate(out: Float32Array, count: number, ax: number, ay: number, az = 0): void {
  const cx = Math.cos(ax), sx = Math.sin(ax);
  const cy = Math.cos(ay), sy = Math.sin(ay);
  const cz = Math.cos(az), sz = Math.sin(az);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    let x = out[o], y = out[o + 1], z = out[o + 2];
    let t = y * cx - z * sx;
    z = y * sx + z * cx;
    y = t;
    t = x * cy + z * sy;
    z = -x * sy + z * cy;
    x = t;
    t = x * cz - y * sz;
    y = x * sz + y * cz;
    x = t;
    out[o] = x;
    out[o + 1] = y;
    out[o + 2] = z;
  }
}

export const chaos: ShapeGenerator = (out, count, rng) => {
  for (let i = 0; i < count; i++) put(out, i, (rng() - 0.5) * 40, (rng() - 0.5) * 26, (rng() - 0.5) * 30);
};

/** Rising vortex flaring upward; points are emitted bottom to top so index order = build order. */
export const spire: ShapeGenerator = (out, count, rng) => {
  const strands = 5;
  const height = 9;
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const isCore = rng() < 0.12;
    const radius = isCore
      ? 0.15 + rng() * 0.3
      : 0.35 + 3.4 * Math.pow(u, 1.7) + 0.35 * Math.sin(u * Math.PI * 2);
    const angle = u * Math.PI * 6 + ((i % strands) / strands) * TAU + (rng() - 0.5) * 0.35;
    const r = radius * (1 + (rng() - 0.5) * 0.18);
    put(out, i, Math.cos(angle) * r, -height / 2 + u * height + (rng() - 0.5) * 0.2, Math.sin(angle) * r);
  }
};

/** A small core with a tilted orbit around it: "me and my world" (About). */
export const halo: ShapeGenerator = (out, count, rng, p) => {
  const r = num(p, 'radius', 3.2);
  const tilt = num(p, 'tilt', 0.33);
  for (let i = 0; i < count; i++) {
    if (i % 5 < 2) {
      put(out, i, gauss(rng) * r * 0.3, gauss(rng) * r * 0.3, gauss(rng) * r * 0.3);
    } else {
      const a = rng() * TAU;
      const j = (rng() - 0.5) * r * 0.04;
      put(out, i, Math.cos(a) * r + j, Math.sin(a) * r * tilt + j, Math.sin(a) * r + j);
    }
  }
};

export const sphere: ShapeGenerator = (out, count, rng, p) => {
  const radius = num(p, 'radius', 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const k = rng() < 0.15 ? Math.cbrt(rng()) : 1;
    const a = golden * i;
    put(out, i, Math.cos(a) * ring * radius * k, y * radius * k, Math.sin(a) * ring * radius * k);
  }
};

export const torus: ShapeGenerator = (out, count, rng, p) => {
  const major = num(p, 'major', 2.4);
  const minor = num(p, 'minor', 0.85);
  for (let i = 0; i < count; i++) {
    const u = rng() * TAU;
    const v = rng() * TAU;
    const r = major + minor * Math.cos(v);
    put(out, i, r * Math.cos(u), minor * Math.sin(v), r * Math.sin(u));
  }
  rotate(out, count, 1.1, 0.3);
};

export const helix: ShapeGenerator = (out, count, rng, p) => {
  const radius = num(p, 'radius', 1.4);
  const height = num(p, 'height', 7);
  const turns = num(p, 'turns', 2.2);
  const rungs = Math.round(turns * 10);
  for (let i = 0; i < count; i++) {
    if (rng() < 0.8) {
      const u = rng();
      const a = u * turns * TAU + (i % 2) * Math.PI;
      const r = radius + gauss(rng) * 0.06;
      put(out, i, Math.cos(a) * r, (u - 0.5) * height, Math.sin(a) * r);
    } else {
      const u = (Math.floor(rng() * rungs) + 0.5) / rungs;
      const a = u * turns * TAU;
      const f = rng() * 2 - 1;
      put(out, i, Math.cos(a) * radius * f, (u - 0.5) * height, Math.sin(a) * radius * f);
    }
  }
  rotate(out, count, 0.15, 0, -0.2);
};

export const cube: ShapeGenerator = (out, count, rng, p) => {
  const h = num(p, 'size', 4) / 2;
  const c = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const axis = Math.floor(rng() * 3);
    if (rng() < 0.4) {
      c[axis] = (rng() * 2 - 1) * h;
      c[(axis + 1) % 3] = rng() < 0.5 ? -h : h;
      c[(axis + 2) % 3] = rng() < 0.5 ? -h : h;
    } else {
      c[axis] = rng() < 0.5 ? -h : h;
      c[(axis + 1) % 3] = (rng() * 2 - 1) * h;
      c[(axis + 2) % 3] = (rng() * 2 - 1) * h;
    }
    put(out, i, c[0], c[1], c[2]);
  }
  rotate(out, count, 0.45, 0.6);
};

export const grid: ShapeGenerator = (out, count, rng, p) => {
  const cols = num(p, 'cols', 10);
  const rows = num(p, 'rows', 6);
  const w = num(p, 'width', 7.5);
  const h = num(p, 'height', 4.5);
  for (let i = 0; i < count; i++) {
    const r = rng();
    let x: number;
    let y: number;
    if (r < 0.2) {
      x = (Math.floor(rng() * (cols + 1)) / cols - 0.5) * w + gauss(rng) * 0.05;
      y = (Math.floor(rng() * (rows + 1)) / rows - 0.5) * h + gauss(rng) * 0.05;
    } else if (r < 0.6) {
      x = (rng() - 0.5) * w;
      y = (Math.floor(rng() * (rows + 1)) / rows - 0.5) * h;
    } else {
      x = (Math.floor(rng() * (cols + 1)) / cols - 0.5) * w;
      y = (rng() - 0.5) * h;
    }
    put(out, i, x, y, -0.04 * x * x);
  }
  rotate(out, count, -0.15, 0);
};

export const globe: ShapeGenerator = (out, count, rng, p) => {
  const radius = num(p, 'radius', 3);
  const meridians = num(p, 'meridians', 12);
  const parallels = num(p, 'parallels', 7);
  for (let i = 0; i < count; i++) {
    const r = rng();
    let lat: number;
    let lon: number;
    if (r < 0.45) {
      lon = (Math.floor(rng() * meridians) / meridians) * TAU;
      lat = (rng() - 0.5) * Math.PI;
    } else if (r < 0.9) {
      lat = ((Math.floor(rng() * parallels) + 1) / (parallels + 1) - 0.5) * Math.PI;
      lon = rng() * TAU;
    } else {
      lat = Math.asin(rng() * 2 - 1);
      lon = rng() * TAU;
    }
    put(out, i, Math.cos(lat) * Math.cos(lon) * radius, Math.sin(lat) * radius, Math.cos(lat) * Math.sin(lon) * radius);
  }
  rotate(out, count, 0.35, 0.4);
};

export const knot: ShapeGenerator = (out, count, rng, p) => {
  const pp = num(p, 'p', 2);
  const q = num(p, 'q', 3);
  const tube = num(p, 'tube', 0.3);
  for (let i = 0; i < count; i++) {
    const t = rng() * TAU;
    const r = 2 + Math.cos(q * t);
    const k = tube * Math.sqrt(rng());
    put(
      out,
      i,
      r * Math.cos(pp * t) * 1.1 + gauss(rng) * k,
      r * Math.sin(pp * t) * 1.1 + gauss(rng) * k,
      -Math.sin(q * t) * 1.1 + gauss(rng) * k,
    );
  }
  rotate(out, count, 0.3, 0.2);
};

export const wave: ShapeGenerator = (out, count, rng, p) => {
  const rows = num(p, 'rows', 28);
  const amp = num(p, 'amplitude', 0.7);
  for (let i = 0; i < count; i++) {
    const y = (Math.floor(rng() * rows) / (rows - 1) - 0.5) * 5;
    const x = (rng() - 0.5) * 7.5;
    put(out, i, x, y, amp * Math.sin(x * 1.1 + y * 0.9) + amp * 0.5 * Math.cos(y * 1.8 - x * 0.4));
  }
  rotate(out, count, -0.35, 0);
};

export const galaxy: ShapeGenerator = (out, count, rng, p) => {
  const arms = num(p, 'arms', 3);
  const radius = num(p, 'radius', 3.6);
  for (let i = 0; i < count; i++) {
    if (rng() < 0.15) {
      put(out, i, gauss(rng) * 0.5, gauss(rng) * 0.35, gauss(rng) * 0.5);
      continue;
    }
    const d = Math.pow(rng(), 0.7) * radius;
    const a = (Math.floor(rng() * arms) / arms) * TAU + d * 1.4 + gauss(rng) * 0.35;
    put(out, i, Math.cos(a) * d, gauss(rng) * 0.12 * (1 - d / radius), Math.sin(a) * d);
  }
  rotate(out, count, 0.9, 0);
};

export const atom: ShapeGenerator = (out, count, rng, p) => {
  const radius = num(p, 'radius', 3);
  const orbits = num(p, 'orbits', 3);
  const tilt = 1.25;
  for (let i = 0; i < count; i++) {
    if (rng() < 0.2) {
      const k = 0.6 * Math.cbrt(rng());
      const th = rng() * TAU;
      const ph = Math.acos(rng() * 2 - 1);
      put(out, i, k * Math.sin(ph) * Math.cos(th), k * Math.cos(ph), k * Math.sin(ph) * Math.sin(th));
      continue;
    }
    // Orbit in XZ, tilted around X, then spun around Z per orbit.
    const a = rng() * TAU;
    const x0 = Math.cos(a) * radius;
    const z0 = Math.sin(a) * radius;
    const y1 = -z0 * Math.cos(tilt) + gauss(rng) * 0.05;
    const z1 = z0 * Math.sin(tilt);
    const spin = (Math.floor(rng() * orbits) / orbits) * Math.PI;
    put(out, i, x0 * Math.cos(spin) - y1 * Math.sin(spin), x0 * Math.sin(spin) + y1 * Math.cos(spin), z1);
  }
};

export const flower: ShapeGenerator = (out, count, rng, p) => {
  const petals = num(p, 'petals', 5);
  const radius = num(p, 'radius', 3.2);
  for (let i = 0; i < count; i++) {
    const th = rng() * TAU;
    const edge = rng() < 0.5 ? 1 : Math.sqrt(rng());
    const d = radius * Math.abs(Math.cos((petals / 2) * th)) * edge;
    put(out, i, Math.cos(th) * d, Math.sin(th) * d, -0.6 * (d / radius) ** 2 + gauss(rng) * 0.05);
  }
  rotate(out, count, -0.3, 0);
};

export const ring: ShapeGenerator = (out, count, rng, p) => {
  const radius = num(p, 'radius', 3);
  for (let i = 0; i < count; i++) {
    if (rng() < 0.75) {
      const a = rng() * TAU;
      const d = radius + gauss(rng) * 0.18;
      put(out, i, Math.cos(a) * d, Math.sin(a) * d, gauss(rng) * 0.15);
    } else {
      const u = rng();
      const a = u * TAU * 3;
      const d = u * radius * 0.85;
      put(out, i, Math.cos(a) * d, Math.sin(a) * d, (u - 1) * 1.5);
    }
  }
};

type Pt = readonly [number, number];
interface Stroke {
  pts: readonly Pt[];
  /** Particle density multiplier relative to stroke length. */
  density?: number;
  /** Extra relief toward the viewer. */
  z?: number;
  closed?: boolean;
  /** Straight segments instead of a smooth curve. */
  straight?: boolean;
}

/** Dense polyline [x0, y0, x1, y1, ...] through the stroke's points (Catmull-Rom unless straight). */
function densify(s: Stroke): number[] {
  const { pts, closed = false, straight = false } = s;
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segments = closed ? n : n - 1;
  const steps = straight ? 1 : 12;
  const res: number[] = [];
  for (let seg = 0; seg < segments; seg++) {
    const p0 = at(seg - 1), p1 = at(seg), p2 = at(seg + 1), p3 = at(seg + 2);
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      for (let c = 0; c < 2; c++) {
        res.push(
          straight
            ? p1[c]
            : 0.5 *
                (2 * p1[c] +
                  (-p0[c] + p2[c]) * t +
                  (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 +
                  (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3),
        );
      }
    }
  }
  const end = closed ? at(0) : at(n - 1);
  res.push(end[0], end[1]);
  return res;
}

/** Picks points along strokes, proportional to length x density. */
function sampleStrokes(strokes: Stroke[], out: Float32Array, start: number, count: number, rng: () => number, relief: (x: number, y: number) => number): void {
  const lines = strokes.map((s) => {
    const poly = densify(s);
    const cum = [0];
    for (let i = 2; i < poly.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(poly[i] - poly[i - 2], poly[i + 1] - poly[i - 1]));
    return { s, poly, cum, weight: cum[cum.length - 1] * (s.density ?? 1) };
  });
  const total = lines.reduce((a, l) => a + l.weight, 0);
  for (let i = start; i < start + count; i++) {
    let pick = rng() * total;
    let line = lines[0];
    for (const l of lines) {
      line = l;
      if ((pick -= l.weight) <= 0) break;
    }
    const { poly, cum, s } = line;
    const d = rng() * cum[cum.length - 1];
    let k = 1;
    while (k < cum.length - 1 && cum[k] < d) k++;
    const f = (d - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    const x = poly[(k - 1) * 2] + (poly[k * 2] - poly[(k - 1) * 2]) * f + gauss(rng) * 0.018;
    const y = poly[(k - 1) * 2 + 1] + (poly[k * 2 + 1] - poly[(k - 1) * 2 + 1]) * f + gauss(rng) * 0.018;
    put(out, i, x, y, relief(x, y) + (s.z ?? 0));
  }
}

// Icon-like shapes for the About and Contact stops: line drawings facing +Z, meant to sway, not spin.

function circle(cx: number, cy: number, r: number, n = 24): Pt[] {
  const pts: Pt[] = [];
  for (let k = 0; k < n; k++) pts.push([cx + Math.cos((k / n) * TAU) * r, cy + Math.sin((k / n) * TAU) * r]);
  return pts;
}

const flat = () => 0;

/** Oval ridges around a core sitting a bit high, with breaks; outer ridges open at the bottom. */
export const fingerprint: ShapeGenerator = (out, count, rng, p) => {
  const ridges = num(p, 'ridges', 7);
  const strokes: Stroke[] = [];
  for (let k = 0; k < ridges; k++) {
    const f = (k + 1) / ridges;
    const rx = 0.2 + 2.1 * f;
    const ry = 0.4 + 2.7 * f;
    const cy = 0.55 * (1 - f);
    const outer = f > 0.65;
    const gap = outer ? 0.8 + (f - 0.65) * 2.4 : 0.5 + 0.2 * (k % 3);
    const start = outer ? -Math.PI / 2 + gap / 2 : (k * 2.39) % TAU;
    const span = TAU - gap;
    const pts: Pt[] = [];
    for (let j = 0; j <= 28; j++) {
      const a = start + (span * j) / 28;
      const w = 1 + 0.05 * Math.sin(3 * a + k);
      pts.push([Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
    }
    strokes.push({ pts });
  }
  sampleStrokes(strokes, out, 0, count, rng, (x, y) => 0.4 * Math.max(0, 1 - (x / 2.6) ** 2 - (y / 3.4) ** 2));
  rotate(out, count, 0, num(p, 'turn', -0.2));
};

/** Compass dial: ring, ticks, an 8-point rose and a raised needle. */
export const compass: ShapeGenerator = (out, count, rng, p) => {
  const R = num(p, 'radius', 3);
  const strokes: Stroke[] = [
    { pts: circle(0, 0, R, 40), closed: true, density: 1.2 },
    { pts: circle(0, 0, R * 0.86, 40), closed: true, density: 0.5 },
  ];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU;
    const r0 = R * (k % 4 === 0 ? 0.7 : 0.78);
    strokes.push({ pts: [[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86]], straight: true });
  }
  const star = (len: number, w: number, a0: number, density: number) => {
    const pts: Pt[] = [];
    for (let j = 0; j < 8; j++) {
      const r = j % 2 ? w : len;
      const a = a0 + (j * Math.PI) / 4;
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      if (j % 2 === 0) strokes.push({ pts: [[0, 0], [Math.cos(a) * len, Math.sin(a) * len]], straight: true, density: 0.5 });
    }
    strokes.push({ pts, closed: true, straight: true, density });
  };
  star(R * 0.62, R * 0.14, Math.PI / 2, 1);
  star(R * 0.4, R * 0.1, Math.PI / 4, 0.6);
  // Needle pointing a bit east of north, raised toward the viewer.
  const t = num(p, 'needle', -0.45);
  const L = R * 0.8;
  const W = R * 0.12;
  const n: Pt = [-Math.sin(t) * L, Math.cos(t) * L];
  const s: Pt = [Math.sin(t) * L * 0.7, -Math.cos(t) * L * 0.7];
  const e: Pt = [Math.cos(t) * W, Math.sin(t) * W];
  const w: Pt = [-Math.cos(t) * W, -Math.sin(t) * W];
  strokes.push({ pts: [n, e, s, w], closed: true, straight: true, z: 0.35, density: 2 });
  for (const f of [0.3, 0.6]) strokes.push({ pts: [n, [e[0] * f + w[0] * (1 - f), e[1] * f + w[1] * (1 - f)]], straight: true, z: 0.35, density: 1.5 });
  strokes.push({ pts: circle(0, 0, R * 0.08, 10), closed: true, z: 0.4, density: 2 });
  sampleStrokes(strokes, out, 0, count, rng, flat);
  rotate(out, count, -0.2, num(p, 'turn', -0.2));
};

/** Open book: two curved pages with lines of text, page edges and a ribbon bookmark. */
export const book: ShapeGenerator = (out, count, rng, p) => {
  const W = num(p, 'width', 2.7);
  const H = num(p, 'height', 3.6);
  const strokes: Stroke[] = [{ pts: [[0, -H / 2], [0, H / 2]], straight: true, density: 1.4 }];
  for (const side of [-1, 1]) {
    strokes.push({ pts: [[0, H / 2], [side * W, H / 2], [side * W, -H / 2], [0, -H / 2]], straight: true, density: 1.2 });
    // Page stack under the outer edge.
    for (let k = 1; k <= 3; k++) {
      const d = k * 0.07;
      strokes.push({ pts: [[side * (W + d), H / 2 - d], [side * (W + d), -H / 2 - d], [side * 0.05, -H / 2 - d]], straight: true, density: 0.45 });
    }
    for (let r = 0; r < 8; r++) {
      const y = H / 2 - 0.5 - r * 0.38;
      const end = r % 4 === 3 ? 0.55 : 0.88;
      const split = 0.3 + ((r * 0.37 + (side > 0 ? 0.2 : 0)) % 0.4);
      for (const [a, b] of [[0.14, split], [split + 0.06, end]]) {
        if (b <= a) continue;
        strokes.push({ pts: [[side * a * W, y], [side * b * W, y]], straight: true, density: 0.7 });
      }
    }
  }
  strokes.push({ pts: [[0.18, -H / 2], [0.22, -H / 2 - 0.75], [0.34, -H / 2 - 0.6], [0.44, -H / 2 - 0.78], [0.42, -H / 2]], straight: true, z: 0.1, density: 1.2 });
  // Pages rise from the spine, then flatten.
  sampleStrokes(strokes, out, 0, count, rng, (x) => {
    const u = Math.min(1, Math.abs(x) / W);
    return 0.9 * Math.sqrt(u) * (1 - 0.55 * u);
  });
  for (let i = 0; i < count; i++) out[i * 4 + 1] += 0.2;
  rotate(out, count, -0.45, num(p, 'turn', 0));
};

/** Envelope: a thin slab with the closed flap and the lower folds on its front. */
export const envelope: ShapeGenerator = (out, count, rng, p) => {
  const W = num(p, 'width', 5);
  const H = num(p, 'height', 3.3);
  const x = W / 2, y = H / 2, d = 0.14;
  const strokes: Stroke[] = [
    { pts: [[-x, -y], [x, -y], [x, y], [-x, y]], closed: true, straight: true, z: d, density: 1.2 },
    { pts: [[-x, -y], [x, -y], [x, y], [-x, y]], closed: true, straight: true, z: -d, density: 0.4 },
    { pts: [[-x, y], [0, -0.2], [x, y]], straight: true, z: d + 0.04, density: 1.4 },
    { pts: [[-x, -y], [-0.85, 0.35]], straight: true, z: d, density: 0.7 },
    { pts: [[x, -y], [0.85, 0.35]], straight: true, z: d, density: 0.7 },
  ];
  sampleStrokes(strokes, out, 0, count, rng, flat);
  rotate(out, count, -0.12, num(p, 'turn', -0.2));
};

/** A rounded tile with an embossed "in" (LinkedIn). */
export const linkedin: ShapeGenerator = (out, count, rng, p) => {
  const h = num(p, 'size', 4.6) / 2;
  const c = 0.6;
  const tile: Pt[] = [];
  for (const [qx, qy, a0] of [[1, 1, 0], [-1, 1, 0.25], [-1, -1, 0.5], [1, -1, 0.75]] as const) {
    for (let k = 0; k <= 4; k++) {
      const a = (a0 + k / 16) * TAU;
      tile.push([qx * (h - c) + Math.cos(a) * c, qy * (h - c) + Math.sin(a) * c]);
    }
  }
  const outline = Math.floor(count * 0.42);
  const letters = count - outline;
  sampleStrokes(
    [{ pts: tile, closed: true, straight: true, z: 0.2, density: 1 }, { pts: tile, closed: true, straight: true, z: -0.2, density: 0.35 }],
    out, 0, outline, rng, flat,
  );
  const inside = (x: number, y: number) => {
    const ry = Math.hypot(x - 0.6, y + 0.35);
    return (
      Math.hypot(x + 1.15, y - 1.1) < 0.37 ||
      (y > -1.55 && y < 0.5 && ((x > -1.45 && x < -0.85) || (x > -0.4 && x < 0.2))) ||
      (x > 1 && x < 1.6 && y > -1.55 && y < -0.35) ||
      (y >= -0.35 && ry > 0.4 && ry < 1)
    );
  };
  for (let i = outline; i < outline + letters; i++) {
    let x = 0, y = 0;
    do {
      x = -1.55 + rng() * 3.2;
      y = -1.6 + rng() * 3.1;
    } while (!inside(x, y));
    put(out, i, x, y, 0.32 + gauss(rng) * 0.03);
  }
  rotate(out, count, 0, num(p, 'turn', -0.2));
};

/** A git graph: a main line, a branch leaving and merging back, commits as rings (GitHub). */
export const branches: ShapeGenerator = (out, count, rng, p) => {
  const mx = -1.1, bx = 1.1;
  const strokes: Stroke[] = [
    { pts: [[mx, -3], [mx, 3]], straight: true, density: 1.2 },
    { pts: [[mx, -2], [mx + 0.05, -1.4], [0.3, -0.95], [bx, -0.4], [bx, 0.9], [0.3, 1.45], [mx + 0.05, 1.9], [mx, 2.4]], z: 0.35, density: 1.2 },
  ];
  for (const [x, y, z] of [[mx, -2.6, 0], [mx, 0.25, 0], [mx, 2.6, 0], [bx, 0.25, 0.35]] as const) {
    strokes.push({ pts: circle(x, y, 0.38, 16), closed: true, z, density: 2.2 });
    strokes.push({ pts: circle(x, y, 0.16, 8), closed: true, z, density: 1.5 });
  }
  sampleStrokes(strokes, out, 0, count, rng, flat);
  rotate(out, count, 0, num(p, 'turn', -0.3));
};

/** A résumé page with a folded corner, a photo block and lines of text. */
export const resume: ShapeGenerator = (out, count, rng, p) => {
  const x = num(p, 'width', 3.8) / 2;
  const y = num(p, 'height', 5) / 2;
  const f = 0.9;
  const page: Pt[] = [[-x, -y], [x, -y], [x, y - f], [x - f, y], [-x, y]];
  const strokes: Stroke[] = [
    { pts: page, closed: true, straight: true, z: 0.08, density: 1.2 },
    { pts: page, closed: true, straight: true, z: -0.08, density: 0.35 },
    { pts: [[x - f, y], [x - f, y - f], [x, y - f]], straight: true, z: 0.14, density: 1.2 },
    { pts: [[-1.45, 1.0], [-0.55, 1.0], [-0.55, 1.9], [-1.45, 1.9]], closed: true, straight: true, z: 0.1, density: 1.2 },
    { pts: [[-0.3, 1.7], [0.6, 1.7]], straight: true, z: 0.1, density: 1.6 },
    { pts: [[-0.3, 1.25], [0.25, 1.25]], straight: true, z: 0.1, density: 0.8 },
    { pts: [[-1.5, 0.6], [1.5, 0.6]], straight: true, z: 0.1, density: 0.5 },
  ];
  // Rows of text (null = paragraph break).
  const ends = [1.4, 1.1, 1.45, 0.4, null, 1.3, 1.45, 0.9, 1.2];
  ends.forEach((end, r) => {
    if (end !== null) strokes.push({ pts: [[-1.5, 0.2 - r * 0.38], [end, 0.2 - r * 0.38]], straight: true, z: 0.1, density: 0.7 });
  });
  sampleStrokes(strokes, out, 0, count, rng, flat);
  rotate(out, count, -0.08, num(p, 'turn', -0.2));
};

/** Database: a stack of three cylinder segments (rims, a filled top, a sparse wall), tilted to show the top. */
export const database: ShapeGenerator = (out, count, rng, p) => {
  const r = num(p, 'radius', 2.4);
  const h = num(p, 'height', 4.4);
  const top = h / 2;
  const rims = [top, top - h / 3, top - (2 * h) / 3, -top];
  for (let i = 0; i < count; i++) {
    const a = rng() * TAU;
    const pick = rng();
    if (pick < 0.55) {
      const y = rims[Math.floor(rng() * rims.length)];
      put(out, i, Math.cos(a) * r, y + gauss(rng) * 0.04, Math.sin(a) * r);
    } else if (pick < 0.8) {
      const k = r * Math.sqrt(rng());
      put(out, i, Math.cos(a) * k, top, Math.sin(a) * k);
    } else {
      put(out, i, Math.cos(a) * r, -top + rng() * h, Math.sin(a) * r);
    }
  }
  rotate(out, count, num(p, 'tilt', 0.45), 0);
};

function roundRect(x0: number, y0: number, x1: number, y1: number, r: number): Pt[] {
  const pts: Pt[] = [];
  const corners: [number, number, number][] = [[x1 - r, y0 + r, -0.25], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 0.25], [x0 + r, y0 + r, 0.5]];
  for (const [cx, cy, a0] of corners) {
    for (let k = 0; k <= 4; k++) {
      const a = (a0 + k / 16) * TAU;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** A phone showing a month's checklist of charges: header with arrows, rows (box, label, amount), a total. */
export const phone: ShapeGenerator = (out, count, rng, p) => {
  const x = 1.55, y = 2.9;
  const body = roundRect(-x, -y, x, y, 0.45);
  const strokes: Stroke[] = [
    { pts: body, closed: true, straight: true, z: 0.1, density: 1.1 },
    { pts: body, closed: true, straight: true, z: -0.1, density: 0.35 },
    { pts: [[-0.35, 2.55], [0.35, 2.55]], straight: true, z: 0.12, density: 1.2 },
    { pts: [[-0.55, 1.95], [0.55, 1.95]], straight: true, z: 0.15, density: 2.4 },
    { pts: [[-0.9, 2.2], [-1.15, 1.95], [-0.9, 1.7]], straight: true, z: 0.15, density: 1.6 },
    { pts: [[0.9, 2.2], [1.15, 1.95], [0.9, 1.7]], straight: true, z: 0.15, density: 1.6 },
    { pts: [[-1.15, -2.05], [1.15, -2.05]], straight: true, z: 0.12, density: 0.6 },
    { pts: [[0.35, -2.45], [1.1, -2.45]], straight: true, z: 0.15, density: 2.2 },
  ];
  [1.2, 0.5, -0.2, -0.9, -1.6].forEach((ry, r) => {
    const s = 0.16;
    strokes.push({ pts: [[-1.15, ry - s], [-0.83, ry - s], [-0.83, ry + s], [-1.15, ry + s]], closed: true, straight: true, z: 0.15, density: 1.6 });
    if (r < 3) strokes.push({ pts: [[-1.1, ry], [-1.0, ry - 0.1], [-0.8, ry + 0.25]], straight: true, z: 0.2, density: 2 });
    strokes.push({ pts: [[-0.6, ry], [0.25 - (r % 2) * 0.3, ry]], straight: true, z: 0.12, density: 0.9 });
    strokes.push({ pts: [[0.6, ry], [1.1, ry]], straight: true, z: 0.12, density: 1.4 });
  });
  sampleStrokes(strokes, out, 0, count, rng, flat);
  rotate(out, count, -0.08, num(p, 'turn', -0.2));
};

/** A browser window (title bar, three dots) framing a small particle sea, like this site's landing. */
export const browser: ShapeGenerator = (out, count, rng, p) => {
  const x = 3, y = 2.1;
  const win = roundRect(-x, -y, x, y, 0.3);
  const strokes: Stroke[] = [
    { pts: win, closed: true, straight: true, z: 0.1, density: 1 },
    { pts: win, closed: true, straight: true, z: -0.1, density: 0.3 },
    { pts: [[-x, 1.45], [x, 1.45]], straight: true, z: 0.1, density: 0.9 },
    { pts: [[-1.2, 1.78], [1.6, 1.78]], straight: true, z: 0.1, density: 0.5 },
  ];
  for (const cx of [-2.65, -2.3, -1.95]) strokes.push({ pts: circle(cx, 1.78, 0.1, 10), closed: true, z: 0.12, density: 2 });
  const frame = Math.floor(count * 0.45);
  sampleStrokes(strokes, out, 0, frame, rng, flat);
  // The sea: rows of waves, nearer rows lower, wider apart and taller, rising toward the viewer.
  const rows = 7;
  for (let i = frame; i < count; i++) {
    const r = Math.floor(rng() * rows);
    const t = r / (rows - 1);
    const u = (rng() * 2 - 1) * (x - 0.2);
    const wy = 1.0 - t * t * 2.7 + Math.sin(u * (2.2 - t) + r * 1.7) * (0.06 + t * 0.14);
    put(out, i, u, wy, 0.1 + t * 0.6);
  }
  rotate(out, count, -0.12, num(p, 'turn', -0.2));
};

/** A gamepad: rounded body with grips, a d-pad, four buttons and two sticks. */
export const gamepad: ShapeGenerator = (out, count, rng, p) => {
  const half: Pt[] = [[1.2, 1.15], [2.3, 1.05], [2.95, 0.2], [3.15, -1.0], [2.85, -1.75], [2.2, -1.8], [1.5, -0.95]];
  const body: Pt[] = [...half, ...half.map(([px, py]) => [-px, py] as Pt).reverse()];
  const d = 0.17, l = 0.5, dx = -1.8, dy = 0.15;
  const pad: Pt[] = [
    [dx - d, dy + l], [dx + d, dy + l], [dx + d, dy + d], [dx + l, dy + d], [dx + l, dy - d], [dx + d, dy - d],
    [dx + d, dy - l], [dx - d, dy - l], [dx - d, dy - d], [dx - l, dy - d], [dx - l, dy + d], [dx - d, dy + d],
  ];
  const strokes: Stroke[] = [
    { pts: body, closed: true, z: 0.15, density: 1.1 },
    { pts: body, closed: true, z: -0.15, density: 0.35 },
    { pts: pad, closed: true, straight: true, z: 0.25, density: 1.5 },
    { pts: [[-1.25, 1.15], [-1.9, 1.4], [-2.4, 1.2]], z: 0, density: 0.8 },
    { pts: [[1.25, 1.15], [1.9, 1.4], [2.4, 1.2]], z: 0, density: 0.8 },
  ];
  for (const [bx, by] of [[1.8, 0.55], [2.2, 0.15], [1.8, -0.25], [1.4, 0.15]] as const) {
    strokes.push({ pts: circle(bx, by, 0.17, 10), closed: true, z: 0.25, density: 2.4 });
  }
  for (const sx of [-0.75, 0.75]) {
    strokes.push({ pts: circle(sx, -0.55, 0.38, 16), closed: true, z: 0.25, density: 1.6 });
    strokes.push({ pts: circle(sx, -0.55, 0.18, 10), closed: true, z: 0.35, density: 1.4 });
  }
  sampleStrokes(strokes, out, 0, count, rng, flat);
  rotate(out, count, -0.15, num(p, 'turn', -0.2));
};
