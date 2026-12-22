import type { Engine } from '../../engine/Engine';

/** The running 3D engine, once loaded (null before, or if WebGL is unavailable). */
export const scene = $state<{ engine: Engine | null }>({ engine: null });
