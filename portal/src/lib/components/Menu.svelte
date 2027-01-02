<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { resolve } from "$app/paths";
  import { entriesOf, type Entry, type OpenPage, pathOf, SIGNS } from "#lib/entries.ts";
  import { isFolded, isWide } from "#lib/fold.ts";
  import type { Followed } from "#lib/project.ts";
  import { Tips } from "#lib/tips.svelte.ts";
  import Brand from "./Brand.svelte";
  import EntryIcon from "./EntryIcon.svelte";
  import FoldButton from "./FoldButton.svelte";
  import ThemeButton from "./ThemeButton.svelte";
  import Tip from "./Tip.svelte";

  interface Props {
    followed: Followed;
    open: OpenPage;
  }
  const { followed, open }: Props = $props();

  const { own, projects } = $derived(entriesOf(followed));
  const path = $derived(pathOf(open));
  const entries = $derived([...own, ...projects]);
  const placeOfOpen = $derived(entries.findIndex(({ to }) => to === path));

  let pointed = $state<Entry["to"] | null>(null);
  const placeOfPointed = $derived(entries.findIndex(({ to }) => to === pointed));
  function pointAt({ to }: Entry, { pointerType }: PointerEvent): void {
    if (pointerType !== "touch") pointed = to;
  }

  /** In the menu of a phone it goes at once: fading, it would be drawn again at each frame of the wave. */
  const leaves = (): { duration: number } => ({ duration: prefersReducedMotion.current || !isWide() ? 0 : 150 });

  const tips = new Tips();

  const WORD = "transition-opacity duration-150 motion-reduce:transition-none folded:opacity-0";
  const ENTRY = "relative flex h-(--tall) touch-manipulation items-center gap-2.5 rounded-(--round) px-3 wide:px-1.5";
  const wordsOf = ({ label, standing }: Entry): string =>
    standing === "good" ? label : `${label} · ${SIGNS[standing].words}`;
</script>

<!-- Where the menu is folded, a badge at the corner of the icon, over the box of the open page. -->
{#snippet sign({ Icon, words, colour }: (typeof SIGNS)[keyof typeof SIGNS])}
  <span
    class={[
      "grid size-5 flex-none place-items-center rounded-full bg-current/13 in-[.ink]:bg-on-ink",
      "folded:absolute folded:-top-1.25 folded:-right-1.25 folded:z-1 folded:size-4 folded:bg-current folded:ring-2 folded:ring-ground",
      "folded:in-[.ink]:invisible",
      colour,
    ]}
  >
    <Icon class="size-3 folded:scale-84 folded:stroke-3 folded:text-ground" /><span class="sr-only">{words}</span>
  </span>
{/snippet}

{#snippet inside({ label, standing, icon }: Entry)}
  <EntryIcon {icon} />
  <span class={["min-w-0 flex-1 truncate", WORD]}>{label}</span>
  {#if standing !== "good"}{@render sign(SIGNS[standing])}{/if}
{/snippet}

{#snippet list(ofThese: Entry[])}
  <ul class="grid grid-cols-1 gap-1" onpointerleave={() => (pointed = null)}>
    {#each ofThese as entry (entry.to)}
      <li>
        <a
          href={resolve(entry.to)}
          class={[
            ENTRY,
            "hover:text-strong active:bg-pressed aria-[current=page]:font-medium aria-[current=page]:text-strong",
          ]}
          data-pointed={entry.to === pointed && entry.to !== path ? "" : undefined}
          aria-current={entry.to === path ? "page" : undefined}
          onpointerenter={(event) => pointAt(entry, event)}
          {@attach tips.of(() => (isFolded() ? { words: wordsOf(entry), side: "right" } : null))}
        >
          {@render inside(entry)}
        </a>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet copy(ofThese: Entry[])}
  <div class="grid grid-cols-1 gap-1">
    {#each ofThese as entry (entry.to)}
      <!-- One mark alone glows: each that does is drawn by itself, also where the box covers it or cuts it away. -->
      <div class={ENTRY} data-pointed={entry.to === pointed && entry.to === path ? "" : undefined}>
        {@render inside(entry)}
      </div>
    {/each}
  </div>
{/snippet}

<nav
  aria-label="Portal"
  class="relative flex flex-col overflow-x-clip p-2 wide:min-h-full wide:px-2.5 wide:pt-3.5 wide:pb-3"
>
  {#if placeOfPointed !== -1}
    <div
      class="over"
      style:--row={placeOfPointed}
      style:--below={placeOfPointed < own.length ? 0 : 1}
      aria-hidden="true"
      out:fade={leaves()}
    ></div>
  {/if}
  <div class="mb-2 wide:mb-2.5"><Brand {tips} /></div>
  {@render list(own)}
  <h2
    class={[
      "relative h-(--heading) px-3 pt-4.5 text-xs/3.5 font-medium whitespace-nowrap text-muted wide:px-1.5",
      "after:absolute after:inset-x-1.5 after:top-5 after:h-px after:bg-line after:opacity-0 folded:after:opacity-100",
      "after:transition-opacity after:duration-200 motion-reduce:after:transition-none",
    ]}
  >
    <span class={WORD}>Projects</span>
  </h2>
  {@render list(projects)}
  <!-- Side by side, and one over the other where it is folded: both stand in one place, from which they are only moved. -->
  <div
    class={[
      "absolute top-2 right-2 wide:static wide:mt-auto wide:grid wide:justify-start wide:px-px wide:pt-4 folded:pt-13.5",
      "*:col-start-1 *:row-start-1 *:transition-transform *:duration-300 *:ease-out motion-reduce:*:transition-none",
    ]}
  >
    <span class="folded:-translate-y-9.5"><ThemeButton {tips} /></span>
    <span class="hidden wide:block wide:translate-x-9.5 folded:translate-x-0"><FoldButton {tips} /></span>
  </div>
  {#if placeOfOpen !== -1}
    <div
      class="ink"
      style:--row={placeOfOpen}
      style:--below={placeOfOpen < own.length ? 0 : 1}
      aria-hidden="true"
      inert
    >
      {@render copy(own)}
      <div class="h-(--heading)"></div>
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

  /* Each entry is as tall as another: the place of a box is told from the number of the entry alone, and nothing is measured. */
  .over,
  .ink {
    --top: calc(var(--first) + var(--row) * (var(--tall) + 4px) + var(--below) * (var(--heading) - 4px));
  }
  /* The box of the entry that is pointed at. It slides from one to the next, and not from where it was a while ago. */
  .over {
    position: absolute;
    left: var(--room);
    right: var(--room);
    top: 0;
    height: var(--tall);
    border-radius: var(--round);
    background: var(--color-hover);
    translate: 0 var(--top);
    transition: translate 0.28s cubic-bezier(0.3, 0.1, 0.1, 1);
  }

  /*
   * The box of the chosen entry: the entries once more, in the colours of the ink, cut to the one that is chosen. So as the
   * box slides to another, each word turns to them where it passes. The server writes it too.
   */
  .ink {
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

  @media (prefers-reduced-motion: reduce) {
    .over,
    .ink {
      transition: none;
    }
  }
</style>
