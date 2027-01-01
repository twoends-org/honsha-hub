<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { entriesOf, type Entry, type Open, pathOf, SIGNS } from "#lib/entries.ts";
  import { isFolded } from "#lib/fold.ts";
  import type { Followed, Standing } from "#lib/project.ts";
  import { Tips } from "#lib/tips.svelte.ts";
  import Brand from "./Brand.svelte";
  import EntryIcon from "./EntryIcon.svelte";
  import FoldButton from "./FoldButton.svelte";
  import ThemeButton from "./ThemeButton.svelte";
  import Tip from "./Tip.svelte";

  interface Props {
    followed: Followed;
    open: Open;
  }
  const { followed, open }: Props = $props();

  const { own, projects } = $derived(entriesOf(followed));
  const path = $derived(pathOf(open));
  /** Its place among all of them, and -1 where the page is none of these. */
  const chosen = $derived([...own, ...projects].findIndex(({ to }) => to === path));

  const tips = new Tips();
  const wordsOf = ({ label, standing }: Entry): string =>
    standing === "good" ? label : `${label} · ${SIGNS[standing].words}`;
</script>

{#snippet sign(standing: Standing, { Icon, words }: (typeof SIGNS)[keyof typeof SIGNS])}
  <span class={["sign", standing]}><Icon class="size-3" /><span class="sr-only">{words}</span></span>
{/snippet}

{#snippet inside({ label, standing, icon }: Entry)}
  <EntryIcon {icon} />
  <span class="word min-w-0 flex-1 truncate">{label}</span>
  {#if standing !== "good"}{@render sign(standing, SIGNS[standing])}{/if}
{/snippet}

{#snippet list(entries: Entry[])}
  <ul class="grid grid-cols-1 gap-1">
    {#each entries as entry (entry.to)}
      <li>
        <a
          href={resolve(entry.to)}
          class="entry"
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
  class="relative flex flex-col overflow-x-clip p-2 wide:min-h-full wide:px-2.5 wide:pt-3.5 wide:pb-3"
>
  <div class="mb-2 wide:mb-2.5"><Brand {tips} /></div>
  {@render list(own)}
  <h2><span class="word">Projects</span></h2>
  {@render list(projects)}
  <div class="absolute top-2 right-2 gap-2 wide:static wide:mt-auto wide:flex wide:px-px wide:pt-4 folded:flex-col">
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
  /* On a phone an entry is as tall as a finger needs, and its corners are those of the menu less the room around it. */
  nav {
    --tall: 44px;
    --room: 8px;
    --round: 20px;
    --heading: 42px;
    /* Where the first entry begins: under the name of the portal. */
    --first: 56px;
    @media (width >= 56.25rem) {
      --tall: 32px;
      --room: 10px;
      --round: 12px;
    }
  }

  /* An icon has the same room above, below and at its left. */
  .entry {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    height: var(--tall);
    padding: 0 calc((var(--tall) - 20px) / 2);
    border-radius: var(--round);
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
    padding: var(--first) var(--room) 0;
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
    pointer-events: none;
    clip-path: inset(var(--top) var(--room) calc(100% - var(--top) - var(--tall)) var(--room) round var(--round));
    transition: clip-path 0.28s cubic-bezier(0.3, 0.1, 0.1, 1);
  }

  h2,
  .heading {
    position: relative;
    height: var(--heading);
  }
  h2 {
    padding: 18px calc((var(--tall) - 20px) / 2) 0;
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

  @media (prefers-reduced-motion: reduce) {
    .ink,
    .word,
    h2::after {
      transition: none;
    }
  }
</style>
