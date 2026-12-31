<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Box from "~icons/lucide/box";
  import type { Followed } from "#lib/project.ts";
  import Entry from "./Entry.svelte";
  import Mark from "./Mark.svelte";
  import Seal from "./Seal.svelte";
  import ThemeButton from "./ThemeButton.svelte";

  interface Props {
    followed: Followed;
    /** The page that is open: its route, and the project where it is one's. */
    open: { route: string | null; name?: string | undefined };
    /** A page was chosen, the open one too. */
    onchoose?: () => void;
  }
  const { followed, open, onchoose }: Props = $props();
</script>

<nav aria-label="Portal" class="flex min-h-full flex-col px-2.5 pt-3.5 pb-3">
  <p class="flex items-center gap-2 px-2 pb-4 text-sm font-semibold text-strong"><Seal />Honsha</p>
  <ul>
    <Entry href={resolve("/")} label="Overview" open={open.route === "/"} {onchoose}>
      <Box class="mx-px size-4 flex-none" />
    </Entry>
  </ul>
  <h2 class="px-2 pt-5 pb-2 text-xs font-medium text-muted">Projects</h2>
  <ul>
    {#each followed.projects as { name, standing } (name)}
      <Entry
        href={resolve("/projects/[name]", { name })}
        label={name}
        open={open.route === "/projects/[name]" && open.name === name}
        {standing}
        {onchoose}
      >
        <Mark {name} />
      </Entry>
    {/each}
    <Entry href={resolve("/home")} label="The home" open={open.route === "/home"} standing={followed.home} {onchoose}>
      <Mark name={null} />
    </Entry>
  </ul>
  <div class="mt-auto px-1 pt-4"><ThemeButton /></div>
</nav>
