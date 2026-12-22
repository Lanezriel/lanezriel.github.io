<script lang="ts">
  import { onMount, tick } from 'svelte';
  import SceneHost from './components/SceneHost.svelte';
  import SiteHeader from './components/SiteHeader.svelte';
  import Stop from './components/Stop.svelte';
  import HomeStop from './components/stops/HomeStop.svelte';
  import { ROAD_STOPS } from './content/structure';
  import type { Engine } from './engine/Engine';
  import { hideBoot } from './lib/boot';
  import { i18n, t } from './lib/i18n/index.svelte';
  import { clamp } from './lib/math';
  import { activateItem } from './lib/items';
  import { followHistory } from './lib/navigation';
  import { readHashStop, writeHashStop } from './lib/router/hash';
  import { trackScroll } from './lib/scroll/progress';
  import { attachStepper } from './lib/stepper';
  import { intro } from './lib/state/intro.svelte';
  import { journey } from './lib/state/journey.svelte';
  import { scene } from './lib/state/scene.svelte';
  // Keeps <html data-layout> in sync with the window (CSS, cards).
  import './lib/state/viewport.svelte';
  import { STOP_IDS } from './lib/stops';

  const c = $derived(i18n.content);

  let engine: Engine | null = null;
  let engineReady = $state(false);
  let sceneFailed = $state(false);
  let tracking = false;

  /** Road stop index of the active stop (the landing, 0, is not on the path). */
  const stopIndex = () => Math.max(1, STOP_IDS.indexOf(journey.activeStop));

  // With the 3D scene, the journey moves one stop per gesture; the page itself never scrolls.
  const stepper = attachStepper(
    () => (intro.phase === 'journey' && scene.engine ? scene.engine.journeyConfig.stops : null),
    (delta) => (journey.activeStop = STOP_IDS[clamp(stopIndex() + delta, 1, STOP_IDS.length - 1)]),
  );

  let travelledTo: string | null = null;
  // The camera travels to the active stop; its (locked) section is brought into view.
  $effect(() => {
    const stop = journey.activeStop;
    if (intro.phase !== 'journey' || !engineReady || !engine) return;
    engine.setProgress(stopIndex());
    // Direct jumps (nav, history) also hold the next gesture until the camera is mostly there.
    if (travelledTo !== null && travelledTo !== stop) stepper.lock();
    travelledTo = stop;
    document.getElementById(stop)?.scrollIntoView({ behavior: 'instant' });
  });

  // Changing stop closes the cards and goes back to the stop's top-level objects.
  $effect(() => {
    void journey.activeStop;
    journey.reset();
  });

  $effect(() => {
    const group = journey.group;
    if (engineReady) engine?.setGroup(group);
  });

  /** Click on an object selects it; anywhere else (but on controls) closes the open card. */
  function onWindowClick(e: MouseEvent): void {
    const e3d = scene.engine;
    if (!e3d || intro.phase !== 'journey') return;
    if (e.target instanceof Element && e.target.closest('a, button, input, label, select, textarea, .card, header, [data-debug]')) return;
    const id = e3d.pick(e.clientX, e.clientY);
    if (id) activateItem(id);
    else journey.open = null;
  }

  /** Escape closes the open card, then leaves the opened group. */
  function onWindowKeydown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (journey.open) journey.open = null;
    else if (journey.group) journey.back();
    else return;
    e.preventDefault();
  }

  // Pointer cursor over a selectable object.
  $effect(() => {
    const e3d = scene.engine;
    if (!e3d) return;
    let last: string | null = null;
    const off = e3d.onFrame(() => {
      const h = e3d.hovered;
      if (h === last) return;
      last = h;
      document.body.style.cursor = h ? 'pointer' : '';
    });
    return () => {
      off();
      document.body.style.cursor = '';
    };
  });

  $effect(() => {
    document.documentElement.lang = i18n.locale;
    document.querySelector('meta[name="description"]')?.setAttribute('content', i18n.content.meta.description);
  });

  $effect(() => {
    document.documentElement.dataset.intro = intro.phase;
  });

  $effect(() => {
    const stop = journey.activeStop;
    if (tracking) writeHashStop(stop);
  });

  onMount(() => {
    let untrack: (() => void) | undefined;
    let cancelled = false;
    // Back/Forward are replayed by followHistory (landing <-> stops), not by the browser's scroll restore.
    history.scrollRestoration = 'manual';
    window.addEventListener('popstate', followHistory);

    (async () => {
      // Deep links skip the landing.
      const initial = readHashStop(location.hash);
      if (initial && initial !== 'home') {
        journey.activeStop = initial;
        intro.phase = 'journey';
        await tick();
        document.getElementById(initial)?.scrollIntoView({ behavior: 'instant' });
      }
      if (cancelled) return;
      tracking = true;
      // Without the 3D scene (loading or no WebGL) stops are plain sections in a scrolling page.
      untrack = trackScroll(STOP_IDS.slice(1), (p) => {
        if (intro.phase !== 'journey' || scene.engine) return;
        const id = STOP_IDS[Math.round(p + 1)];
        if (id && id !== journey.activeStop) journey.activeStop = id;
      });
    })();

    return () => {
      cancelled = true;
      untrack?.();
      stepper.dispose();
      window.removeEventListener('popstate', followHistory);
    };
  });

  function onEngineReady(e: Engine) {
    engine = e;
    e.setProgress(stopIndex());
    if (intro.phase === 'journey') e.leaveLanding(false);
    engineReady = true;
    scene.engine = e;
    document.documentElement.dataset.scene = '';
    // The first frame (shader compilation included) is drawn by the next one.
    requestAnimationFrame(() => requestAnimationFrame(hideBoot));
  }

  /** No WebGL, or the context was lost for good: the stops become plain scrolling sections. */
  async function onSceneFail(error: unknown) {
    console.error(error);
    sceneFailed = true;
    engine = null;
    engineReady = false;
    scene.engine = null;
    delete document.documentElement.dataset.scene;
    document.documentElement.style.setProperty('--flash', '0');
    if (intro.phase === 'entering') intro.phase = 'landing';
    intro.reveal = 'ready';
    hideBoot();
    if (intro.phase !== 'journey') return;
    await tick();
    document.getElementById(journey.activeStop)?.scrollIntoView({ behavior: 'instant' });
  }
</script>

<svelte:head>
  <title>{c.meta.title}</title>
</svelte:head>

{#if !sceneFailed}
  <SceneHost
    onReady={onEngineReady}
    onFail={onSceneFail}
  />
{/if}

<a class="skip-link" href="#main">{t('skipToContent')}</a>
<SiteHeader />

<svelte:window onclick={onWindowClick} onkeydown={onWindowKeydown} />

<main id="main" tabindex="-1">
  <HomeStop />
  {#each ROAD_STOPS as id (id)}
    <Stop {id} />
  {/each}
</main>

<div class="flash" aria-hidden="true"></div>
