<script lang="ts">
  import { tick } from 'svelte';
  import type { RoadStopId } from '../content/structure';
  import { i18n, t } from '../lib/i18n/index.svelte';
  import { journey } from '../lib/state/journey.svelte';
  import { scene } from '../lib/state/scene.svelte';
  import { STOP_IDS } from '../lib/stops';
  import ObjectCards from './ObjectCards.svelte';

  let { id }: { id: RoadStopId } = $props();

  /** How long the first-time "go back" hint stays (ms). */
  const HINT_MS = 4500;

  const c = $derived(i18n.content);
  const label = $derived(`${String(STOP_IDS.indexOf(id)).padStart(2, '0')} · ${c.stops[id].label}`);
  const active = $derived(journey.activeStop === id);
  const group = $derived(active && scene.engine ? journey.group : null);

  let heading = $state<HTMLElement>();
  let backButton = $state<HTMLButtonElement>();
  let hint = $state(false);

  // The opened group's token follows the back button (read every frame: layout, resize, fonts).
  $effect(() => {
    const engine = scene.engine;
    const button = backButton;
    if (!engine || !button) return;
    return engine.onFrame(() => {
      const r = button.getBoundingClientRect();
      engine.setTokenAnchor(r.left + engine.journeyConfig.objects.token.anchorPx, r.top + r.height / 2);
    });
  });

  // Keyboard users land on the back button when a group opens, and on the stop's label after.
  let hadGroup = false;
  $effect(() => {
    const open = group !== null;
    if (open === hadGroup) return;
    hadGroup = open;
    void tick().then(() => (open ? backButton : heading)?.focus({ preventScroll: true }));
    if (open && !journey.hintSeen) {
      journey.hintSeen = true;
      hint = true;
      setTimeout(() => (hint = false), HINT_MS);
    }
  });

  const touch = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
</script>

<section {id} class="stop" class:active aria-labelledby="{id}-title">
  <h2 id="{id}-title" class="crumb" class:in-group={group} tabindex="-1" bind:this={heading}>
    {#if group}
      <button
        type="button"
        class="back"
        bind:this={backButton}
        aria-label={t('backTo').replace('{stop}', label)}
        onclick={() => journey.back()}>‹ {label}</button
      ><span class="sep" aria-hidden="true">/</span><span class="group-name">{c.items[group].title}</span>
    {:else}
      {label}
    {/if}
  </h2>
  {#if c.stops[id].lead}<p class="lead">{c.stops[id].lead}</p>{/if}
  <ObjectCards stop={id} />
  {#if active}
    <p class="back-hint" class:shown={hint} role="status">{hint ? t(touch ? 'backHintTouch' : 'backHint') : ''}</p>
  {/if}
</section>

<style>
  .crumb:focus {
    outline: none;
  }
  .in-group {
    display: flex;
    align-items: center;
    white-space: pre;
    min-width: 0;
  }
  /* Real button: accent, underlined, gently pulsing; its left padding is where the token sits. */
  .back {
    min-height: 44px;
    padding: 0.8rem 0.7rem 0.8rem 4.2rem;
    font: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    color: var(--acc);
    text-decoration: underline;
    text-underline-offset: 0.45em;
    background: none;
    border: 0;
    border-radius: 10px;
    cursor: pointer;
    animation: pulse 3s ease-in-out infinite;
  }
  .back:hover,
  .back:focus-visible {
    background: rgb(255 209 102 / 0.12);
  }
  .sep {
    margin: 0 0.8em;
    opacity: 0.6;
  }
  @keyframes pulse {
    0%,
    100% {
      box-shadow: 0 0 0 0 rgb(255 209 102 / 0);
    }
    50% {
      box-shadow: 0 0 0 7px rgb(255 209 102 / 0.16);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .back {
      animation: none;
    }
  }
  .back-hint {
    position: fixed;
    left: 0;
    right: 0;
    bottom: calc(max(1rem, env(safe-area-inset-bottom)) + 4.5rem);
    margin: 0;
    text-align: center;
    font-size: 0.72rem;
    letter-spacing: 0.25em;
    text-transform: uppercase;
    color: #bcd9ea;
    text-shadow: 0 0 12px var(--bg);
    opacity: 0;
    transition: opacity 1s;
    pointer-events: none;
  }
  .back-hint.shown {
    opacity: 1;
  }
  /* Tall screens: the breadcrumb sits above the nav (thumb reach), the hint above it. */
  :global([data-layout='tall']) .back-hint {
    bottom: calc(max(1rem, env(safe-area-inset-bottom)) + 8rem);
    padding: 0 1rem;
    letter-spacing: 0.15em;
  }
  :global([data-layout='tall']) .in-group {
    right: 0.75rem;
    letter-spacing: 0.15em;
  }
  :global([data-layout='tall']) .back {
    padding-left: 3.4rem;
    flex: none;
  }
  .group-name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
