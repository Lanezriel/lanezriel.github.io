import { isStopId, type StopId } from '../stops';

export function readHashStop(hash: string): StopId | null {
  const id = hash.replace(/^#/, '');
  return isStopId(id) ? id : null;
}

/** The landing keeps a clean URL; other stops are addressable as #id. */
function urlFor(id: StopId): string | null {
  const clean = id === 'home';
  if (clean ? location.hash === '' : location.hash === `#${id}`) return null;
  return clean ? location.pathname + location.search : `#${id}`;
}

/** Updates the URL in place (scroll-driven stop changes). */
export function writeHashStop(id: StopId): void {
  const next = urlFor(id);
  if (next !== null) history.replaceState(history.state, '', next);
}

/** Adds a history entry (explicit navigation), so Back/Forward can return to it. */
export function pushHashStop(id: StopId): void {
  const next = urlFor(id);
  if (next !== null) history.pushState(null, '', next);
}
