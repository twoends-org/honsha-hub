<script lang="ts">
  import HomeFolder from "#lib/components/HomeFolder.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<HomeFolder />
<h1>{data.followed.home.name}</h1>
<p class="mt-2 text-muted">Your home: what your projects have in common</p>
