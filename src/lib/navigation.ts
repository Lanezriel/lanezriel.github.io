import { tick } from 'svelte';
import { pushHashStop, readHashStop } from './router/hash';
import { intro } from './state/intro.svelte';
import { journey } from './state/journey.svelte';
import { scene } from './state/scene.svelte';
import { STOP_IDS, type StopId } from './stops';

/** First stop revealed after the landing. */
export const FIRST_STOP: StopId = STOP_IDS[1];

/** Enter: the camera glides toward the horizon light; `arrive` runs at the flash peak. */
export function enter(): void {
  const engine = scene.engine;
  if (!engine) {
    pushHashStop(FIRST_STOP);
    void goTo(FIRST_STOP);
    return;
  }
  intro.phase = 'entering';
  engine.enter();
}

/** Engine callback at the end of the Enter glide, right before it cuts to the first stop. */
export function arrive(): void {
  pushHashStop(FIRST_STOP);
  journey.activeStop = FIRST_STOP;
  intro.phase = 'journey';
  scene.engine?.setProgress(STOP_IDS.indexOf(FIRST_STOP));
  void tick().then(() => document.getElementById('main')?.focus({ preventScroll: true }));
}

export async function skipIntro(): Promise<void> {
  intro.navOpen = true;
  await tick();
  document.querySelector<HTMLAnchorElement>('.site-header nav li a')?.focus();
}

/** Back to the landing's initial view (short fade-in; the full intro reveal if `fullReveal`). */
export async function showLanding(keepNav = intro.navOpen, fullReveal = false): Promise<void> {
  intro.phase = 'landing';
  intro.navOpen = keepNav;
  journey.activeStop = 'home';
  scene.engine?.showLanding(fullReveal);
  await tick();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

/**
 * Jumps to a stop: from the landing it cuts straight there (short flash), during the journey the
 * camera travels there, and Home returns to the landing; all add a history entry. Returns false
 * when the regular in-page anchor (which adds its own entry) should handle it (no 3D scene).
 */
export function navigate(id: StopId): boolean {
  if (id === 'home') {
    pushHashStop('home');
    void showLanding(true);
    return true;
  }
  if (intro.phase === 'journey') {
    if (!scene.engine) return false;
    pushHashStop(id);
    journey.activeStop = id;
    // Like an in-page anchor: reading and Tab continue from the stop (its cards follow its label).
    void tick().then(() => document.getElementById(`${id}-title`)?.focus({ preventScroll: true }));
    return true;
  }
  pushHashStop(id);
  void goTo(id);
  return true;
}

/** Back/Forward: replays the URL's stop (landing for a clean URL) without adding history. */
export function followHistory(): void {
  const id = readHashStop(location.hash) ?? 'home';
  if (id === 'home') {
    if (intro.phase !== 'landing') void showLanding();
  } else if (intro.phase !== 'journey') {
    void goTo(id);
  } else if (scene.engine) {
    journey.activeStop = id;
  } else {
    // Follows CSS scroll-behavior (smooth, or instant with reduced motion).
    document.getElementById(id)?.scrollIntoView();
  }
}

async function goTo(id: StopId): Promise<void> {
  journey.activeStop = id;
  intro.phase = 'journey';
  const engine = scene.engine;
  engine?.setProgress(STOP_IDS.indexOf(id));
  engine?.leaveLanding();
  await tick();
  document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
  document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
}
