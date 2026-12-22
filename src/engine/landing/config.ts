import { Color, Vector2, Vector3 } from 'three';

/**
 * Every tunable of the landing ("B · Ocean" prototype), in one place and exposed in the debug
 * panel. Defaults reproduce the validated prototype exactly; colors are the raw floats of its shaders.
 */
export const LANDING_CONFIG = {
  /** Renderer clear color (the prototype's three.js default, black). */
  background: new Color(0x000000),
  /** Reduced motion slows time instead of freezing the sea. */
  reducedMotionTimeScale: 0.3,
  /** Clamp on frame delta (s). */
  maxDelta: 0.05,

  /** Point grid; changing it rebuilds the geometry. 520 x 300 = 156k points. */
  grid: {
    columns: 520,
    rows: 300,
    width: 150,
    /** z of the nearest row; rows recede toward -z over `depth`. */
    near: 8,
    depth: 138,
    jitterX: 0.3,
    jitterZ: 0.5,
  },

  waves: {
    level: -1.5,
    /** sin(x * freq + t * speed) * amp */
    a: { freq: 0.18, speed: 0.5, amp: 0.9 },
    /** sin(z * freq + t * speed + x * cross) * amp */
    b: { freq: 0.12, speed: -0.4, cross: 0.07, amp: 1.1 },
    /** sin((x + z) * freq + t * speed) * amp */
    c: { freq: 0.31, speed: 0.9, amp: 0.35 },
  },

  /** Rings spreading from the pointer's spot on the sea. */
  ripple: {
    freq: 1.3,
    speed: 3,
    decay: 0.16,
    amp: 1.3,
    /** Ripple center (sea xz) before the first pointer event; afterwards it sits under the pointer. */
    restX: 0,
    restZ: -20,
  },

  points: {
    /** Random value above which a point is a large, faint sparkle. */
    sparkleThreshold: 0.985,
    sparkleSize: 0.9,
    sparkleMaxPx: 40,
    sparkleAlpha: 0.16,
    size: 0.09,
    sizeRandom: 0.12,
    minPx: 1.2,
    maxPx: 14,
    alpha: 0.55,
    /** Extra alpha toward the camera (x (1 - depth)). */
    nearBoost: 0.8,
    rippleBoost: 0.8,
    /** Size-to-pixels divisor (≈ 2·tan(fov/2) at the prototype's fov). */
    fovScale: 1.04,
  },

  colors: {
    near: new Color().setRGB(0.12, 0.36, 0.78),
    mid: new Color().setRGB(0.3, 0.8, 1),
    horizon: new Color().setRGB(1, 0.82, 0.5),
    crest: new Color().setRGB(0.15, 0.25, 0.3),
    /** Distance over which colors go near -> horizon. */
    depth: 130,
    /** 0..1 depth where `mid` is reached. */
    midAt: 0.55,
    /** Wave height range over which crests brighten. */
    crestFrom: 0,
    crestTo: 1.4,
  },

  glow: {
    position: new Vector3(0, -1.5, -130),
    scale: new Vector2(320, 110),
    falloff: 5,
    edge: new Color().setRGB(1, 0.78, 0.4),
    core: new Color().setRGB(1, 1, 1),
  },

  camera: {
    fov: 55,
    position: new Vector3(0, 9, 12),
    look: new Vector3(0, 3, -90),
    /** Offset added to the position over the Enter glide. */
    travel: new Vector3(0, -5, -70),
    parallaxX: 3,
    parallaxY: 1.5,
    /** Pointer smoothing rate (1/s); 3.08 ≈ the prototype's 0.05 per frame at 60 fps. */
    pointerEase: 3.08,
  },

  /**
   * Intro reveal: the sea's points start scattered in a cloud filling the view and converge onto
   * the grid, sweeping from the horizon toward the viewer; then the hero text and the buttons fade in.
   */
  reveal: {
    /** Convergence duration (s), first load. */
    duration: 3.5,
    /** Share of `duration` over which arrivals are spread (each point flies for the rest). */
    stagger: 0.55,
    /** Arrival order: 0 = random, 1 = strict horizon-first sweep. */
    order: 0.7,
    /** Per-point ease-in-out power (1 = linear, 3 = cubic). */
    ease: 3,
    /** Scatter cloud: distance range from the camera, in world units. */
    nearDist: 10,
    farDist: 150,
    /** Scatter cloud: half-extent in screen space (1 = the view's edges). */
    spread: 1.15,
    /** Scatter cloud: power on the random distance (< 1 favors far points). */
    depthBias: 0.7,
    /** Spiral around the view center over the flight (rad). */
    swirl: 0.9,
    /** Floating amplitude of scattered points (world units). */
    drift: 0.6,
    /** Warm tint (toward the horizon color) of points in flight, 0..1. */
    flightTint: 0.5,
    /** Overall progress at which the horizon glow starts rising (full at the end). */
    glowFrom: 0.3,
    /** Reduced motion and returning via Home: plain fade-in instead (s). */
    fadeDuration: 0.8,
    /** Delay after the sea has formed before the hero text fades in (s). */
    textDelay: 0.2,
    /** Delay after the text before the buttons fade in and the landing reacts to the pointer (s). */
    buttonsDelay: 0.6,
    /** Hero text / buttons fade-in duration (s), passed to CSS as --hero-in. */
    heroIn: 1,
  },

  enter: {
    /** Glide duration (s). */
    duration: 3,
    /** Glide progress at which the flash starts rising (it peaks at the end). */
    flashFrom: 0.72,
    /** Flash decay per second after the cut to the first stop. */
    flashFade: 0.8,
    /** Flash peak when jumping straight to a stop from the landing nav. */
    skipFlash: 0.6,
    /** CSS color of the full-screen flash overlay. */
    flashColor: '#fff3d6',
    /** Title / button fade-out on Enter (s). */
    heroFade: 0.8,
  },
};

export type LandingConfig = typeof LANDING_CONFIG;
