<script lang="ts">
  import { innerHeight } from "svelte/reactivity/window";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import BentGrid from "#lib/components/BentGrid.svelte";
  import PageHead from "#lib/components/PageHead.svelte";

  const isMissing = $derived(page.status === 404);

  /** In pixels, at both ends of the panel. */
  const AROUND = 16;
  let height = $state(0);
  const fits = $derived(height + AROUND <= (innerHeight.current ?? 0));
</script>

{#snippet figure()}
  <p class="mb-4.5 text-[5.5rem] leading-none font-[650] tracking-tighter text-strong" aria-hidden="true">
    {page.status}
  </p>
{/snippet}

<!-- Where there is nothing to scroll to, a finger that moves is the grid's. -->
<div bind:clientHeight={height} class={["rounded-[inherit]", { "touch-pinch-zoom": isMissing && fits }]}>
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
