<script lang="ts">
  import Mark from "#lib/components/Mark.svelte";
  import PageHead from "#lib/components/PageHead.svelte";
  import Slab from "#lib/components/Slab.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

{#snippet icon(large: boolean)}{#if large}<Slab {...data.project} />{:else}<Mark {...data.project} />{/if}{/snippet}

<PageHead title={data.project.name} underOverview {icon} />
