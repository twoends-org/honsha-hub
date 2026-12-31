<script lang="ts">
  import FolderGit from "~icons/lucide/folder-git-2";
  import ProjectHead from "#lib/components/ProjectHead.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

<ProjectHead home={data.followed.home.name} icon={FolderGit} about="Your home: what your projects have in common" />
