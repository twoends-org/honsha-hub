<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Box from "~icons/lucide/box";
  import CircleQuestionMark from "~icons/lucide/circle-question-mark";
  import Clock from "~icons/lucide/clock";
  import FolderGit from "~icons/lucide/folder-git-2";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import type { Followed, Standing } from "#lib/project.ts";
  import Mark from "./Mark.svelte";
  import Seal from "./Seal.svelte";
  import ThemeButton from "./ThemeButton.svelte";

  interface Props {
    followed: Followed;
    open: { route: string | null; project?: string | undefined };
  }
  const { followed, open }: Props = $props();

  interface Entry {
    to: PathnameWithSearchOrHash;
    label: string;
    picked: boolean;
    /** Null where what it leads to has none. */
    standing: Standing | null;
    icon: Snippet;
  }

  /** In order a project has none. */
  const SIGNS = {
    grave: { Icon: Triangle, colour: "text-grave", words: "Needs attention" },
    due: { Icon: Clock, colour: "text-due", words: "Something is due" },
    unknown: { Icon: CircleQuestionMark, colour: "text-unknown", words: "Not known" },
  };
</script>

{#snippet sign({ Icon, colour, words }: (typeof SIGNS)[keyof typeof SIGNS])}
  <Icon class={["size-3.5 flex-none", colour]} />
  <span class="sr-only">{words}</span>
{/snippet}

{#snippet entry({ to, label, picked, standing, icon }: Entry)}
  <li>
    <a
      href={resolve(to)}
      class="flex h-10 items-center gap-2.5 quiet wide:h-7.5"
      aria-current={picked ? "page" : undefined}
    >
      {@render icon()}
      <span class="min-w-0 flex-1 truncate">{label}</span>
      {#if standing !== null && standing !== "good"}{@render sign(SIGNS[standing])}{/if}
    </a>
  </li>
{/snippet}

<nav aria-label="Portal" class="flex min-h-full flex-col px-2.5 pt-3.5 pb-3">
  <p class="flex items-center gap-2 px-2 pb-4 text-sm font-semibold text-strong"><Seal />Honsha</p>
  <ul>
    {#snippet box()}<Box class="mx-px size-4 flex-none" />{/snippet}
    {@render entry({ to: "", label: "Overview", picked: open.route === "/", standing: null, icon: box })}
    {#snippet folder()}<FolderGit class="mx-px size-4 flex-none" />{/snippet}
    {@render entry({
      to: "home",
      label: followed.home.name,
      picked: open.route === "/home",
      standing: followed.home.standing,
      icon: folder,
    })}
  </ul>
  <h2 class="px-2 pt-5 pb-2 text-xs font-medium text-muted">Projects</h2>
  <ul>
    {#each followed.projects as { name, standing } (name)}
      {#snippet mark()}<Mark {name} />{/snippet}
      {@render entry({
        to: `projects/${name}`,
        label: name,
        picked: open.route === "/projects/[name]" && open.project === name,
        standing,
        icon: mark,
      })}
    {/each}
  </ul>
  <div class="mt-auto px-1 pt-4"><ThemeButton /></div>
</nav>
