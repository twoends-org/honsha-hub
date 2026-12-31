<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import Box from "~icons/lucide/box";
  import FolderGit from "~icons/lucide/folder-git-2";
  import type { Followed } from "#lib/project.ts";
  import Entry from "./Entry.svelte";
  import Seal from "./Seal.svelte";
  import ThemeButton from "./ThemeButton.svelte";

  interface Props {
    followed: Followed;
    open: { route: string | null; project?: string | undefined };
  }
  const { followed, open }: Props = $props();
</script>

<nav aria-label="Portal" class="flex min-h-full flex-col px-2.5 pt-3.5 pb-3">
  <p class="flex items-center gap-2 px-2 pb-4 text-sm font-semibold text-strong"><Seal />Honsha</p>
  <ul>
    <Entry page="/" label="Overview" icon={Box} standing={null} open={open.route === "/"} />
    <Entry
      page="/home"
      label={followed.home.name}
      icon={FolderGit}
      standing={followed.home.standing}
      open={open.route === "/home"}
    />
  </ul>
  <h2 class="px-2 pt-5 pb-2 text-xs font-medium text-muted">Projects</h2>
  <ul>
    {#each followed.projects as { name, standing } (name)}
      <Entry project={name} {standing} open={open.route === "/projects/[name]" && open.project === name} />
    {/each}
  </ul>
  <div class="mt-auto px-1 pt-4"><ThemeButton /></div>
</nav>
