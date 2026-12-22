import type { SkillLevel } from './structure';
import type { StopId } from '../lib/stops';

export interface StopCopy {
  /** Nav label and breadcrumb. */
  label: string;
  /** Short intro, read by screen readers (and shown without WebGL). */
  lead?: string;
  /** Accessible name for the stop's list of objects. */
  listLabel?: string;
  /** A group's kid count, appended to its subtitle: "{count} projects". Defaults to `ui.groupCount`. */
  kidCount?: string;
}

/** Text of one journey object (see journey.json), keyed by its id. */
export interface ItemCopy {
  /** Shown on the object's card. */
  title: string;
  /** Shown on the card under the title before any click (e.g. dates). A group's kid count is appended. */
  subtitle?: string;
  /** First line of the details; on link / download cards, a short line under the title. */
  meta?: string;
  detail?: string;
  tags?: string[];
  /** Label of the link at the end of the details (a `detail` item with an `href`); defaults to `ui.visit`. */
  linkLabel?: string;
}

export interface Content {
  meta: { title: string; description: string };
  /** `nameReading`: how to read the name in the locale's script (e.g. katakana), shown small under it on the landing. */
  person: { name: string; nameReading?: string; role: string };
  ui: {
    skipToContent: string;
    enter: string;
    skipIntro: string;
    navLabel: string;
    /** Accessible count of a group's objects: "{count} items". */
    groupCount: string;
    /** Breadcrumb back button's accessible name: "Back to {stop}". */
    backTo: string;
    /** Shown once, the first time a group opens (pointer / touch wording). */
    backHint: string;
    backHintTouch: string;
    /** Screen-reader suffixes stating what a card does. */
    opensNewTab: string;
    copyAction: string;
    downloadAction: string;
    /** Copy feedback (announced politely). */
    copied: string;
    copyFailed: string;
    /** A download whose file isn't available yet. */
    comingSoon: string;
    /** Default label of the link at the end of a `detail` card with an `href`. */
    visit: string;
    /** Accessible name of the language switcher. */
    language: string;
  };
  stops: Record<StopId, StopCopy>;
  /** Skill level labels (journey.json `level`), shown on the card under the title. */
  levels: Record<SkillLevel, string>;
  items: Record<string, ItemCopy>;
}
