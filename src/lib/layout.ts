/**
 * Viewports wider than this (width / height) use the "wide" layout: objects beside the road.
 * Narrower ones are "tall": objects float above the horizon. Shared by the engine and the UI.
 */
export const WIDE_ASPECT = 1.1;

export type Layout = 'wide' | 'tall';

export function layoutFor(width: number, height: number): Layout {
  return width / height > WIDE_ASPECT ? 'wide' : 'tall';
}
