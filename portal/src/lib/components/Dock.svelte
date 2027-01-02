<!--
  The menu of a phone. A pill at the bottom says which page is open, and stretches into the menu. This is as large as it is to
  be from the beginning, and only cut to the pill until it opens.
-->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import ChevronsUpDown from "~icons/lucide/chevrons-up-down";
  import MenuIcon from "~icons/lucide/menu";
  import { type Entry, entriesOf, pathOf, SIGNS } from "#lib/entries.ts";
  import type { Standing } from "#lib/project.ts";
  import { settled } from "#lib/settled.svelte.ts";
  import BarTints from "./BarTints.svelte";
  import EntryIcon from "./EntryIcon.svelte";
  import Menu from "./Menu.svelte";

  const { followed, open }: ComponentProps<typeof Menu> = $props();

  const here = $derived.by<Pick<Entry, "label" | "icon" | "standing">>(() => {
    const { own, projects } = entriesOf(followed);
    const path = pathOf(open);
    return [...own, ...projects].find(({ to }) => to === path) ?? { label: "Menu", icon: MenuIcon, standing: "good" };
  });

  let pill: HTMLButtonElement;
  let menu: HTMLDialogElement;
  let wide = $state(0);
  /** From the first touch on, before it is a click: until then the page is not to wait for the menu. */
  let isNeeded = $state(false);
  /** What was used last. Safari shows each focus that a script gives, as the pill's once the menu is closed by a touch. */
  let isByPointer = $state(false);
  const page = settled();

  function show(): void {
    isNeeded = true;
    // Safari gives a button that is clicked no focus, and the dialog gives it back to what had it.
    pill.focus();
    menu.showModal();
    // A screen reader says it, and no entry is shown as if it was chosen.
    menu.focus();
  }

  /** By a click beside it, or on a link of it, the one to the open page too. */
  function closeWhereChosen({ target }: MouseEvent): void {
    if (target === menu || (target instanceof Element && target.closest("a"))) menu.close();
  }

  /** On a window that became wide the menu is at its side. */
  function closeWhereWide(): void {
    if (!pill.checkVisibility()) menu.close();
  }
</script>

<svelte:window
  onresize={closeWhereWide}
  onpointerdown={() => (isByPointer = true)}
  onkeydown={() => (isByPointer = false)}
/>

{#snippet name()}
  <EntryIcon icon={here.icon} />
  <span class="truncate">{here.label}</span>
  <ChevronsUpDown class="-ml-0.5 size-4 flex-none text-muted" />
{/snippet}

{#snippet badge(standing: Standing, { Icon, words }: (typeof SIGNS)[keyof typeof SIGNS])}
  <span class={["badge", standing]}><Icon /><span class="sr-only">{words}</span></span>
{/snippet}

<div class="veil wide:hidden"></div>
<div class="dock wide:hidden" style:--pill="{wide}px">
  <button
    bind:this={pill}
    bind:offsetWidth={wide}
    type="button"
    class={["pill", { lifted: page.current, touched: isByPointer }]}
    aria-haspopup="dialog"
    onpointerdown={() => (isNeeded = true)}
    onclick={show}
  >
    {#if here.icon !== MenuIcon}<span class="sr-only">Menu, </span>{/if}
    {@render name()}
    {#if here.standing !== "good"}{@render badge(here.standing, SIGNS[here.standing])}{/if}
  </button>
  <dialog bind:this={menu} aria-label="Menu" tabindex="-1" onclick={closeWhereChosen}>
    {#if isNeeded}<BarTints />{/if}
    <div class="shade"></div>
    <div class="sheet">
      <div class="menu">
        {#if isNeeded}<Menu {followed} {open} />{/if}
      </div>
      <div class="name" aria-hidden="true">{@render name()}</div>
    </div>
  </dialog>
</div>

<style>
  /* It stands over the page, and is as large as the window, so that while a wave passes the browser draws all of it. */
  .dock {
    --float: 0 8px 20px -8px light-dark(rgb(12 14 20 / 0.35), rgb(0 0 0 / 0.9));
    position: fixed;
    z-index: 2;
    inset: 0;
    pointer-events: none;
  }
  /* Hidden, and not only clear, while the menu is closed: a clear one would be drawn all the same, and hold the page up. */
  .veil {
    position: fixed;
    z-index: 2;
    inset: 0;
    background: var(--color-veil);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity 0.2s,
      visibility 0.2s;
  }
  .veil:has(+ .dock dialog[open]) {
    opacity: 1;
    visibility: visible;
  }

  /*
   * As a page opens by a wave, the browser has a picture of the menu as it was, and lets it go into the pill by the graphics
   * card alone. The menu itself is closed at once: drawn again at each frame, it would hold the wave up on a phone.
   */
  :global(:root:active-view-transition-type(page)) {
    & .dock {
      view-transition-name: dock;
    }
    & .veil {
      view-transition-name: veil;
    }
  }
  :global(:root[data-uncovers="page"]) :is(.veil, .dock, .dock :global(*)),
  :global(:root[data-uncovers="page"]) .dock :global(*)::after {
    transition: none;
  }
  :global(::view-transition-group(veil)) {
    z-index: 2;
  }
  :global(::view-transition-group(dock)) {
    z-index: 3;
  }
  :global(::view-transition-new(veil)) {
    display: none;
  }
  :global(::view-transition-old(veil)) {
    animation: goes 0.2s both;
  }
  :global(::view-transition-old(dock)) {
    animation: shrinks 0.18s var(--ease-out) both;
    transform-origin: 50% calc(100% - 38px);
  }
  @keyframes goes {
    to {
      opacity: 0;
    }
  }
  @keyframes shrinks {
    to {
      opacity: 0;
      transform: scale(0.5);
    }
  }

  .pill,
  .name {
    display: flex;
    align-items: center;
    gap: 9px;
    height: 48px;
    padding: 0 13px;
    border: 1px solid transparent;
    color: var(--color-strong);
    font-size: 14px;
    font-weight: 500;
    white-space: nowrap;
  }
  .pill {
    position: absolute;
    left: 50%;
    bottom: 14px;
    max-width: calc(100% - 20px);
    border: 1px solid var(--color-line);
    border-radius: 24px;
    background: var(--color-control) padding-box;
    translate: -50% 0;
    pointer-events: auto;
    touch-action: manipulation;
    transition: scale 0.2s var(--ease-out);
  }
  .touched:focus-visible {
    outline: none;
  }
  .pill:active {
    scale: 0.95;
  }
  /* Its shadow comes a moment after the page, whose first painting it would hold up. */
  .lifted::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: -1px;
    border-radius: inherit;
    box-shadow: var(--float);
    transition: opacity 0.3s;
  }
  @starting-style {
    .lifted::before {
      opacity: 0;
    }
  }

  .badge {
    position: absolute;
    right: 1px;
    top: -6px;
    display: grid;
    place-items: center;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    color: var(--color-panel);
    box-shadow: 0 0 0 2px var(--color-panel);
  }
  .badge :global(svg) {
    width: 12px;
    height: 12px;
    stroke-width: 2.6;
  }
  .grave {
    background: var(--color-grave);
  }
  .due {
    background: var(--color-due);
  }
  .unknown {
    background: var(--color-unknown);
  }

  /* It is there also as it is closed, and not seen: so it goes back into the pill in every browser. */
  dialog {
    position: fixed;
    inset: auto 0 14px;
    display: flex;
    width: min(340px, 100% - 20px);
    max-height: calc(100dvh - 28px);
    max-width: none;
    margin: 0 auto;
    overflow: visible;
    background: none;
    color: inherit;
    outline: none;
    visibility: hidden;
    transition: visibility 0s 0.2s;
  }
  dialog[open] {
    visibility: visible;
    pointer-events: auto;
    transition: none;
  }
  dialog::backdrop {
    background: none;
  }

  .shade {
    position: absolute;
    inset: 0;
    border-radius: 28px;
    box-shadow:
      0 0 0 1px var(--color-line),
      var(--float);
    opacity: 0;
    transition: opacity 0.05s;
  }
  [open] .shade {
    opacity: 1;
    transition: opacity 0.3s 0.25s;
  }

  .sheet {
    position: relative;
    display: flex;
    width: 100%;
    min-height: 48px;
    clip-path: inset(calc(100% - 48px) calc(50% - var(--pill) / 2) 0 round 24px);
    transition: clip-path 0.2s var(--ease-out);
  }
  [open] .sheet {
    clip-path: inset(0 0 0 round 28px);
    transition: clip-path 0.62s var(--ease-spring);
  }
  /*
   * Past its edges, where the spring goes for a moment. Round, though the cut hides its corners: of a full rectangle Safari
   * takes it that nothing shows through, and draws black what is cut away, as soon as something in the menu moves.
   */
  .sheet::before {
    content: "";
    position: absolute;
    inset: -24px;
    border-radius: 52px;
    background: var(--color-control);
  }

  .menu {
    position: relative;
    flex: 1;
    min-width: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
    opacity: 0;
    transition: opacity 0.09s;
  }
  [open] .menu {
    opacity: 1;
    transition: opacity 0.22s 0.06s;
  }
  .name {
    position: absolute;
    left: 50%;
    bottom: 0;
    max-width: 100%;
    translate: -50% 0;
    pointer-events: none;
    transition: opacity 0.12s 0.06s;
  }
  [open] .name {
    opacity: 0;
    transition: opacity 0.1s;
  }

  @media (prefers-reduced-motion: reduce) {
    .veil,
    .dock,
    .dock :global(*),
    .lifted::before {
      transition: none !important;
    }
  }
</style>
