import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3, Vector4, type IUniform } from 'three';
import { damp, mulberry32 } from '../../lib/math';
import fragmentShader from '../landing/shaders/ocean.frag.glsl?raw';
import waveChunk from '../shaders/wave.glsl?raw';
import type { JourneyConfig } from './config';
import vertexShader from './shaders/stream.vert.glsl?raw';

/** Uniforms owned by the ocean that the stream must share (same clock, waves, calm, path). */
export type SharedUniforms = Record<
  'uTime' | 'uLevel' | 'uWaveA' | 'uWaveB' | 'uWaveC' | 'uCalm' | 'uPath' | 'uCalmWave' | 'uPx' | 'uFovScale',
  IUniform
>;

/**
 * The path: a flat ribbon of light riding the calmed waves. Every particle is drawn as a head plus
 * fading trail points along its past positions (all computed in the shader); the vertex buffer is
 * trail-major so a draw range can drop trail points.
 */
export class Stream {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly uniforms;
  /** Normalized camera speed (0..speedMax), drives flow and trail length. */
  private speed = 0;
  private phase = 0;

  constructor(
    private readonly config: JourneyConfig,
    shared: SharedUniforms,
    private readonly motion: number,
  ) {
    const s = config.stream;
    this.uniforms = {
      ...shared,
      uPhase: { value: 0 },
      uTrail: { value: s.trailRest },
      uTrails: { value: motion > 0 ? 1 : 0 },
      uNear: { value: 0 },
      uReveal: { value: 0 },
      uOn: { value: 0 },
      /** amount, target x, from, tighten */
      uConverge: { value: new Vector4() },
      uShape: { value: new Vector4() },
      uShape2: { value: new Vector4() },
      uLook: { value: new Vector4() },
      uColor: { value: s.color },
      uAccent: { value: s.accent },
    };
    const material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `${waveChunk}\n${vertexShader}`,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(this.build(s.count, s.trail), material);
    this.points.frustumCulled = false;
    this.sync();
  }

  sync(): void {
    const s = this.config.stream;
    const u = this.uniforms;
    u.uShape.value.set(s.window, s.width, s.sway, s.lift);
    u.uShape2.value.set(s.thickness, s.disperse, s.disperseLift, s.headBoost);
    u.uLook.value.set(s.size, s.sizeRandom, s.maxPx, s.alpha);
  }

  /** Rebuilds the particles for a quality level (counts are fixed otherwise). */
  setQuality(count: number, trail: number): void {
    const old = this.points.geometry;
    this.points.geometry = this.build(count, trail);
    old.dispose();
  }

  /** Back to invisible (landing). */
  reset(): void {
    this.uniforms.uOn.value = 0;
    this.speed = 0;
  }

  /**
   * `cameraZ` = camera depth, `stopSpeed` = camera speed in stops per second.
   * `on` = 1 during the journey (the stream fades in), 0 otherwise. `converge` (0..1) bends the
   * ribbon's far end toward x = `targetX` (the horizon glow).
   */
  update(dt: number, cameraZ: number, stopSpeed: number, on: number, converge = 0, targetX = 0): void {
    const s = this.config.stream;
    const u = this.uniforms;
    this.speed = damp(this.speed, Math.min(s.speedMax, stopSpeed * s.speedGain), s.speedRate, dt);
    this.phase += dt * (s.flow + this.speed * s.flowSpeed) * (this.motion > 0 ? 1 : 0.3);
    u.uPhase.value = this.phase;
    u.uTrail.value = s.trailRest + this.speed * s.trailSpeed;
    u.uNear.value = cameraZ + s.behind;
    // Converging, the ribbon is revealed up to the end of its window.
    u.uReveal.value = cameraZ - (s.reveal + (s.window - s.behind - s.reveal) * converge);
    u.uConverge.value.set(converge, targetX, s.converge.from, s.converge.tighten);
    u.uOn.value = damp(u.uOn.value, on, s.onRate, dt);
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }

  private build(count: number, trail: number): BufferGeometry {
    const rng = mulberry32(21);
    const n = count * trail;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 2);
    const r = new Vector3();
    for (let i = 0; i < count; i++) {
      r.set(rng(), rng(), rng());
      const w = rng();
      for (let k = 0; k < trail; k++) {
        const v = k * count + i;
        pos[v * 3] = r.x;
        pos[v * 3 + 1] = r.y;
        pos[v * 3 + 2] = r.z;
        seed[v * 2] = w;
        seed[v * 2 + 1] = trail > 1 ? k / (trail - 1) : 0;
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(pos, 3));
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 2));
    return geometry;
  }
}
