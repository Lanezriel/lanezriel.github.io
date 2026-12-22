<script lang="ts">
  import { i18n, LOCALE_NAMES, LOCALES, t, type Locale } from '../lib/i18n/index.svelte';
  import { intro } from '../lib/state/intro.svelte';

  // Hidden while the landing builds itself and during the dive.
  const visible = $derived(intro.phase === 'journey' || (intro.phase === 'landing' && intro.reveal === 'ready'));

  /** The full name, led by the visible label for voice control ("EN, English"). */
  function accessibleName(locale: Locale): string {
    const { short, full } = LOCALE_NAMES[locale];
    return full.includes(short) ? full : `${short}, ${full}`;
  }
</script>

{#if visible}
  <div class="lang" role="group" aria-label={t('language')}>
    {#each LOCALES as locale (locale)}
      <button
        type="button"
        lang={locale}
        aria-label={accessibleName(locale)}
        aria-pressed={i18n.locale === locale}
        onclick={() => i18n.set(locale)}>{LOCALE_NAMES[locale].short}</button
      >
    {/each}
  </div>
{/if}

<style>
  .lang {
    position: fixed;
    top: 1rem;
    right: clamp(1.25rem, 5vw, 5rem);
    z-index: 11;
    display: flex;
    gap: 0.15rem;
    padding: 0.2rem;
    border-radius: 999px;
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
    animation: in 0.6s ease-out;
  }
  button {
    min-width: 2.2rem;
    min-height: 2rem;
    padding: 0.3rem 0.6rem;
    font: inherit;
    font-size: 0.75rem;
    letter-spacing: 0.06em;
    color: var(--text-dim);
    background: none;
    border: 0;
    border-radius: 999px;
    cursor: pointer;
    transition:
      color 0.2s,
      background-color 0.2s;
  }
  button:hover {
    color: var(--text);
  }
  button[aria-pressed='true'] {
    color: var(--bg);
    background: var(--text);
  }
  button:focus-visible {
    outline: 2px solid var(--acc);
    outline-offset: 2px;
  }
  @keyframes in {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .lang {
      animation: none;
    }
  }
</style>
