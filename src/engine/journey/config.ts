import { Color } from 'three';

/**
 * Every tunable of the journey (validated "journey-prototype.html"), in one place and exposed in
 * the debug panel. Rates are per second; distances in world units.
 */
export const JOURNEY_CONFIG = {
  /** Path centerline: x = amp * sin(z * freq). */
  path: { amp: 4, freq: 0.09 },

  stops: {
    /** z of the first road stop (camera position). */
    firstZ: -62,
    /** Distance between stops. */
    spacing: 22,
    /** Camera approach rate toward the target stop (exp. ease, ≈ 2 s travel). */
    travelRate: 1.5,
    /** Minimum delay between two wheel / key / swipe steps (ms). */
    lockMs: 1800,
    /** Wheel delta below which a wheel event is ignored. */
    wheelThreshold: 10,
    /** Vertical swipe distance (px) that counts as a step. */
    swipeThreshold: 40,
  },

  camera: {
    height: 1.8,
    lookAhead: 28,
    lookY: -0.3,
    parallaxX: 2,
    parallaxY: 0.8,
    /** Pointer smoothing rate (1/s), ≈ the prototype's 0.05 per frame. */
    pointerEase: 3.08,
  },

  /** Ocean after the landing. `calm` eases 0 -> 1 after Enter. */
  calm: {
    rate: 0.9,
    /** Share of the wave amplitude removed at full calm (0.7 = 30% left). */
    waveCut: 0.7,
    /** Extra flattening of the waves under the path. */
    pathFlatten: 0.75,
    /** Distance from the path center where flattening starts / ends fading out. */
    flatFrom: 1.5,
    flatTo: 6,
    /** Ripple reduction under the path (the ripple is off anyway at full calm). */
    rippleFlatten: 0.6,
    /** Dimming of the ocean at full calm, and under the path. */
    dim: 0.25,
    pathDim: 0.45,
    tint: new Color().setRGB(0.12, 0.4, 0.8),
    tintAmount: 0.25,
  },

  /** Extra ocean chunk beyond the landing grid, shown only during the journey. 340 x 150 = 51k. */
  farOcean: {
    columns: 340,
    rows: 150,
    width: 150,
    near: -130,
    depth: 100,
    jitterX: 0.5,
    jitterZ: 0.7,
  },

  glow: {
    intensity: 0.45,
    /** Kept this far ahead of the camera. */
    distance: 70,
    /** Scale relative to the landing glow. */
    scale: (70 / 142) * 0.7,
  },

  /** Flat ribbon of light riding the waves. */
  stream: {
    count: 12000,
    trail: 6,
    /** Length of the wrapped window of particles. */
    window: 54,
    /** The window starts this far behind the camera. */
    behind: 6,
    /** Reveal front distance ahead of the camera. */
    reveal: 30,
    /** Lateral spread: (sum of 3 randoms - 1.5) x width, bell-shaped, ≈ ±3.3 with the sway. */
    width: 2.4,
    sway: 0.15,
    lift: 0.3,
    thickness: 0.25,
    /** Not yet revealed particles: lateral spread multiplier and lift. */
    disperse: 1.6,
    disperseLift: 3,
    size: 0.07,
    sizeRandom: 0.08,
    maxPx: 12,
    alpha: 0.75,
    headBoost: 1.5,
    color: new Color().setRGB(0.25, 0.75, 1),
    accent: new Color().setRGB(1, 0.9, 0.6),
    /** Flow at rest, and extra per unit of normalized camera speed (window fraction / s). */
    flow: 0.012,
    flowSpeed: 0.06,
    /** Trail length at rest, and extra per unit of normalized camera speed (window fraction). */
    trailRest: 0.004,
    trailSpeed: 0.025,
    /** Normalized camera speed = min(speedMax, stops/s x speedGain), smoothed at speedRate. */
    speedGain: 0.8,
    speedMax: 1.5,
    speedRate: 4,
    /** Fade-in rate after Enter. */
    onRate: 0.9,
    /**
     * Last stop: the ribbon narrows and bends toward the horizon glow. Starts at `from` of the
     * window ahead; `tighten` = share of the width removed at the far end.
     */
    converge: { from: 0.2, tighten: 0.94 },
  },

  /** Particle objects beside the path (one per item / group), assembling from the stream. */
  objects: {
    particles: 500,
    trail: 4,
    /** Shapes are normalized to this radius (world units) before the layout scale. */
    radius: 1.4,
    colors: {
      cool: new Color().setRGB(0.3, 0.8, 1),
      warm: new Color().setRGB(1, 0.75, 0.4),
      pale: new Color().setRGB(1, 0.92, 0.75),
    },
    /** Objects of a stop assemble once the camera is this close to it (stops). */
    arriveWithin: 0.4,
    assembleRate: 1.6,
    /** Smoothing of the assembly velocity (drives the trails). */
    velocityRate: 6,
    /** Trail points lag behind by velocity x trailLag (assembly progress). */
    trailLag: 0.18,
    trailGain: 2.5,
    /** Detached particles start around the path at the object's depth: lateral / along / lift. */
    startSpread: 3,
    startAlong: 6,
    startLift: 0.4,
    /** Curl amplitude while assembling. */
    swirl: 1.6,
    spin: 0.2,
    size: 0.09,
    sizeRandom: 0.07,
    maxPx: 18,
    alpha: 1.4,
    onRate: 0.9,
    hover: { rate: 8, scale: 0.18, size: 0.6, bright: 0.9, alpha: 0.5, hit: 1.15 },
    /** Extra hover burst (e.g. after a copy), in seconds and hover units. */
    pulse: { duration: 0.6, amount: 1 },
    /**
     * Opened group shrunk into a token anchored to the breadcrumb's back button (`anchorPx` from its
     * left edge, vertically centered), `distance` in front of the camera.
     */
    token: { rate: 3, scale: 0.15, size: 0.6, share: 0.45, alpha: 0.55, distance: 6, anchorPx: 34 },
    /**
     * A group without a shape: mini versions of its kids' shapes (`scale` x their size), centered on a
     * circle of `spread` x radius. Its kids assemble out of their mini shape when it opens. Read at build.
     */
    cluster: { spread: 0.55, scale: 0.48 },
    /** Card: below the object by `gap` x its screen radius plus `px`; fades in from `showFrom` assembly. */
    card: { gap: 1, px: 6, showFrom: 0.3, activeFrom: 0.6 },
  },

  /**
   * Object placement, defined on screen so objects stay readable whatever the aspect: rows of two
   * (left / right), nearest row first. x / y in NDC (-1..1); r / rx = max object radius as a share
   * of the half height / half width; `aloneX` = x of a row's last object when it has no pair,
   * `single` = the slot when a view has one object. With `avoidRoad`, objects (and the space under
   * them for their card) are then pushed sideways off the road as it appears on screen.
   */
  layout: {
    depth: 9,
    depthStep: 4.5,
    /** Objects keep this NDC margin from the screen edges. */
    edge: 0.94,
    /** Road half width kept clear (world units), and room kept under objects for their card (NDC). */
    roadHalfWidth: 3.3,
    cardSpace: 0.14,
    /** Objects squeezed between the road and the screen edge shrink down to this scale. */
    minScale: 0.6,
    wide: {
      /** Push objects (and their cards) sideways off the road. */
      avoidRoad: true,
      rows: [
        { x: 0.52, y: 0.06, aloneX: 0.52, r: 0.3, rx: 0.24 },
        { x: 0.2, y: 0.56, aloneX: 0, r: 0.2, rx: 0.13 },
      ],
      single: { x: 0.52, y: 0.06, aloneX: 0.52, r: 0.32, rx: 0.26 },
    },
    /** Tall screens: objects float in the sky above the horizon, the road stays below. */
    tall: {
      avoidRoad: false,
      rows: [
        { x: 0.5, y: 0.17, aloneX: 0, r: 0.16, rx: 0.42 },
        { x: 0.5, y: 0.7, aloneX: 0, r: 0.12, rx: 0.3 },
      ],
      single: { x: 0, y: 0.36, aloneX: 0, r: 0.22, rx: 0.6 },
    },
  },

  /**
   * Adaptive quality (journey only; the landing keeps its look). Starts at `start[tier]`; while
   * travelling or resting, an average below `minFps` over `window` s steps one level down (never up),
   * then waits `cooldown` s. `levels[0]` = full prototype values.
   */
  quality: {
    start: { high: 0, low: 1 },
    minFps: 45,
    window: 3,
    cooldown: 4,
    /** Ignore the first seconds after the cut (shader compilation, image loads). */
    warmup: 2,
    levels: [
      { dpr: 1.5, stream: 12000, streamTrail: 6, objects: 500, objectTrail: 4, ambient: 9000, farOcean: true },
      { dpr: 1.25, stream: 8000, streamTrail: 4, objects: 400, objectTrail: 3, ambient: 6000, farOcean: true },
      { dpr: 1, stream: 5000, streamTrail: 3, objects: 300, objectTrail: 2, ambient: 3500, farOcean: false },
    ],
  },

  /** Faint dust motes near the path and a few distant stars above the horizon (1 in 4). */
  ambient: {
    count: 9000,
    alpha: 0.35,
    size: 0.05,
    sizeRandom: 0.07,
    maxPx: 6,
    color: new Color().setRGB(0.45, 0.8, 1),
    /** ~20% of the motes are warm. */
    warm: new Color().setRGB(1, 0.9, 0.7),
  },
};

export type JourneyConfig = typeof JOURNEY_CONFIG;

/** Path centerline x at depth z (mirrors pathX() in the shaders). */
export function pathX(z: number, c: JourneyConfig = JOURNEY_CONFIG): number {
  return c.path.amp * Math.sin(z * c.path.freq);
}

/** Camera z at a continuous stop progress (1 = first road stop). */
export function stopZ(progress: number, c: JourneyConfig = JOURNEY_CONFIG): number {
  return c.stops.firstZ - c.stops.spacing * (progress - 1);
}
