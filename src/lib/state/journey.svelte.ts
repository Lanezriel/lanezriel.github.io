import { autoOpenOf, isGroup } from '../../content/structure';
import type { StopId } from '../stops';

class Journey {
  activeStop = $state<StopId>('home');
  /** Object whose card is open (one at a time), or null. */
  open = $state<string | null>(null);
  /** Opened group at the active stop (its kids are shown), or null. */
  group = $state<string | null>(null);
  /** The "go back" hint was shown (once per visit). */
  hintSeen = $state(false);
  /** Feedback of the last copy (cleared after a moment), or null. */
  copied = $state<{ id: string; ok: boolean } | null>(null);

  /** Click / Enter on an object or its card: a group opens, an item's card toggles. */
  activate(id: string): void {
    if (isGroup(id)) {
      this.open = null;
      this.group = id;
    } else {
      this.open = this.open === id ? null : id;
    }
  }

  /** Back from an opened group to the stop's top-level objects. */
  back(): void {
    this.open = null;
    this.group = null;
  }

  /** Back to the stop's top-level objects, all cards closed but an `autoOpen` one. */
  reset(): void {
    this.open = this.activeStop === 'home' ? null : autoOpenOf(this.activeStop);
    this.group = null;
    this.copied = null;
  }
}

export const journey = new Journey();
