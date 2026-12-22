import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector4 } from 'three';
import { mulberry32 } from '../../lib/math';
import fragmentShader from '../landing/shaders/ocean.frag.glsl?raw';
import type { JourneyConfig } from './config';
import vertexShader from './shaders/ambient.vert.glsl?raw';
import type { SharedUniforms } from './Stream';

/** Dust motes along the path and distant stars; fades in with the ocean's calm. */
export class Ambient {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly uniforms;

  constructor(
    private readonly config: JourneyConfig,
    shared: Pick<SharedUniforms, 'uTime' | 'uCalm' | 'uPx' | 'uFovScale'>,
  ) {
    const a = config.ambient;
    this.uniforms = {
      ...shared,
      uLook: { value: new Vector4() },
      uColor: { value: a.color },
      uWarm: { value: a.warm },
    };
    const material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(build(a.count), material);
    this.points.frustumCulled = false;
    this.sync();
  }

  sync(): void {
    const a = this.config.ambient;
    this.uniforms.uLook.value.set(a.alpha, a.size, a.sizeRandom, a.maxPx);
  }

  /** Draws only the first `n` motes (they are in random order). */
  setCount(n: number): void {
    this.points.geometry.setDrawRange(0, n);
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}

function build(count: number): BufferGeometry {
  const rng = mulberry32(42);
  const pos = new Float32Array(count * 3);
  const rnd = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const star = i % 4 === 0;
    pos[i * 3] = (rng() - 0.5) * (star ? 240 : 90);
    pos[i * 3 + 1] = star ? 5 + rng() * 55 : -1 + rng() ** 2 * 14;
    pos[i * 3 + 2] = star ? -240 - rng() * 90 : -40 - rng() * 200;
    rnd[i] = rng();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(pos, 3));
  geometry.setAttribute('aRnd', new BufferAttribute(rnd, 1));
  return geometry;
}
