import { Group, Plane, Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { damp, smoothstep } from '../../lib/math';
import type { JourneyConfig } from '../journey/config';
import type { LandingConfig } from './config';
import { createGlow } from './Glow';
import { Ocean } from './Ocean';

/** Intro reveal: the sea forms, then the hero text shows, then the buttons (the landing is interactive). */
export type RevealStage = 'forming' | 'text' | 'ready';

/**
 * The landing scene: particle ocean + horizon glow seen from a fixed camera with pointer parallax.
 * `start()` glides the camera toward the light; the flash rises over the end of the glide and
 * `onArrive` fires at its peak, where the engine cuts to the first stop. The ocean and the glow
 * stay under the journey (`journey()`), calmed down. `reveal()` builds it on arrival (points converge
 * from a scattered cloud, or a plain fade) and reports its stages; pointer and Enter wait for `ready`.
 */
export class Landing {
  readonly group = new Group();
  readonly ocean: Ocean;
  /** 0..1 overlay flash; keeps fading after the cut. */
  flash = 0;

  private readonly glow: ReturnType<typeof createGlow>;
  private readonly pointer = new Vector2();
  private readonly smoothPointer = new Vector2();
  private hasPointer = false;
  private readonly raycaster = new Raycaster();
  private readonly seaPlane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly hit = new Vector3();
  private time = 0;
  private progress = 0;
  private entering = false;
  private stage: RevealStage = 'ready';
  private revealFull = false;
  private revealClock = 0;
  /** The far ocean chunk is drawn during the journey (adaptive quality may drop it). */
  farOcean = true;

  constructor(
    private readonly config: LandingConfig,
    private readonly journeyConfig: JourneyConfig,
    private readonly timeScale: number,
    private readonly onArrive: () => void,
    private readonly onReveal: (stage: RevealStage) => void,
  ) {
    this.ocean = new Ocean(config, journeyConfig);
    this.glow = createGlow(config, journeyConfig);
    this.group.add(this.glow.mesh, this.ocean.points, this.ocean.far);
  }

  /** 0 on the landing, eases to 1 during the journey. */
  get calm(): number {
    return this.ocean.uniforms.uCalm.value;
  }

  /** Pointer in NDC (-1..1). */
  setPointer(x: number, y: number): void {
    this.pointer.set(x, y);
    this.hasPointer = true;
  }

  /** The landing is shown and reacts to the pointer / Enter. */
  get ready(): boolean {
    return this.stage === 'ready';
  }

  start(): void {
    if (this.ready) this.entering = true;
  }

  /** Builds the landing: `full` = points converge from a scattered cloud, otherwise a plain fade-in. */
  reveal(full: boolean): void {
    this.revealFull = full;
    this.revealClock = 0;
    this.setStage('forming');
    this.applyReveal(0);
  }

  /** Shows the formed landing at once. */
  skipReveal(): void {
    this.applyReveal(1);
    this.setStage('ready');
  }

  /** Back to the initial view, no flash, no calm. */
  reset(): void {
    this.entering = false;
    this.progress = 0;
    this.flash = 0;
    this.ocean.uniforms.uCalm.value = 0;
    this.glow.uniforms.uIntensity.value = 1;
    this.ocean.far.visible = false;
  }

  /** Flash peak for a cut that skips the glide. */
  flashTo(value: number): void {
    this.flash = Math.max(this.flash, value);
  }

  update(rawDt: number, camera: PerspectiveCamera): void {
    const cfg = this.config;
    const dt = this.advance(rawDt);

    if (!this.ready) this.advanceReveal(dt);
    if (this.entering && this.progress < 1) this.progress = Math.min(1, this.progress + dt / cfg.enter.duration);
    const ease = smoothstep(0, 1, this.progress);

    const c = cfg.camera;
    const k = c.pointerEase;
    const live = this.ready;
    this.smoothPointer.x = damp(this.smoothPointer.x, live ? this.pointer.x : 0, k, dt);
    this.smoothPointer.y = damp(this.smoothPointer.y, live ? this.pointer.y : 0, k, dt);
    camera.position.set(
      c.position.x + c.travel.x * ease + this.smoothPointer.x * c.parallaxX,
      c.position.y + c.travel.y * ease + this.smoothPointer.y * c.parallaxY,
      c.position.z + c.travel.z * ease,
    );
    camera.lookAt(c.look);
    this.glow.update(camera);

    this.updateRipple(camera);

    this.flash = smoothstep(cfg.enter.flashFrom, 1, this.progress);
    if (this.entering && this.progress >= 1) {
      this.entering = false;
      this.progress = 0;
      this.flash = 1;
      this.onArrive();
    }
  }

  /**
   * Journey frame (camera placed by the engine at depth `cameraZ`): the sea keeps moving and
   * calms down, the pointer ripple is off, the glow stays ahead of the camera, dimmer.
   */
  journey(rawDt: number, camera: PerspectiveCamera, cameraZ: number): void {
    const dt = this.advance(rawDt);
    const j = this.journeyConfig;
    const u = this.ocean.uniforms;
    u.uCalm.value = damp(u.uCalm.value, 1, j.calm.rate, dt);
    u.uPointer.value.set(0, -1e4);
    this.ocean.far.visible = this.farOcean;
    const glow = this.glow.uniforms.uIntensity;
    glow.value = damp(glow.value, j.glow.intensity, j.calm.rate, dt);
    this.glow.follow(camera, cameraZ);
    this.flash = Math.max(0, this.flash - dt * this.config.enter.flashFade);
  }

  private advanceReveal(dt: number): void {
    const r = this.config.reveal;
    this.revealClock += dt;
    const span = Math.max(1e-3, this.revealFull ? r.duration : r.fadeDuration);
    this.applyReveal(Math.min(1, this.revealClock / span));
    const after = this.revealClock - span;
    if (this.stage === 'forming' && after >= r.textDelay) this.setStage('text');
    if (this.stage === 'text' && after >= r.textDelay + r.buttonsDelay) this.setStage('ready');
  }

  /** Reveal progress `p` (0..1) into the sea (convergence or alpha) and the glow. */
  private applyReveal(p: number): void {
    const u = this.ocean.uniforms;
    const full = this.revealFull && p < 1;
    u.uReveal.value.x = full ? p : 1;
    const alpha = full ? 1 : smoothstep(0, 1, p);
    u.uFlight.value.w = alpha;
    this.glow.uniforms.uIntensity.value = full ? smoothstep(this.config.reveal.glowFrom, 1, p) : alpha;
  }

  private setStage(stage: RevealStage): void {
    if (stage === this.stage) return;
    this.stage = stage;
    this.onReveal(stage);
  }

  /** Advances the sea's clock; returns the clamped frame delta. */
  private advance(rawDt: number): number {
    const dt = Math.min(rawDt, this.config.maxDelta);
    this.time += dt * this.timeScale;
    this.ocean.uniforms.uTime.value = this.time;
    return dt;
  }

  /** Ripple center = where the pointer's ray meets the sea level, through the current (moving) camera. */
  private updateRipple(camera: PerspectiveCamera): void {
    const center = this.ocean.uniforms.uPointer.value;
    if (!this.hasPointer || !this.ready) {
      center.set(this.config.ripple.restX, this.config.ripple.restZ);
      return;
    }
    camera.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointer, camera);
    const ray = this.raycaster.ray;
    const level = this.config.waves.level;
    this.seaPlane.constant = -level;
    if (!ray.intersectPlane(this.seaPlane, this.hit)) {
      // Above the horizon there is no sea under the pointer: move the rings out of sight.
      center.set(0, -1e4);
      return;
    }
    // Refine against the displaced surface (same waves as the shader) so rings sit exactly under the pointer.
    for (let i = 0; i < 3; i++) {
      this.seaPlane.constant = -(level + this.waveHeight(this.hit.x, this.hit.z));
      if (!ray.intersectPlane(this.seaPlane, this.hit)) break;
    }
    center.set(this.hit.x, this.hit.z);
  }

  /** Mirrors wave() in ocean.vert.glsl. */
  private waveHeight(x: number, z: number): number {
    const { a, b, c } = this.config.waves;
    const t = this.time;
    return (
      Math.sin(x * a.freq + t * a.speed) * a.amp +
      Math.sin(z * b.freq + t * b.speed + x * b.cross) * b.amp +
      Math.sin((x + z) * c.freq + t * c.speed) * c.amp
    );
  }

  setViewport(heightPx: number): void {
    this.ocean.uniforms.uPx.value = heightPx;
  }

  dispose(): void {
    this.ocean.dispose();
    this.glow.dispose();
  }
}
