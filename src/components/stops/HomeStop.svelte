<script lang="ts">
  import { i18n, t } from '../../lib/i18n/index.svelte';
  import { enter, skipIntro } from '../../lib/navigation';
  import { intro } from '../../lib/state/intro.svelte';

  const c = $derived(i18n.content);
</script>

<!-- Landing (prototype "B · Ocean"): title block centered on the horizon glow, Enter halfway between it and the bottom edge. -->
<section
  id="home"
  class="landing"
  class:leaving={intro.phase === 'entering'}
  data-reveal={intro.reveal}
  aria-labelledby="home-title"
>
  <div class="layer title" class:shown={intro.reveal !== 'forming'}>
    <h1 id="home-title" data-latin>{c.person.name}</h1>
    {#if c.person.nameReading}<p class="reading">{c.person.nameReading}</p>{/if}
    <p>{c.person.role}</p>
  </div>
  <div class="layer cta" class:shown={intro.reveal === 'ready'} inert={intro.reveal !== 'ready'}>
    <div class="actions">
      <button type="button" class="enter" onclick={enter}>{t('enter')}</button>
      {#if !intro.navOpen}
        <button type="button" class="skip" onclick={skipIntro}>{t('skipIntro')}</button>
      {/if}
    </div>
  </div>
</section>

<style>
  .landing {
    --fg: #eaf6ff;
    --acc: #ffd166;
    --fade: var(--hero-fade, 0.8s);
    position: relative;
    min-height: 100svh;
    color: var(--fg);
    font-family: Inter, var(--font);
  }
  .layer {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    pointer-events: none;
    opacity: 0;
    transition: opacity var(--hero-in, 1s);
  }
  /* Intro reveal: the text, then the buttons, fade in once the sea has formed (stages from the engine). */
  .layer.shown {
    opacity: 1;
  }
  .layer > :global(*) {
    pointer-events: auto;
  }
  .leaving .layer {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity var(--fade),
      visibility 0s var(--fade);
  }
  .title {
    padding-top: 3vh;
  }
  /* Dark halo behind the text so it stays readable over the glow. */
  .title::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 50%;
    width: min(92vw, 860px);
    height: 380px;
    transform: translate(-50%, -50%);
    background: radial-gradient(closest-side, rgb(4 6 12 / 0.78), rgb(4 6 12 / 0.4) 60%, rgb(4 6 12 / 0));
    z-index: -1;
    pointer-events: none;
  }
  .cta {
    inset: auto 0 0 0;
    height: 50%;
  }
  h1 {
    font-weight: 300;
    letter-spacing: 0.35em;
    font-size: clamp(1.6rem, 5vw, 3.2rem);
    line-height: normal;
    margin: 0 0 0.6rem;
    text-transform: uppercase;
    color: #fff;
    text-shadow:
      0 0 22px rgb(4 6 12 / 0.95),
      0 2px 10px rgb(4 6 12 / 0.9),
      0 0 2px rgb(4 6 12 / 0.8);
  }
  p {
    margin: 0;
    color: #d6ebf7;
    letter-spacing: 0.2em;
    font-size: 0.9rem;
    line-height: normal;
    text-transform: uppercase;
    text-shadow:
      0 0 14px rgb(4 6 12 / 0.95),
      0 1px 6px rgb(4 6 12 / 0.9);
  }
  .reading {
    margin: -0.2rem 0 0.7rem;
    font-size: 0.8rem;
    color: #b8d3e4;
  }
  .actions {
    position: relative;
  }
  .enter {
    font: inherit;
    line-height: normal;
    cursor: pointer;
    color: var(--fg);
    background: rgb(255 255 255 / 0.06);
    border: 1px solid rgb(255 255 255 / 0.28);
    backdrop-filter: blur(6px);
    padding: 0.7rem 2rem;
    letter-spacing: 0.3em;
    text-transform: uppercase;
    font-size: 0.8rem;
    border-radius: 999px;
    transition:
      background 0.3s,
      border-color 0.3s,
      opacity var(--fade);
  }
  .enter:hover,
  .enter:focus-visible {
    background: rgb(255 255 255 / 0.16);
    border-color: var(--acc);
  }
  /* Secondary, text-only action; out of the flow so Enter keeps the prototype's position. */
  .skip {
    position: absolute;
    top: calc(100% + 1.1rem);
    left: 50%;
    transform: translateX(-50%);
    white-space: nowrap;
    font: inherit;
    font-size: 0.78rem;
    letter-spacing: 0.06em;
    color: #b8d3e4;
    background: none;
    border: 0;
    padding: 0.35rem 0.5rem;
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: rgb(184 211 228 / 0.35);
    text-underline-offset: 0.3em;
    text-shadow: 0 1px 6px rgb(4 6 12 / 0.9);
    transition:
      color 0.3s,
      text-decoration-color 0.3s;
  }
  .skip:hover,
  .skip:focus-visible {
    color: var(--fg);
    text-decoration-color: var(--acc);
  }
</style>
