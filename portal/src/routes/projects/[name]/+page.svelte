<script lang="ts">
  import PageHead from "#lib/components/PageHead.svelte";
  import Slab from "#lib/components/Slab.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

{#snippet figure()}<Slab {...data.project} />{/snippet}

<PageHead title={data.project.name} icon={data.project} {figure} />
