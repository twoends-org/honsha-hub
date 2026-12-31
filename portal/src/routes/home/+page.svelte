<script lang="ts">
  import FolderGit from "~icons/lucide/folder-git-2";
  import PageHead from "#lib/components/PageHead.svelte";
  import type { PageProps } from "./$types";

  const { data }: PageProps = $props();
</script>

{#snippet icon(large: boolean)}
  {#if large}
    <span class="grid size-10 place-items-center rounded-[10px] bg-picked text-strong">
      <FolderGit class="size-5" />
    </span>
  {:else}
    <FolderGit class="size-4 flex-none" />
  {/if}
{/snippet}

<PageHead
  title={data.followed.home.name}
  underOverview={false}
  {icon}
  about="Your home: what your projects have in common"
/>
