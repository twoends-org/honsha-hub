<!-- The menu of the portal. It names what is there, and nothing that is to come. -->
<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { resolve } from "$app/paths";
  import { entriesOf, type OpenPage, pathOf, SIGNS } from "#lib/entries.ts";
  import { isFolded, isWide } from "#lib/fold.ts";
  import type { Followed, Standing } from "#lib/project.ts";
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
  let pointed = $state<string>();

  /** Each entry is as tall as another: where a box stands is told from the number of its entry alone, and nothing is measured. */
  function topOf(there: string | undefined): string | null {
    const place = [...own, ...projects].findIndex(({ to }) => to === there);
    if (place === -1) return null;
    return `calc(var(--first) + ${place} * (var(--tall) + var(--gap)) + ${place < own.length ? 0 : 1} * (var(--heading) - var(--gap)))`;
  }
  const topOfOpen = $derived(topOf(path));
  const topOfPointed = $derived(topOf(pointed));

  /** In the menu of a phone it goes at once: fading, it would be drawn again at each frame of the wave. */
  const leaves = (): { duration: number } => ({ duration: prefersReducedMotion.current || !isWide() ? 0 : 150 });

  const tips = new Tips();

  const WORD = "transition-opacity duration-150 folded:opacity-0";
  const wordsOf = (label: string, standing: Standing): string =>
    standing === "good" ? label : `${label} · ${SIGNS[standing].words}`;
</script>

<!-- Where the menu is folded, a badge at the corner of the icon, over the box of the open page. -->
{#snippet sign({ Icon, words, colour }: (typeof SIGNS)[keyof typeof SIGNS])}
  <span
    class={[
      "grid size-5 flex-none place-items-center rounded-full bg-current/13 inert:bg-on-ink",
      "folded:absolute folded:-top-1.25 folded:-right-1.25 folded:z-1 folded:size-4 folded:bg-current folded:ring-2 folded:ring-ground",
      "folded:inert:invisible",
      colour,
    ]}
  >
    <Icon class="size-3 folded:scale-84 folded:stroke-3 folded:text-ground" /><span class="sr-only">{words}</span>
  </span>
{/snippet}

<!-- Drawn twice: as what the menu leads to, and once more in the box of the chosen entry. -->
{#snippet entries(isInBox: boolean)}
  <!-- By which of the two it is: the lists themselves are new ones each time that the data come. -->
  {#each [own, projects] as group (group === projects)}
    {#if group === projects}
      <h2
        class={[
          "relative h-(--heading) px-3 pt-4.5 text-xs/3.5 font-medium whitespace-nowrap text-muted md:px-1.5",
          "after:absolute after:inset-x-1.5 after:top-5 after:h-px after:bg-line after:opacity-0 folded:after:opacity-100",
          "after:transition-opacity after:duration-200",
        ]}
      >
        <span class={WORD}>Projects</span>
      </h2>
    {/if}
    <ul class="grid grid-cols-1 gap-(--gap)" onpointerleave={() => (pointed = undefined)}>
      {#each group as { to, label, standing, icon } (to)}
        <li>
          <!-- One mark alone glows: each that does is drawn by itself, also where the box covers it or cuts it away. -->
          <a
            href={resolve(to)}
            class={[
              "relative flex h-(--tall) touch-manipulation items-center gap-2.5 rounded-(--round) px-3 md:px-1.5",
              "hover:text-strong active:bg-pressed",
            ]}
            data-pointed={(to === pointed && (to === path) === isInBox) || undefined}
            aria-current={to === path ? "page" : undefined}
            onpointerenter={({ pointerType }) => {
              if (pointerType !== "touch") pointed = to;
            }}
            {@attach tips.of(() => (isFolded() ? { words: wordsOf(label, standing), side: "right" } : null))}
          >
            <EntryIcon {icon} />
            <span class={["min-w-0 flex-1 truncate", WORD]}>{label}</span>
            {#if standing !== "good"}{@render sign(SIGNS[standing])}{/if}
          </a>
        </li>
      {/each}
    </ul>
  {/each}
{/snippet}

<nav
  aria-label="Portal"
  class={[
    "relative flex flex-col overflow-x-clip p-2 md:min-h-full md:px-2.5 md:pt-3.5 md:pb-3",
    // On a phone an entry is as tall as a finger needs, and its corners are those of the menu less the room around it.
    "[--room:0.5rem] [--round:1.25rem] [--tall:2.75rem] md:[--room:0.625rem] md:[--round:0.75rem] md:[--tall:2rem]",
    // The first entry begins under the name of the portal.
    "[--first:3.5rem] [--gap:0.25rem] [--heading:2.625rem]",
  ]}
>
  {#if topOfPointed !== null}
    <!-- It slides from one entry to the next, and not from where it was a while ago. -->
    <div
      class="absolute inset-x-(--room) top-0 h-(--tall) translate-y-(--top) rounded-(--round) bg-hover transition-transform duration-300 ease-in-out"
      style:--top={topOfPointed}
      aria-hidden="true"
      out:fade={leaves()}
    ></div>
  {/if}
  <div class="mb-2 md:mb-2.5"><Brand {tips} /></div>
  {@render entries(false)}
  <!-- Side by side, and one over the other where it is folded: both stand in one place, from which they are only moved. -->
  <div
    class={[
      "absolute top-2 right-2 md:static md:mt-auto md:grid md:justify-start md:px-px md:pt-4 folded:pt-13.5",
      "*:col-start-1 *:row-start-1 *:transition-transform *:duration-300 *:ease-out",
    ]}
  >
    <span class="folded:-translate-y-9.5"><ThemeButton {tips} /></span>
    <span class="hidden md:block md:translate-x-9.5 folded:translate-x-0"><FoldButton {tips} /></span>
  </div>
  {#if topOfOpen !== null}
    <!--
      The box of the chosen entry: the entries once more, in the colours of the ink, cut to the one that is chosen. So as the box
      slides to another, each word turns to them where it passes. The server writes it too.
    -->
    <div
      class={[
        "pointer-events-none absolute inset-0 bg-ink px-(--room) pt-(--first) font-medium text-on-ink",
        "[clip-path:inset(var(--top)_var(--room)_calc(100%-var(--top)-var(--tall))_round_var(--round))]",
        "transition-[clip-path] duration-300 ease-in-out",
      ]}
      style:--top={topOfOpen}
      aria-hidden="true"
      inert
    >
      {@render entries(true)}
    </div>
  {/if}
</nav>
<Tip {tips} />
