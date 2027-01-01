<script lang="ts">
  import FolderGit from "~icons/lucide/folder-git-2";
  import HomeFolder from "#lib/components/HomeFolder.svelte";
  import PageHead from "#lib/components/PageHead.svelte";
  import PageIcon from "#lib/components/PageIcon.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

{#snippet icon(large: boolean)}{#if large}<HomeFolder />{:else}<PageIcon icon={FolderGit} {large} />{/if}{/snippet}

<PageHead
  title={data.followed.home.name}
  underOverview={false}
  {icon}
  about="Your home: what your projects have in common"
/>
