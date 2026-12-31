<script lang="ts">
  import Mark from "#lib/components/Mark.svelte";
  import PageHead from "#lib/components/PageHead.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

{#snippet icon(large: boolean)}<Mark name={data.project.name} {large} />{/snippet}

<PageHead title={data.project.name} underOverview {icon} />
