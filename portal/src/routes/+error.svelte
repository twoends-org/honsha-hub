<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import BentGrid from "#lib/components/BentGrid.svelte";
  import PageHead from "#lib/components/PageHead.svelte";

  const isMissing = $derived(page.status === 404);
</script>

{#snippet figure()}
  <p class="mb-4.5 text-[5.5rem] leading-none font-[650] tracking-tighter text-strong" aria-hidden="true">
    {page.status}
  </p>
{/snippet}

<!-- A finger bends the grid, and does not scroll the page, but on a window so low that there is something to scroll to. -->
<div class={{ "[@media(height>=30rem)]:touch-none": isMissing }}>
  {#if isMissing}<BentGrid />{/if}
  <PageHead
    title={isMissing ? "There is no such page" : "This page cannot be shown"}
    icon={Triangle}
    {figure}
    about={page.error?.message}
  >
    <p class="mt-4"><a href={resolve("/")} class="link">Go to the overview</a></p>
  </PageHead>
</div>
