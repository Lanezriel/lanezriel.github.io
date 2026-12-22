import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Tier } from '../lib/capabilities';
import { layoutFor, type Layout } from '../lib/layout';
import { damp, smoothstep } from '../lib/math';
import { CameraRig } from './CameraRig';
import { Ambient } from './journey/Ambient';
import { JOURNEY_CONFIG, type JourneyConfig } from './journey/config';
import { Objects, type ObjectDef, type ObjectScreen } from './journey/Objects';
import { Stream } from './journey/Stream';
import { LANDING_CONFIG, type LandingConfig } from './landing/config';
import { Landing, type RevealStage } from './landing/Landing';
import { loadImage } from './particles/shapes/image';
import { specImages } from './particles/shapes/registry';
import { STOP_COUNT } from './path';

export interface EngineOptions {
  tier: Tier;
  reducedMotion: boolean;
  /** Overlay flash opacity (0..1) for the landing transition, drawn by the DOM. */
  onFlash?: (amount: number) => void;
  /** The Enter glide reached the light; the engine cuts to the scroll target right after this returns. */
  onEntered?: () => void;
  /** Landing intro reveal stage changed (the hero text shows from `text`, the buttons at `ready`). */
  onReveal?: (stage: RevealStage) => void;
  /** The WebGL context was lost and not restored in time: the app should drop the scene. */
  onContextFailed?: () => void;
}

/** How long a lost WebGL context may take to come back before the app falls back to plain sections (ms). */
const CONTEXT_RESTORE_TIMEOUT = 5000;

export type EngineMode = 'landing' | 'journey';

export class Engine {
  /** Smoothed fps and the current adaptive quality level (0 = full). */
  readonly stats = { fps: 60, quality: 0 };
  /** Landing tunables (debug panel); call `syncLanding()` after editing grid/wave values. */
  readonly landingConfig: LandingConfig = LANDING_CONFIG;
  /** Journey tunables (debug panel); call `syncJourney()` after editing them. */
  readonly journeyConfig: JourneyConfig = JOURNEY_CONFIG;

  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(LANDING_CONFIG.camera.fov, 1, 0.1, 400);
  private readonly rig: CameraRig;
  private readonly stream: Stream;
  private readonly ambient: Ambient;
  private readonly landing: Landing;
  private objects: Objects | null = null;
  private mode: EngineMode = 'landing';
  private lastFlash = -1;
  private readonly maxDpr: number;
  private readonly motion: number;
  private lastNow = 0;
  /** Adaptive quality: seconds in the journey, fps window accumulators, time of the last change. */
  private journeyTime = 0;
  private fpsTime = 0;
  private fpsFrames = 0;
  private lastQualityChange = -Infinity;
  private layout: Layout = 'wide';
  private readonly frameListeners = new Set<() => void>();
  private contextLost = false;
  private restoreTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly options: EngineOptions,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.maxDpr = options.tier === 'high' ? 1.5 : 1;
    this.motion = options.reducedMotion ? 0 : 1;

    const timeScale = options.reducedMotion ? this.landingConfig.reducedMotionTimeScale : 1;
    this.landing = new Landing(this.landingConfig, this.journeyConfig, timeScale, this.arrive, (stage) =>
      this.options.onReveal?.(stage),
    );
    this.landing.reveal(!options.reducedMotion);
    this.stream = new Stream(this.journeyConfig, this.shared(), this.motion);
    this.ambient = new Ambient(this.journeyConfig, this.shared());
    this.scene.add(this.landing.group, this.ambient.points, this.stream.points);
    this.rig = new CameraRig(this.camera, this.journeyConfig, this.motion);
    this.stats.quality = this.journeyConfig.quality.start[options.tier];
    this.applyQuality();

    this.applyMode();
    this.resize();
    window.addEventListener('resize', this.resize);
    document.addEventListener('visibilitychange', this.onVisibility);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.renderer.setAnimationLoop(this.tick);
  }

  /** Builds the journey objects, once the images they use are loaded (an image that fails falls back). */
  async setObjects(defs: ObjectDef[]): Promise<void> {
    const failed = new Set<string>();
    const srcs = [...new Set(defs.flatMap((d) => (d.spec ? specImages(d.spec) : [])))];
    await Promise.all(
      srcs.map((src) =>
        loadImage(src).catch((err: unknown) => {
          const ids = defs.filter((d) => d.spec && specImages(d.spec).includes(src)).map((d) => d.id);
          console.error(`Image of ${ids.join(', ')} could not be loaded (invalid file?), using the fallback shape.`, err);
          failed.add(src);
        }),
      ),
    );
    if (failed.size) {
      defs = defs.map((d) => (d.spec && specImages(d.spec).some((s) => failed.has(s)) ? { ...d, spec: d.fallback === undefined ? { shape: 'sphere' } : d.fallback } : d));
    }
    if (this.objects) {
      this.scene.remove(this.objects.points);
      this.objects.dispose();
    }
    const o = this.landing.ocean.uniforms;
    this.objects = new Objects(this.journeyConfig, defs, { uTime: o.uTime, uPath: o.uPath, uPx: o.uPx, uFovScale: o.uFovScale }, this.motion);
    this.scene.add(this.objects.points);
    this.applyQuality();
    this.applyMode();
    this.layoutObjects();
  }

  /** Target stop index (1 = first road stop; the landing is not on the path). The camera eases there. */
  setProgress(progress: number): void {
    this.rig.setProgress(progress);
  }

  /** Opened group (its kids replace the stop's objects), or null. */
  setGroup(id: string | null): void {
    this.objects?.setGroup(id);
  }

  /** Screen point (CSS px) the opened group's token is anchored to (the breadcrumb's back button). */
  setTokenAnchor(x: number, y: number): void {
    this.objects?.setTokenAnchor(x, y);
  }

  /** A card is hovered or focused: its object highlights as if hovered. */
  setCardHover(id: string | null): void {
    this.objects?.setCardHover(id);
  }

  /** Short highlight burst on an object (e.g. its value was copied). */
  pulse(id: string): void {
    this.objects?.pulse(id);
  }

  /** Where an object is on screen this frame (CSS px), for its card. */
  objectScreen(id: string): ObjectScreen | undefined {
    return this.objects?.screenOf(id);
  }

  /** Id of the object under the mouse (or whose card is hovered / focused). */
  get hovered(): string | null {
    return this.objects?.hovered ?? null;
  }

  /** Selectable object at a point (CSS px), or null. */
  pick(x: number, y: number): string | null {
    return this.mode === 'journey' ? (this.objects?.pick(x, y) ?? null) : null;
  }

  /** Landing: starts the camera glide toward the horizon light (ends with `onEntered` and a cut). */
  enter(): void {
    if (this.mode === 'landing') this.landing.start();
  }

  /** Shows the landing again, from its initial view: a short fade-in, or the full intro reveal if `full`. */
  showLanding(full = false): void {
    this.landing.reset();
    this.landing.reveal(full && this.motion > 0);
    this.stream.reset();
    this.objects?.reset();
    this.setMode('landing');
  }

  /** Cuts from the landing straight to the target stop, hidden by a short flash unless `flash` is false. */
  leaveLanding(flash = true): void {
    if (this.mode !== 'landing') return;
    this.landing.reset();
    this.landing.skipReveal();
    if (flash) this.landing.flashTo(this.landingConfig.enter.skipFlash);
    this.cutToJourney();
  }

  /** Re-applies landing config edits (debug panel), rebuilding the ocean grid if needed. */
  syncLanding(): void {
    this.landing.ocean.sync();
    if (this.mode === 'landing') this.applyMode();
  }

  /** Re-applies journey config edits (debug panel). */
  syncJourney(): void {
    this.landing.ocean.sync();
    this.stream.sync();
    this.ambient.sync();
    this.objects?.sync();
    this.layoutObjects();
  }

  /** Runs `listener` after every rendered frame (e.g. to place DOM labels). Returns a disposer. */
  onFrame(listener: () => void): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  /** Pointer in normalized device coordinates (-1..1). `mouse` = it also sways the camera and hovers objects. */
  setPointer(x: number, y: number, mouse = true): void {
    this.landing.setPointer(x, y);
    if (!mouse) return;
    this.rig.setPointer(x, y);
    this.objects?.setPointer(((x + 1) / 2) * window.innerWidth, ((1 - y) / 2) * window.innerHeight);
  }

  clearPointer(): void {
    this.rig.setPointer(0, 0);
    this.objects?.clearPointer();
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('visibilitychange', this.onVisibility);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    clearTimeout(this.restoreTimer);
    this.landing.dispose();
    this.stream.dispose();
    this.ambient.dispose();
    this.objects?.dispose();
    this.renderer.dispose();
  }

  /** Ocean uniforms the journey layers share (same clock, waves, calm, path, point scale). */
  private shared() {
    const o = this.landing.ocean.uniforms;
    return {
      uTime: o.uTime,
      uLevel: o.uLevel,
      uWaveA: o.uWaveA,
      uWaveB: o.uWaveB,
      uWaveC: o.uWaveC,
      uCalm: o.uCalm,
      uPath: o.uPath,
      uCalmWave: o.uCalmWave,
      uPx: o.uPx,
      uFovScale: o.uFovScale,
    };
  }

  private readonly tick = (now: number): void => {
    const dt = this.lastNow === 0 ? 0 : Math.min((now - this.lastNow) / 1000, 0.1);
    this.lastNow = now;
    if (dt > 0) this.stats.fps = damp(this.stats.fps, 1 / dt, 2, dt);

    if (this.mode === 'landing') {
      this.landing.update(dt, this.camera);
    } else {
      const sdt = Math.min(dt, this.landingConfig.maxDelta);
      this.rig.update(dt);
      const z = this.camera.position.z;
      this.landing.journey(dt, this.camera, z);
      // The last stop's path converges toward the horizon glow.
      const converge = smoothstep(STOP_COUNT - 1, STOP_COUNT, this.rig.p);
      this.stream.update(sdt, z, this.rig.speed, 1, converge, this.landingConfig.glow.position.x);
      this.objects?.update(sdt, this.camera, this.rig.stop, this.rig.p, window.innerWidth, window.innerHeight);
      this.adaptQuality(dt);
    }
    this.emitFlash();

    this.renderer.render(this.scene, this.camera);
    for (const listener of this.frameListeners) listener();
  };

  /** End of the Enter glide (flash at its peak): the app moves to the first stop, then we cut there. */
  private readonly arrive = (): void => {
    this.options.onEntered?.();
    this.cutToJourney();
  };

  private cutToJourney(): void {
    this.journeyTime = 0;
    this.fpsTime = 0;
    this.fpsFrames = 0;
    this.setMode('journey');
    this.rig.jump();
  }

  private setMode(mode: EngineMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.applyMode();
    // The landing keeps its pixel ratio; the journey's depends on the quality level.
    this.resize();
  }

  /** One world: the journey continues on the landing's ocean, with the same camera settings. */
  private applyMode(): void {
    const journey = this.mode === 'journey';
    this.stream.points.visible = journey;
    this.ambient.points.visible = journey;
    if (this.objects) this.objects.points.visible = journey;
    this.renderer.setClearColor(this.landingConfig.background, 1);
    this.camera.fov = this.landingConfig.camera.fov;
    this.updateProjection();
  }

  private emitFlash(): void {
    const f = this.landing.flash;
    if (Math.abs(f - this.lastFlash) < 0.002 && (f > 0 || this.lastFlash === 0)) return;
    this.lastFlash = f;
    this.options.onFlash?.(f);
  }

  /** Steps one quality level down when the journey runs below `minFps` on average. */
  private adaptQuality(dt: number): void {
    const q = this.journeyConfig.quality;
    this.journeyTime += dt;
    if (this.journeyTime < q.warmup || dt <= 0) return;
    this.fpsTime += dt;
    this.fpsFrames++;
    if (this.fpsTime < q.window) return;
    const fps = this.fpsFrames / this.fpsTime;
    this.fpsTime = 0;
    this.fpsFrames = 0;
    const last = q.levels.length - 1;
    if (fps >= q.minFps || this.stats.quality >= last || this.journeyTime - this.lastQualityChange < q.cooldown) return;
    this.stats.quality++;
    this.lastQualityChange = this.journeyTime;
    this.applyQuality();
    this.resize();
  }

  /** Pushes the current quality level to every journey layer (pixel ratio: see resize). */
  private applyQuality(): void {
    const q = this.journeyConfig.quality;
    const level = q.levels[Math.min(this.stats.quality, q.levels.length - 1)];
    this.stream.setQuality(level.stream, level.streamTrail);
    this.ambient.setCount(level.ambient);
    this.objects?.setQuality(level.objects, level.objectTrail);
    this.landing.farOcean = level.farOcean;
  }

  private layoutObjects(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.objects?.layout(this.layout, w / h, Math.tan((this.camera.fov * Math.PI) / 360));
  }

  private readonly resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const q = this.journeyConfig.quality;
    const level = q.levels[Math.min(this.stats.quality, q.levels.length - 1)];
    const cap = this.mode === 'journey' ? Math.min(this.maxDpr, level.dpr) : this.maxDpr;
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.updateProjection();
    this.landing.setViewport(h * dpr);
    this.layout = layoutFor(w, h);
    this.layoutObjects();
  };

  private updateProjection(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  private readonly onVisibility = (): void => {
    if (this.contextLost) return;
    if (document.hidden) {
      this.renderer.setAnimationLoop(null);
    } else {
      this.lastNow = 0;
      this.renderer.setAnimationLoop(this.tick);
    }
  };

  // three.js calls preventDefault on loss (so the browser may restore the context) and, on restore,
  // re-uploads every geometry and recompiles every shader by itself; we only pause and resume.
  private readonly onContextLost = (): void => {
    this.contextLost = true;
    this.renderer.setAnimationLoop(null);
    clearTimeout(this.restoreTimer);
    this.restoreTimer = setTimeout(() => this.options.onContextFailed?.(), CONTEXT_RESTORE_TIMEOUT);
  };

  private readonly onContextRestored = (): void => {
    this.contextLost = false;
    clearTimeout(this.restoreTimer);
    this.resize();
    this.lastNow = 0;
    if (!document.hidden) this.renderer.setAnimationLoop(this.tick);
  };
}
