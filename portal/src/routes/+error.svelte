<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import BentGrid from "#lib/components/BentGrid.svelte";

  const isMissing = $derived(page.status === 404);
</script>

{#if isMissing}<BentGrid />{/if}
<p class="mb-4.5 text-8xl leading-none font-semibold tracking-tighter text-strong" aria-hidden="true">{page.status}</p>
<h1>{isMissing ? "There is no such page" : "This page cannot be shown"}</h1>
<p class="mt-2 wrap-anywhere text-muted">{page.error?.message}</p>
<p class="mt-4"><a href={resolve("/")} class="link">Go to the overview</a></p>
