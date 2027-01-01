<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import PageHead from "#lib/components/PageHead.svelte";
  import PageIcon from "#lib/components/PageIcon.svelte";

  const title = $derived(page.status === 404 ? "There is no such page" : "This page cannot be shown");
</script>

{#snippet icon(large: boolean)}<PageIcon icon={Triangle} {large} />{/snippet}

<PageHead {title} underOverview={false} {icon} about={page.error?.message}>
  <p class="mt-4"><a href={resolve("/")} class="link">Go to the overview</a></p>
</PageHead>
