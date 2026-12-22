/** Locale-independent content structure. Text for every id lives in content.<locale>.json. */

import { STOP_IDS, type StopId } from '../lib/stops';
import tree from './journey.json';

export type ObjectColor = 'cool' | 'warm' | 'pale';

/**
 * What clicking an object (or its card) does: `detail` toggles its details, `link` opens `href` in a
 * new tab, `copy` copies `value`, `download` downloads `href` (an empty `href` = not available yet).
 */
export type ItemKind = 'detail' | 'link' | 'copy' | 'download';

/** How well a skill is mastered, strongest first. Its label is `levels.<level>` in content.<locale>.json. */
export const SKILL_LEVELS = ['daily', 'experienced', 'familiar'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];

/**
 * One object of the journey (journey.json): a particle shape with a card. Groups have `kids`,
 * shown in place of the stop's objects when the group is opened.
 */
export interface JourneyNode {
  id: string;
  /**
   * A shape of engine/particles/shapes/registry.ts. Optional on a group: without it, the group is
   * drawn as a cluster of mini versions of its kids' shapes.
   */
  shape?: string;
  /**
   * A logo in src/assets/logos/<logo>.svg (single color on a transparent background). Replaces
   * `shape` once the file exists; until then `shape` is shown.
   */
  logo?: string;
  params?: Record<string, number>;
  /** Kids default to their group's color. */
  color?: ObjectColor;
  /** Preferred side of the path: -1 left, 1 right. Defaults to alternating. */
  side?: -1 | 1;
  /** Particle count override (e.g. a detailed drawing). */
  particles?: number;
  /** Spin speed multiplier (0 = faces the camera). */
  spin?: number;
  /** Sways by this many radians around facing the camera instead of spinning (flat, icon-like shapes). */
  sway?: number;
  /** Defaults to `detail`. */
  kind?: ItemKind;
  /** link / download target; on a `detail` item, a link at the end of its details (e.g. a live project). */
  href?: string;
  /** download: saved file name. */
  filename?: string;
  /** copy: the text in parts, joined at runtime (so an email address never appears whole in the build). */
  value?: string[];
  /** detail: its card opens when arriving at the stop. */
  autoOpen?: boolean;
  /** A skill's level: shown on its card (label + meter) and as the object's particle density. */
  level?: SkillLevel;
  /** Drawn as a ghost (blurred, wispy, dim, sparse): something that doesn't exist yet. */
  ghost?: boolean;
  /** A group's 2 to 4 objects, shown in place of the stop's objects when it opens. */
  kids?: JourneyNode[];
}

/** Stops on the path (the landing has no objects). */
export type RoadStopId = Exclude<StopId, 'home'>;
export const ROAD_STOPS = STOP_IDS.filter((id): id is RoadStopId => id !== 'home');

export const JOURNEY = tree as Record<RoadStopId, JourneyNode[]>;

/** A level's meter: filled dots out of SKILL_LEVELS.length (daily = all). */
export function levelDots(level: SkillLevel): number {
  return SKILL_LEVELS.length - SKILL_LEVELS.indexOf(level);
}

/** Top-level objects per view, and kids per group. */
export const MAX_VIEW_OBJECTS = 4;
export const MIN_KIDS = 2;

if (import.meta.env.DEV) {
  for (const stop of ROAD_STOPS) {
    const nodes = JOURNEY[stop];
    if (nodes.length > MAX_VIEW_OBJECTS) console.warn(`journey.json: "${stop}" has ${nodes.length} objects (max ${MAX_VIEW_OBJECTS}).`);
    for (const n of nodes) {
      const kids = n.kids?.length;
      if (kids !== undefined && (kids < MIN_KIDS || kids > MAX_VIEW_OBJECTS)) {
        console.warn(`journey.json: group "${n.id}" has ${kids} kids (${MIN_KIDS} to ${MAX_VIEW_OBJECTS}; a single item is a simple object).`);
      }
      for (const k of [n, ...(n.kids ?? [])]) {
        if (!k.shape && !k.kids?.length) console.warn(`journey.json: "${k.id}" has no shape.`);
        if (k.level && !SKILL_LEVELS.includes(k.level)) console.warn(`journey.json: "${k.id}" has an unknown level "${k.level}".`);
      }
    }
  }
}

/** Every node of a stop, groups before their kids. */
export function nodesOf(stop: RoadStopId): JourneyNode[] {
  return JOURNEY[stop].flatMap((n) => [n, ...(n.kids ?? [])]);
}

const NODES = new Map(ROAD_STOPS.flatMap((stop) => nodesOf(stop).map((n) => [n.id, n] as const)));

export function nodeById(id: string): JourneyNode | undefined {
  return NODES.get(id);
}

export function isGroup(id: string): boolean {
  return !!NODES.get(id)?.kids?.length;
}

export function kindOf(node: JourneyNode): ItemKind {
  return node.kind ?? 'detail';
}

/** A `copy` item's text. */
export function copyValue(node: JourneyNode): string {
  return node.value?.join('') ?? '';
}

/** The stop's top-level item whose card opens on arrival, if any. */
export function autoOpenOf(stop: RoadStopId): string | null {
  return JOURNEY[stop].find((n) => n.autoOpen && kindOf(n) === 'detail')?.id ?? null;
}
