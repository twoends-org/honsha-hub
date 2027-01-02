<script lang="ts">
  import Slab from "#lib/components/Slab.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<Slab {...data.project} />
<h1>{data.project.name}</h1>
