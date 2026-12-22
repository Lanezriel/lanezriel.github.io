<script lang="ts">
  let { tags }: { tags: string[] } = $props();
</script>

<ul class="tags">
  {#each tags as tag (tag)}
    <li>{tag}</li>
  {/each}
</ul>

<style>
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin: 0.75rem 0 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: 0.15rem 0.6rem;
    border-radius: 0.4rem;
    background: rgb(255 255 255 / 0.08);
    font-size: 0.8rem;
    color: var(--text-dim);
  }
</style>
