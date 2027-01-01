<script lang="ts">
  import FolderGit from "~icons/lucide/folder-git-2";
  import HomeFolder from "#lib/components/HomeFolder.svelte";
  import PageHead from "#lib/components/PageHead.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

{#snippet figure()}<HomeFolder />{/snippet}

<PageHead
  title={data.followed.home.name}
  icon={FolderGit}
  {figure}
  about="Your home: what your projects have in common"
/>
