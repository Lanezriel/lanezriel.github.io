import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { mulberry32 } from '../../lib/math';
import type { JourneyConfig } from '../journey/config';
import waveChunk from '../shaders/wave.glsl?raw';
import type { LandingConfig } from './config';
import fragmentShader from './shaders/ocean.frag.glsl?raw';
import vertexShader from './shaders/ocean.vert.glsl?raw';

interface GridSpec {
  columns: number;
  rows: number;
  width: number;
  near: number;
  depth: number;
  jitterX: number;
  jitterZ: number;
}

const gridKey = (g: GridSpec) => `${g.columns}|${g.rows}|${g.width}|${g.near}|${g.depth}|${g.jitterX}|${g.jitterZ}`;

/** A jittered grid of sea points (x, 0, z) with a random value per point. */
function buildGrid(g: GridSpec, seed: number): BufferGeometry {
  const n = g.columns * g.rows;
  const pos = new Float32Array(n * 3);
  const rnd = new Float32Array(n);
  const rng = mulberry32(seed);
  let i = 0;
  for (let z = 0; z < g.rows; z++) {
    for (let x = 0; x < g.columns; x++) {
      pos[i * 3] = (x / g.columns - 0.5) * g.width + (rng() - 0.5) * g.jitterX;
      pos[i * 3 + 2] = g.near - (z / g.rows) * g.depth + (rng() - 0.5) * g.jitterZ;
      rnd[i++] = rng();
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(pos, 3));
  geometry.setAttribute('aRnd', new BufferAttribute(rnd, 1));
  return geometry;
}

/**
 * The sea: a jittered grid of points displaced by analytic waves on the GPU. After the landing it
 * calms down (uCalm) and a far chunk extends it along the journey.
 */
export class Ocean {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  /** Beyond the landing grid; only shown during the journey. */
  readonly far: Points<BufferGeometry, ShaderMaterial>;
  readonly uniforms;
  private gridKey = '';
  private farKey = '';

  constructor(
    private readonly config: LandingConfig,
    private readonly journey: JourneyConfig,
  ) {
    const c = config.colors;
    this.uniforms = {
      uTime: { value: 0 },
      uPointer: { value: new Vector2() },
      uPx: { value: 800 },
      uFovScale: { value: 1 },
      uLevel: { value: 0 },
      uWaveA: { value: new Vector3() },
      uWaveB: { value: new Vector4() },
      uWaveC: { value: new Vector3() },
      uRipple: { value: new Vector4() },
      uSparkleThreshold: { value: 1 },
      uSparkle: { value: new Vector3() },
      uPointSize: { value: new Vector4() },
      uAlpha: { value: new Vector3() },
      uNear: { value: c.near },
      uMid: { value: c.mid },
      uHorizon: { value: c.horizon },
      uCrest: { value: c.crest },
      uColorRange: { value: new Vector4() },
      uCalm: { value: 0 },
      uPath: { value: new Vector2() },
      uCalmWave: { value: new Vector4() },
      uCalmLook: { value: new Vector4() },
      uCalmTint: { value: journey.calm.tint },
      /** x = reveal progress (1 = formed) and uFlight.w = global alpha are driven by `Landing`. */
      uReveal: { value: new Vector4(1, 0, 0, 1) },
      uScatter: { value: new Vector4() },
      uFlight: { value: new Vector4(0, 0, 0, 1) },
    };
    const material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `${waveChunk}\n${vertexShader}`,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(new BufferGeometry(), material);
    this.points.frustumCulled = false;
    this.far = new Points(new BufferGeometry(), material);
    this.far.frustumCulled = false;
    this.far.visible = false;
    this.sync();
  }

  /** Pushes config values into uniforms; rebuilds the grids if their shape changed. */
  sync(): void {
    const { grid, waves, ripple, points: pt, colors } = this.config;
    const key = gridKey(grid);
    if (key !== this.gridKey) {
      this.gridKey = key;
      this.points.geometry.dispose();
      this.points.geometry = buildGrid(grid, 11);
    }
    const far = this.journey.farOcean;
    const fk = gridKey(far);
    if (fk !== this.farKey) {
      this.farKey = fk;
      this.far.geometry.dispose();
      this.far.geometry = buildGrid(far, 12);
    }
    const u = this.uniforms;
    u.uLevel.value = waves.level;
    u.uWaveA.value.set(waves.a.freq, waves.a.speed, waves.a.amp);
    u.uWaveB.value.set(waves.b.freq, waves.b.speed, waves.b.cross, waves.b.amp);
    u.uWaveC.value.set(waves.c.freq, waves.c.speed, waves.c.amp);
    u.uRipple.value.set(ripple.freq, ripple.speed, ripple.decay, ripple.amp);
    u.uSparkleThreshold.value = pt.sparkleThreshold;
    u.uSparkle.value.set(pt.sparkleSize, pt.sparkleMaxPx, pt.sparkleAlpha);
    u.uPointSize.value.set(pt.size, pt.sizeRandom, pt.minPx, pt.maxPx);
    u.uAlpha.value.set(pt.alpha, pt.nearBoost, pt.rippleBoost);
    u.uFovScale.value = pt.fovScale;
    u.uColorRange.value.set(colors.depth, colors.midAt, colors.crestFrom, colors.crestTo);
    const r = this.config.reveal;
    u.uReveal.value.set(u.uReveal.value.x, Math.min(r.stagger, 0.95), r.order, r.ease);
    u.uScatter.value.set(r.nearDist, r.farDist, r.spread, r.depthBias);
    u.uFlight.value.set(r.swirl, r.drift, r.flightTint, u.uFlight.value.w);

    const j = this.journey;
    u.uPath.value.set(j.path.amp, j.path.freq);
    u.uCalmWave.value.set(j.calm.waveCut, j.calm.pathFlatten, j.calm.flatFrom, j.calm.flatTo);
    u.uCalmLook.value.set(j.calm.rippleFlatten, j.calm.dim, j.calm.pathDim, j.calm.tintAmount);
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.far.geometry.dispose();
    this.points.material.dispose();
  }
}
