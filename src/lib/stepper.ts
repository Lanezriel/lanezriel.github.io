export interface StepSettings {
  /** Minimum delay between two steps (ms). */
  lockMs: number;
  wheelThreshold: number;
  swipeThreshold: number;
}

/** Elements that take arrow keys / Space themselves. */
const TEXT_INPUT = 'input, textarea, select, [contenteditable]';
const ACTIVATABLE = 'button, a, summary, [role="button"], [role="radio"], [role="tab"]';

/** True if the event target sits in an element that can still scroll that way (let it scroll). */
function inScrollable(target: EventTarget | null, deltaY: number): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== document.body; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      if (deltaY === 0) return true;
      if (deltaY > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
  }
  return false;
}

/**
 * One stop per gesture: wheel, keys (arrows, Page Up/Down, Space) and vertical swipes call
 * `step(±1)`, at most once per `lockMs`. Inactive while `settings()` returns null.
 */
export function attachStepper(settings: () => StepSettings | null, step: (delta: number) => void) {
  let lockedUntil = 0;
  let touch: { x: number; y: number; target: EventTarget | null } | null = null;

  const lock = () => {
    const s = settings();
    if (s) lockedUntil = performance.now() + s.lockMs;
  };

  const tryStep = (delta: number) => {
    if (performance.now() < lockedUntil) return;
    lock();
    step(delta);
  };

  const onWheel = (e: WheelEvent) => {
    const s = settings();
    if (!s || e.ctrlKey || inScrollable(e.target, e.deltaY)) return;
    e.preventDefault();
    if (Math.abs(e.deltaY) > s.wheelThreshold) tryStep(e.deltaY > 0 ? 1 : -1);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !settings()) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(TEXT_INPUT)) return;
    let delta = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') delta = 1;
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') delta = -1;
    else if (e.key === ' ' && !target?.closest(ACTIVATABLE)) delta = e.shiftKey ? -1 : 1;
    if (!delta) return;
    e.preventDefault();
    tryStep(delta);
  };

  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    touch = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, target: e.target } : null;
  };

  const onTouchEnd = (e: TouchEvent) => {
    const s = settings();
    const t = e.changedTouches[0];
    const start = touch;
    touch = null;
    if (!s || !start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dy) > s.swipeThreshold && Math.abs(dy) > Math.abs(dx) && !inScrollable(start.target, -dy)) {
      tryStep(dy < 0 ? 1 : -1);
    }
  };

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchend', onTouchEnd, { passive: true });

  return {
    /** Starts the lock (e.g. after a direct jump from the nav). */
    lock,
    dispose(): void {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    },
  };
}
