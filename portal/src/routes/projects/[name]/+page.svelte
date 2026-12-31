<script lang="ts">
  import ProjectHead from "#lib/components/ProjectHead.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<ProjectHead project={data.project.name} />
