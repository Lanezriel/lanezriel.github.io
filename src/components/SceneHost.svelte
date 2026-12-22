<script lang="ts">
  import { onMount } from 'svelte';
  import { objectDefs } from '../content/visuals';
  import type { Engine } from '../engine/Engine';
  import { detectTier, prefersReducedMotion } from '../lib/capabilities';
  import { arrive, showLanding } from '../lib/navigation';
  import { intro } from '../lib/state/intro.svelte';

  let { onReady, onFail }: { onReady: (engine: Engine) => void; onFail: (error: unknown) => void } = $props();

  let canvas: HTMLCanvasElement;

  onMount(() => {
    let engine: Engine | null = null;
    let disposed = false;
    let disposeDebug: (() => void) | undefined;

    const root = document.documentElement.style;
    const onPointerMove = (e: PointerEvent) => {
      // Any pointer ripples the landing sea; on stops touch/pen moves are swipes, so only a mouse sways the camera and hovers objects.
      engine?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1, e.pointerType === 'mouse');
    };
    const applyLandingStyles = (e: Engine) => {
      root.setProperty('--flash-color', e.landingConfig.enter.flashColor);
      root.setProperty('--hero-fade', `${e.landingConfig.enter.heroFade}s`);
      root.setProperty('--hero-in', `${e.landingConfig.reveal.heroIn}s`);
    };
    const onPointerLeave = () => engine?.clearPointer();

    // Three.js is loaded lazily so the HTML overlay paints first.
    import('../engine/Engine')
      .then(({ Engine }) => {
        if (disposed) return;
        const e = new Engine(canvas, {
          tier: detectTier(),
          reducedMotion: prefersReducedMotion(),
          onFlash: (v) => root.setProperty('--flash', v.toFixed(3)),
          onEntered: arrive,
          onReveal: (stage) => (intro.reveal = stage),
          onContextFailed: () => onFail(new Error('WebGL context lost and not restored')),
        });
        engine = e;
        applyLandingStyles(e);
        e.setObjects(objectDefs()).catch(console.error);
        window.addEventListener('pointermove', onPointerMove, { passive: true });
        window.addEventListener('pointerdown', onPointerMove, { passive: true });
        document.documentElement.addEventListener('pointerleave', onPointerLeave);
        onReady(e);

        if (import.meta.env.DEV) {
          import('../engine/debug')
            .then(({ mountDebugPanel }) =>
              mountDebugPanel(e, {
                replayLanding: () => void showLanding(false, true),
                onLandingChange: () => applyLandingStyles(e),
              }),
            )
            .then((dispose) => (disposed ? dispose() : (disposeDebug = dispose)));
        }
      })
      .catch(onFail);

    return () => {
      disposed = true;
      disposeDebug?.();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      engine?.dispose();
    };
  });
</script>

<canvas bind:this={canvas} class="scene" aria-hidden="true"></canvas>

<style>
  .scene {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100lvh;
    display: block;
    z-index: 0;
  }
</style>
