<script lang="ts">
  import { i18n, t } from '../lib/i18n/index.svelte';
  import { navigate } from '../lib/navigation';
  import { intro } from '../lib/state/intro.svelte';
  import { journey } from '../lib/state/journey.svelte';
  import { STOP_IDS, type StopId } from '../lib/stops';
  import LanguageSwitcher from './LanguageSwitcher.svelte';

  const c = $derived(i18n.content);
  const inJourney = $derived(intro.phase === 'journey');
  // On the landing the nav appears only once the "go to a section" link opened it.
  const visible = $derived(inJourney || (intro.phase === 'landing' && intro.navOpen));
  // The header (banner landmark) also holds the language switcher, shown once the landing is ready.
  const header = $derived(visible || (intro.phase === 'landing' && intro.reveal === 'ready'));
  const sections = STOP_IDS.filter((id) => id !== 'home');

  let list: HTMLUListElement | undefined = $state();

  // On very narrow screens the pill scrolls sideways: keep the current stop in view.
  $effect(() => {
    void journey.activeStop;
    void i18n.locale;
    list?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  function onNav(e: MouseEvent, id: StopId) {
    if (navigate(id)) e.preventDefault();
  }
</script>

{#if header}
<header class="site-header">
  <!-- The name is the landing's title; away from it, the brand is the page's h1 (and a way back). -->
  {#if inJourney}
    <h1 class="brand-title"><a class="brand" data-latin href="/" onclick={(e) => onNav(e, 'home')}>{c.person.name}</a></h1>
  {/if}
  {#if visible}
  <nav aria-label={t('navLabel')}>
    {#if inJourney}
      <a class="home" href="/" aria-label={c.stops.home.label} title={c.stops.home.label} onclick={(e) => onNav(e, 'home')}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h5v-5.5h3V20h5V9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </a>
    {/if}
    <ul bind:this={list}>
      {#each sections as id (id)}
        <li>
          <a href="#{id}" aria-current={journey.activeStop === id ? 'location' : undefined} onclick={(e) => onNav(e, id)}
            >{c.stops[id].label}</a
          >
        </li>
      {/each}
    </ul>
  </nav>
  {/if}
  <LanguageSwitcher />
</header>
{/if}

<style>
  .site-header {
    position: fixed;
    inset: 0 0 auto;
    z-index: 10;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 1rem clamp(1.25rem, 5vw, 5rem);
  }
  .brand-title {
    margin: 0;
    font: inherit;
  }
  .brand {
    color: var(--text);
    font-weight: 700;
    letter-spacing: 0.02em;
    text-decoration: none;
  }
  ul {
    display: flex;
    gap: 0.25rem;
    margin: 0;
    padding: 0.3rem;
    list-style: none;
    border-radius: 999px;
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
  }
  nav a {
    display: block;
    padding: 0.5rem 0.9rem;
    border-radius: 999px;
    color: var(--text-dim);
    text-decoration: none;
    font-size: 0.9rem;
    white-space: nowrap;
    transition:
      color 0.2s,
      background-color 0.2s;
  }
  nav a:hover {
    color: var(--text);
  }
  nav a[aria-current='location'] {
    color: var(--bg);
    background: var(--text);
  }

  nav {
    position: fixed;
    inset: auto 0 max(1rem, env(safe-area-inset-bottom));
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.5rem;
    padding: 0 0.75rem;
  }
  ul {
    overflow-x: auto;
    max-width: 100%;
  }
  /* Round Home button beside the section pill, same height. */
  nav .home {
    flex: none;
    display: grid;
    place-items: center;
    padding: 0;
    width: 3rem;
    height: 3rem;
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
  }

  @media (max-width: 767px) {
    nav a {
      padding: 0.55rem 0.6rem;
      font-size: 0.82rem;
    }
  }
  /* Narrow phones: longer labels (French) still fit on one line. */
  @media (max-width: 440px) {
    nav {
      gap: 0.35rem;
      padding: 0 0.5rem;
    }
    ul {
      gap: 0;
    }
    nav a {
      padding: 0.55rem 0.38rem;
      font-size: 0.76rem;
    }
  }
</style>
