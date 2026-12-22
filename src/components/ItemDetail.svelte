<script lang="ts">
  import { nodeById } from '../content/structure';
  import { i18n, t } from '../lib/i18n/index.svelte';
  import Tags from './Tags.svelte';

  let { id }: { id: string } = $props();

  const c = $derived(i18n.content);
  const item = $derived(c.items[id]);
  const href = $derived(nodeById(id)?.href);
</script>

{#if item.meta}<p class="meta">{item.meta}</p>{/if}
{#if item.detail}<p>{item.detail}</p>{/if}
{#if item.tags}<Tags tags={item.tags} />{/if}
{#if href}
  <a class="visit" {href} target="_blank" rel="noopener noreferrer">
    {item.linkLabel ?? t('visit')}<span aria-hidden="true">↗</span>
    <span class="visually-hidden">({t('opensNewTab')})</span>
  </a>
{/if}

<style>
  p {
    margin: 0.3rem 0 0;
  }
  .meta {
    color: var(--acc);
    font-size: 0.78rem;
    letter-spacing: 0.08em;
  }
  .visit {
    display: inline-flex;
    align-items: center;
    gap: 0.4em;
    min-height: 44px;
    margin-top: 0.4rem;
    color: var(--acc);
    font-size: 0.78rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    text-decoration: none;
  }
  .visit:hover {
    text-decoration: underline;
  }
  .visit:focus-visible {
    outline: 2px solid var(--acc);
    outline-offset: 2px;
  }
</style>
