import type { ObjectDef } from '../engine/journey/Objects';
import type { ShapeId, ShapeSpec } from '../engine/particles/shapes/registry';
import { STOP_IDS } from '../lib/stops';
import { JOURNEY, ROAD_STOPS, type JourneyNode, type SkillLevel } from './structure';

/** A skill's particle count by level: the better known, the denser (and brighter) its shape. */
const LEVEL_PARTICLES: Record<SkillLevel, number> = { daily: 1600, experienced: 1150, familiar: 800 };
/** A ghost is sparse. */
const GHOST_PARTICLES = 900;

/** Company logos (journey.json `logo`), by file name without extension. */
const LOGOS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/logos/*.svg', { query: '?url', import: 'default', eager: true })).map(
    ([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), url],
  ),
);

/** The node's logo, if its file exists. */
function logoOf(node: JourneyNode): ShapeSpec | null {
  const logo = node.logo ? LOGOS[node.logo] : undefined;
  return logo ? { shape: 'image', src: logo, params: { size: 5.6, relief: 0, turn: 0 }, ghost: ghostOf(node) } : null;
}

/** The node's shape (logo aside), or null for a group drawn as a cluster of its kids' shapes. */
function specOf(node: JourneyNode): ShapeSpec | null {
  if (!node.shape) return node.kids?.length ? null : { shape: 'sphere' };
  return { shape: node.shape as ShapeId, params: node.params, ghost: ghostOf(node) };
}

function ghostOf(node: JourneyNode): number | undefined {
  return node.ghost ? 1 : undefined;
}

/** Engine-side description of every journey object (groups before their kids). A group without a shape is a cluster of its kids' shapes. */
export function objectDefs(): ObjectDef[] {
  return ROAD_STOPS.flatMap((stop) =>
    JOURNEY[stop].flatMap((group) => {
      const def = (n: JourneyNode, parent: string | null): ObjectDef => ({
        id: n.id,
        stop: STOP_IDS.indexOf(stop),
        parent,
        spec: logoOf(n) ?? specOf(n),
        fallback: specOf(n),
        color: n.color ?? group.color ?? 'cool',
        side: n.side,
        particles: n.particles ?? (n.level ? LEVEL_PARTICLES[n.level] : n.ghost ? GHOST_PARTICLES : undefined),
        spin: n.sway !== undefined ? -n.sway : n.spin,
      });
      return [def(group, null), ...(group.kids ?? []).map((k) => def(k, group.id))];
    }),
  );
}
