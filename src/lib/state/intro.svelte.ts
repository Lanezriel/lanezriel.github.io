import type { RevealStage } from '../../engine/landing/Landing';

export type IntroPhase = 'landing' | 'entering' | 'journey';

/** Landing state: shown until Enter (glide + flash) or a stop is picked from the nav. */
class Intro {
  phase = $state<IntroPhase>('landing');
  /** "Skip intro" revealed the stop navigation on the landing. */
  navOpen = $state(false);
  /** Driven by the engine; the hero waits for it (set to `ready` when there is no 3D scene). */
  reveal = $state<RevealStage>('forming');
}

export const intro = new Intro();
