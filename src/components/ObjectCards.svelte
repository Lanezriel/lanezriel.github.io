<script lang="ts">
  import { copyValue, JOURNEY, kindOf, levelDots, nodesOf, SKILL_LEVELS, type JourneyNode, type RoadStopId } from '../content/structure';
  import { activateItem } from '../lib/items';
  import { clamp } from '../lib/math';
  import { i18n, t } from '../lib/i18n/index.svelte';
  import { journey } from '../lib/state/journey.svelte';
  import { scene } from '../lib/state/scene.svelte';
  import ItemDetail from './ItemDetail.svelte';

  let { stop }: { stop: RoadStopId } = $props();

  /** Min distance (px) between a card and the viewport edges / the bottom nav. */
  const EDGE = 8;
  /** Min horizontal gap between two cards on the same line. */
  const GAP = 8;

  const c = $derived(i18n.content);
  /** With the 3D scene, cards float under their objects; without it they are a plain list. */
  const floating = $derived(scene.engine !== null);
  /** Floating: every object has its own card (kids appear when their group opens); else a nested list. */
  const nodes = $derived(floating ? nodesOf(stop) : JOURNEY[stop]);
  const els: Record<string, HTMLElement> = {};

  $effect(() => {
    const engine = scene.engine;
    if (!engine) return;
    // Kid cards only exist without the scene; their (now unbound) entries are skipped.
    const cards = Object.entries(els).filter((e): e is [string, HTMLElement] => e[1] instanceof HTMLElement);
    const sizes = new WeakMap<Element, { w: number; h: number }>();
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) sizes.set(e.target, { w: e.borderBoxSize[0].inlineSize, h: e.borderBoxSize[0].blockSize });
    });
    const flags = new Map<HTMLElement, { shown: boolean; active: boolean; hover: boolean }>();
    for (const [, el] of cards) {
      ro.observe(el);
      el.inert = true;
      flags.set(el, { shown: false, active: false, hover: false });
    }

    /** Shown cards this frame, laid out before being written to the DOM. */
    const placed: { el: HTMLElement; x: number; y: number; w: number; h: number }[] = [];

    const off = engine.onFrame(() => {
      const vw = window.innerWidth;
      // Cards stay above the bottom nav.
      const navTop = document.querySelector('.site-header nav')?.getBoundingClientRect().top ?? window.innerHeight;
      placed.length = 0;
      for (const [id, el] of cards) {
        const s = engine.objectScreen(id);
        const f = flags.get(el)!;
        const shown = s !== undefined && s.opacity > 0.002;
        if (shown !== f.shown) {
          f.shown = shown;
          // Hidden cards leave the focus order and the accessibility tree.
          el.style.visibility = shown ? 'visible' : 'hidden';
          if (!shown) el.style.opacity = '0';
        }
        if (!shown || !s) continue;
        const size = sizes.get(el) ?? { w: el.offsetWidth, h: el.offsetHeight };
        placed.push({ el, x: s.cardX - size.w / 2, y: clamp(s.cardY, EDGE, navTop - EDGE - size.h), w: size.w, h: size.h });
        el.style.opacity = s.opacity.toFixed(3);
        if (s.active !== f.active) {
          f.active = s.active;
          el.inert = !s.active;
          el.classList.toggle('on', s.active);
        }
        const hover = s.hover > 0.5;
        if (hover !== f.hover) {
          f.hover = hover;
          el.classList.toggle('hover', hover);
        }
      }
      separate(placed, vw);
      for (const p of placed) p.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    });

    return () => {
      off();
      ro.disconnect();
      for (const [, el] of cards) {
        el.style.cssText = '';
        el.inert = false;
        el.classList.remove('on', 'hover');
      }
    };
  });

  /** Cards side by side on the same line move apart (narrow screens), then stay in the viewport. */
  function separate(list: { x: number; y: number; w: number; h: number }[], vw: number): void {
    list.sort((a, b) => a.x - b.x);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.y >= b.y + b.h || b.y >= a.y + a.h) continue;
          const overlap = a.x + a.w + GAP - b.x;
          if (overlap <= 0) continue;
          a.x -= overlap / 2;
          b.x += overlap / 2;
        }
      }
      for (const c of list) c.x = clamp(c.x, EDGE, vw - EDGE - c.w);
    }
  }

  /** The card's subtitle; a group's kid count is appended ("2022 – now · 2 projects"). */
  function subtitleOf(node: JourneyNode): string | undefined {
    const subtitle = c.items[node.id].subtitle;
    const kids = node.kids?.length;
    if (!subtitle || !kids) return subtitle;
    return `${subtitle} · ${(c.stops[stop].kidCount ?? t('groupCount')).replace('{count}', String(kids))}`;
  }

  function cardHover(id: string | null): void {
    scene.engine?.setCardHover(id);
  }
</script>

{#snippet card(node: JourneyNode)}
  {@const open = journey.open === node.id}
  {@const kids = node.kids?.length ?? 0}
  {@const kind = kids ? 'group' : kindOf(node)}
  {@const item = c.items[node.id]}
  {@const copied = journey.copied?.id === node.id ? journey.copied : null}
  {@const subtitle = subtitleOf(node)}
  <li
    class="card"
    class:open
    class:group={kids > 0}
    bind:this={els[node.id]}
    onpointerenter={(e) => e.pointerType === 'mouse' && cardHover(node.id)}
    onpointerleave={() => cardHover(null)}
  >
    {#if kids && !floating}
      <!-- Without the scene a group is just a heading over its kids. -->
      <h3 class="name">{item.title}</h3>
      {#if subtitle}<p class="sub">{subtitle}</p>{/if}
    {:else if kind === 'link' || kind === 'download'}
      {#if node.href}
        <a
          class="name"
          href={node.href}
          target={kind === 'link' ? '_blank' : undefined}
          rel={kind === 'link' ? 'noopener noreferrer' : undefined}
          download={kind === 'download' ? (node.filename ?? '') : undefined}
          onfocus={() => cardHover(node.id)}
          onblur={() => cardHover(null)}
        >
          <span>{item.title}</span>
          <span class="mark" aria-hidden="true">{kind === 'link' ? '↗' : '↓'}</span>
          <span class="visually-hidden">({t(kind === 'link' ? 'opensNewTab' : 'downloadAction')})</span>
        </a>
        {#if subtitle ?? item.meta}<p class="sub">{subtitle ?? item.meta}</p>{/if}
      {:else}
        <p class="name soon">
          <span>{item.title}</span>
          <span class="mark" aria-hidden="true">↓</span>
        </p>
        <p class="sub">{t('comingSoon')}</p>
      {/if}
    {:else if kind === 'copy'}
      <button
        type="button"
        class="name"
        onclick={() => activateItem(node.id)}
        onfocus={() => cardHover(node.id)}
        onblur={() => cardHover(null)}
      >
        <span>{item.title}</span>
        <span class="mark" aria-hidden="true">
          {#if copied?.ok}✓{:else}{@render copyGlyph()}{/if}
        </span>
        <span class="visually-hidden">({t('copyAction')})</span>
      </button>
      <p class="sub" class:done={copied?.ok}>
        {copied?.ok ? t('copied') : copyValue(node)}
      </p>
      <span class="visually-hidden" aria-live="polite">{copied ? t(copied.ok ? 'copied' : 'copyFailed') : ''}</span>
    {:else}
      {@const described = [subtitle && `${node.id}-sub`, node.level && `${node.id}-level`].filter(Boolean).join(' ')}
      <button
        type="button"
        class="name"
        aria-expanded={kids ? undefined : open}
        aria-controls={kids ? undefined : `${node.id}-detail`}
        aria-describedby={described || undefined}
        onclick={() => journey.activate(node.id)}
        onfocus={() => cardHover(node.id)}
        onblur={() => cardHover(null)}
      >
        <span>{item.title}</span>
        {#if kids}
          <span class="mark" aria-hidden="true">· {kids} ›</span>
          <span class="visually-hidden">({t('groupCount').replace('{count}', String(kids))})</span>
        {:else}
          <span class="mark" aria-hidden="true">{open ? '−' : '+'}</span>
        {/if}
      </button>
      {#if subtitle}<p class="sub" id="{node.id}-sub">{subtitle}</p>{/if}
      {#if node.level}
        {@const dots = levelDots(node.level)}
        <p class="sub level" id="{node.id}-level">
          <span class="meter" aria-hidden="true">
            {#each SKILL_LEVELS as _, i (i)}<span class="dot" class:on={i < dots}></span>{/each}
          </span>
          {c.levels[node.level]}
        </p>
      {/if}
    {/if}
    {#if kind === 'detail'}
      <div class="detail" id="{node.id}-detail" hidden={!open}>
        <ItemDetail id={node.id} />
      </div>
    {:else if !floating}
      <ul class="kids">
        {#each node.kids ?? [] as kid (kid.id)}
          {@render card(kid)}
        {/each}
      </ul>
    {/if}
  </li>
{/snippet}

{#snippet copyGlyph()}
  <svg class="glyph" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
    <path d="M10.5 3.5v-.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" />
  </svg>
{/snippet}

<ul class="cards" class:floating aria-label={c.stops[stop].listLabel ?? c.stops[stop].label}>
  {#each nodes as node (node.id)}
    {@render card(node)}
  {/each}
</ul>

<style>
  .cards,
  .kids {
    display: grid;
    gap: 0.75rem;
    margin: 1rem 0 0;
    padding: 0;
    list-style: none;
  }
  .card {
    max-width: 32rem;
    background: rgb(4 8 16 / 0.62);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
    border: 1px solid rgb(255 255 255 / 0.1);
    border-radius: 14px;
    text-shadow: 0 1px 6px rgb(4 6 12 / 0.9);
    transition: border-color 0.3s;
  }
  .floating .card {
    position: fixed;
    left: 0;
    top: 0;
    z-index: 1;
    width: max-content;
    max-width: min(260px, 70vw);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    will-change: transform, opacity;
  }
  .floating .card:global(.on) {
    pointer-events: auto;
  }
  .floating .card.open {
    z-index: 2;
  }
  .card:global(.hover),
  .card:hover {
    border-color: var(--acc);
  }
  .name {
    display: flex;
    justify-content: center;
    align-items: baseline;
    gap: 0.45em;
    width: 100%;
    min-height: 44px;
    padding: 0.8rem 1.3rem;
    font: inherit;
    font-weight: 500;
    font-size: 0.95rem;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #fff;
    background: none;
    border: 0;
    border-radius: 14px;
    cursor: pointer;
  }
  a.name {
    text-decoration: none;
  }
  h3.name,
  p.name {
    margin: 0;
    cursor: default;
  }
  .soon {
    opacity: 0.55;
  }
  .sub {
    margin: -0.55rem 0 0;
    padding: 0 1.3rem 0.7rem;
    text-align: center;
    color: var(--text-dim);
    font-size: 0.75rem;
    letter-spacing: 0.06em;
  }
  .sub.done {
    color: var(--acc);
  }
  .level {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 0.5em;
    color: var(--acc);
    text-transform: uppercase;
    letter-spacing: 0.12em;
  }
  .meter {
    display: inline-flex;
    gap: 3px;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    border: 1px solid currentColor;
    opacity: 0.45;
  }
  .dot.on {
    background: currentColor;
    opacity: 1;
  }
  .glyph {
    vertical-align: -0.12em;
  }
  .name:focus-visible {
    outline: 2px solid var(--acc);
    outline-offset: 2px;
  }
  .mark {
    flex: none;
    white-space: nowrap;
    opacity: 0.6;
    letter-spacing: 0.05em;
  }
  .group .mark {
    opacity: 0.8;
  }
  .detail {
    padding: 0 1.3rem 0.9rem;
    margin-top: -0.4rem;
    color: #e3f1fa;
    font-size: 0.82rem;
    letter-spacing: 0.03em;
    line-height: 1.45;
  }
  .kids {
    margin: 0 1rem 1rem;
  }
  /* Narrow screens: two cards share a line. */
  :global([data-layout='tall']) .floating .card {
    max-width: min(260px, 46vw);
  }
  :global([data-layout='tall']) .floating .card.open {
    max-width: min(320px, calc(100vw - 16px));
  }
  :global([data-layout='tall']) .name {
    padding: 0.55rem 0.9rem;
    font-size: 0.8rem;
    letter-spacing: 0.1em;
  }
  :global([data-layout='tall']) .sub {
    margin-top: -0.35rem;
    padding: 0 0.9rem 0.5rem;
    font-size: 0.7rem;
  }
</style>
