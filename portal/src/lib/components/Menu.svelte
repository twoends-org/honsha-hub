<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Box from "~icons/lucide/box";
  import CircleQuestionMark from "~icons/lucide/circle-question-mark";
  import Clock from "~icons/lucide/clock";
  import FolderGit from "~icons/lucide/folder-git-2";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import { isFolded } from "#lib/fold.ts";
  import type { Followed, Project, Standing } from "#lib/project.ts";
  import { settled } from "#lib/settled.svelte.ts";
  import { Tips } from "#lib/tips.svelte.ts";
  import Brand from "./Brand.svelte";
  import FoldButton from "./FoldButton.svelte";
  import Mark from "./Mark.svelte";
  import ThemeButton from "./ThemeButton.svelte";
  import Tip from "./Tip.svelte";

  interface Props {
    followed: Followed;
    open: { route: string | null; project?: string | undefined };
  }
  const { followed, open }: Props = $props();

  interface Entry {
    to: PathnameWithSearchOrHash;
    label: string;
    standing: Standing;
    icon: typeof Box | Project;
  }

  /** What is no project's stands above them. */
  const own = $derived<Entry[]>([
    { to: "", label: "Overview", standing: "good", icon: Box },
    { to: "home", label: followed.home.name, standing: followed.home.standing, icon: FolderGit },
  ]);
  const projects = $derived<Entry[]>(
    followed.projects.map((project) => ({
      to: `projects/${project.name}`,
      label: project.name,
      standing: project.standing,
      icon: project,
    })),
  );

  const path = $derived(open.route === "/projects/[name]" ? `projects/${open.project}` : open.route?.slice(1));
  /** Its place among all of them, and -1 where the page is none of these. */
  const chosen = $derived([...own, ...projects].findIndex(({ to }) => to === path));

  /** In order a project has none. */
  const SIGNS = {
    grave: { Icon: Triangle, words: "Needs attention" },
    due: { Icon: Clock, words: "Something is due" },
    unknown: { Icon: CircleQuestionMark, words: "Not known" },
  };

  const tips = new Tips();
  const wordsOf = ({ label, standing }: Entry): string =>
    standing === "good" ? label : `${label} · ${SIGNS[standing].words}`;

  const page = settled();
</script>

{#snippet sign(standing: Standing, { Icon, words }: (typeof SIGNS)[keyof typeof SIGNS])}
  <span class={["sign", standing]}><Icon class="size-3" /><span class="sr-only">{words}</span></span>
{/snippet}

{#snippet inside({ label, standing, icon: Icon }: Entry)}
  <span class="icon grid size-5 flex-none place-items-center">
    {#if "colour" in Icon}<Mark {...Icon} />{:else}<Icon class="size-4" />{/if}
  </span>
  <span class="word min-w-0 flex-1 truncate">{label}</span>
  {#if standing !== "good"}{@render sign(standing, SIGNS[standing])}{/if}
{/snippet}

{#snippet list(entries: Entry[])}
  <ul class="grid grid-cols-1 gap-1">
    {#each entries as entry (entry.to)}
      <li>
        <a
          href={resolve(entry.to)}
          class="entry group"
          aria-current={entry.to === path ? "page" : undefined}
          {@attach tips.of(() => (isFolded() ? { words: wordsOf(entry), side: "right" } : null))}
        >
          {@render inside(entry)}
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet copy(entries: Entry[])}
  <div class="grid grid-cols-1 gap-1">
    {#each entries as entry (entry.to)}<div class="entry">{@render inside(entry)}</div>{/each}
  </div>
{/snippet}

<nav
  aria-label="Portal"
  class={["relative flex min-h-full flex-col overflow-x-clip px-2.5 pt-3.5 pb-3", { ready: page.current }]}
>
  <div class="mb-2.5"><Brand {tips} /></div>
  {@render list(own)}
  <h2><span class="word">Projects</span></h2>
  {@render list(projects)}
  <div class="mt-auto flex gap-2 px-px pt-4 folded:flex-col">
    <ThemeButton {tips} />
    <span class="hidden wide:block"><FoldButton {tips} /></span>
  </div>
  {#if chosen !== -1}
    <div
      class="ink"
      style:--row={chosen}
      style:--below={chosen < own.length ? 0 : 1}
      style:--own={own.length}
      aria-hidden="true"
      inert
    >
      {@render copy(own)}
      <div class="heading"></div>
      {@render copy(projects)}
    </div>
  {/if}
</nav>
<Tip {tips} />

<style>
  nav {
    --tall: 40px;
    --heading: 42px;
    /* Where the first entry begins: under the name of the portal. */
    --first: 56px;
    @media (width >= 56.25rem) {
      --tall: 32px;
    }
  }

  /* An icon has the same room above, below and at its left. */
  .entry {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    height: var(--tall);
    padding: 0 6px;
    border-radius: 12px;
    touch-action: manipulation;
  }
  @media (hover: hover) {
    a:hover {
      background: var(--color-hover);
      color: var(--color-strong);
    }
  }
  a:active {
    background: var(--color-pressed);
  }
  a[aria-current] {
    color: var(--color-strong);
    font-weight: 500;
  }

  /*
   * The box of the chosen entry: the entries once more, in the colours of the ink, cut to the one that is chosen. So as the
   * box slides to another, each word turns to them where it passes. Each entry is as tall as another: the place of the box
   * is told from the number of the entry alone, by the server too, and nothing is measured.
   */
  .ink {
    --top: calc(var(--first) + var(--row) * (var(--tall) + 4px) + var(--below) * (var(--heading) - 4px));
    position: absolute;
    inset: 0;
    padding: var(--first) 10px 0;
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
    pointer-events: none;
    clip-path: inset(var(--top) 10px calc(100% - var(--top) - var(--tall)) 10px round 12px);
    transition: clip-path 0.28s cubic-bezier(0.3, 0.1, 0.1, 1);
  }

  h2,
  .heading {
    position: relative;
    height: var(--heading);
  }
  h2 {
    padding: 18px 6px 0;
    color: var(--color-muted);
    font-size: 12px;
    font-weight: 500;
    line-height: 14px;
    white-space: nowrap;
  }
  h2::after {
    content: "";
    position: absolute;
    inset: 20px 6px auto;
    height: 1px;
    background: var(--color-line);
    opacity: 0;
    transition: opacity 0.2s;
  }

  .word {
    transition: opacity 0.15s;
  }

  .sign {
    display: grid;
    flex: none;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: color-mix(in srgb, currentColor 13%, transparent);
  }
  .grave {
    color: var(--color-grave);
  }
  .due {
    color: var(--color-due);
  }
  .unknown {
    color: var(--color-unknown);
  }
  .ink .sign {
    background: var(--color-on-ink);
  }

  /* Folded, the words go, a line stands for the heading, and a sign is a badge at the corner of the icon, over the box. */
  @media (width >= 56.25rem) {
    :global(:root[data-menu="folded"]) {
      & .word {
        opacity: 0;
      }
      & h2::after {
        opacity: 1;
      }
      & .ink .sign {
        visibility: hidden;
      }
      & a .sign {
        position: absolute;
        z-index: 1;
        right: -5px;
        top: -5px;
        width: 16px;
        height: 16px;
        color: var(--color-ground);
        box-shadow: 0 0 0 2px var(--color-ground);
      }
      & a .grave {
        background: var(--color-grave);
      }
      & a .due {
        background: var(--color-due);
      }
      & a .unknown {
        background: var(--color-unknown);
      }
      & a .sign :global(svg) {
        scale: 0.84;
        stroke-width: 2.8;
      }
      /* The eye sees the middle of a triangle lower than it is. */
      & a .grave :global(svg) {
        translate: 0 -1px;
      }
    }
  }

  .icon {
    transition: transform 0.32s cubic-bezier(0.3, 0, 0.1, 1);
  }
  /*
   * Each in a layer of its own from before it leans, or its letter would be drawn in another way as it begins to; and not
   * with the page, whose first painting they would hold up.
   */
  .ready .icon {
    transform: perspective(70px) rotateY(0deg) rotateX(0deg);
    will-change: transform;
  }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .ready a:hover .icon,
    .ready:has(a[aria-current]:hover) .ink .icon {
      transform: perspective(70px) rotateY(-22deg) rotateX(14deg);
      transition-duration: 0.2s;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .ink,
    .word,
    h2::after {
      transition: none;
    }
  }
</style>
