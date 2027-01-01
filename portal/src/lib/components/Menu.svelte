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
  import Brand from "./Brand.svelte";
  import Mark from "./Mark.svelte";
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
      class="group flex h-10 items-center gap-2.5 quiet wide:h-7.5"
      aria-current={picked ? "page" : undefined}
    >
      <span class="icon grid size-5 flex-none place-items-center">{@render icon()}</span>
      <span class="min-w-0 flex-1 truncate">{label}</span>
      {#if standing !== null && standing !== "good"}{@render sign(SIGNS[standing])}{/if}
    </a>
  </li>
{/snippet}

<nav aria-label="Portal" class="flex min-h-full flex-col px-2.5 pt-3.5 pb-3">
  <div class="px-2 pb-4"><Brand /></div>
  <ul>
    {#snippet box()}<Box class="size-4" />{/snippet}
    {@render entry({ to: "", label: "Overview", picked: open.route === "/", standing: null, icon: box })}
    {#snippet folder()}<FolderGit class="size-4" />{/snippet}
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
    {#each followed.projects as { name, colour, standing } (name)}
      {#snippet mark()}<Mark {name} {colour} />{/snippet}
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

<style>
  .icon {
    transform: perspective(70px) rotateY(0deg) rotateX(0deg);
    transition: transform 0.32s cubic-bezier(0.3, 0, 0.1, 1);
    will-change: transform;
  }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    a:hover .icon {
      transform: perspective(70px) rotateY(-22deg) rotateX(14deg);
      transition-duration: 0.2s;
    }
  }
</style>
