<!--
  The menu of a phone. A pill at the bottom says which page is open, and stretches into the menu. This is as large as it is to
  be from the beginning, and only cut to the pill until it opens.
-->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import ChevronsUpDown from "~icons/lucide/chevrons-up-down";
  import MenuIcon from "~icons/lucide/menu";
  import { type Entry, entryOf, SIGNS } from "#lib/entries.ts";
  import { settled } from "#lib/settled.svelte.ts";
  import BarTints from "./BarTints.svelte";
  import EntryIcon from "./EntryIcon.svelte";
  import Menu from "./Menu.svelte";

  const { followed, open }: ComponentProps<typeof Menu> = $props();

  const here = $derived<Pick<Entry, "label" | "icon" | "standing">>(
    entryOf(followed, open) ?? { label: "Menu", icon: MenuIcon, standing: "good" },
  );

  let pill: HTMLButtonElement;
  let menu: HTMLDialogElement;
  let wide = $state(0);
  /** From the first touch on, before it is a click: until then the page is not to wait for the menu. */
  let isNeeded = $state(false);
  /** What was used last. Safari shows each focus that a script gives, as the pill's once the menu is closed by a touch. */
  let isByPointer = $state(false);
  const page = settled();

  const NAME = "flex h-12 items-center gap-2.25 border px-3.25 text-sm font-medium whitespace-nowrap text-strong";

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

{#snippet badge({ Icon, words, colour }: (typeof SIGNS)[keyof typeof SIGNS])}
  <span
    class={[
      "absolute -top-1.5 right-px grid size-4.5 place-items-center rounded-full bg-current ring-2 ring-panel",
      colour,
    ]}
  >
    <Icon class="size-3 stroke-3 text-panel" /><span class="sr-only">{words}</span>
  </span>
{/snippet}

<!-- Hidden, and not only clear, while the menu is closed: a clear one would be drawn all the same, and hold the page up. -->
<div
  class={[
    "veil pointer-events-none invisible fixed inset-0 z-2 bg-veil opacity-0 md:hidden",
    "has-[+*_dialog[open]]:visible has-[+*_dialog[open]]:opacity-100",
    "transition-[opacity,visibility] duration-200",
  ]}
></div>
<!-- It stands over the page, and is as large as the window, so that while a wave passes the browser draws all of it. -->
<div class="dock pointer-events-none fixed inset-0 z-2 md:hidden" style:--pill="{wide}px">
  <button
    bind:this={pill}
    bind:offsetWidth={wide}
    type="button"
    class={[
      NAME,
      "pointer-events-auto absolute bottom-3.5 left-1/2 max-w-[calc(100%-1.25rem)] -translate-x-1/2 touch-manipulation",
      "rounded-3xl border-line bg-control bg-clip-padding",
      "transition-transform duration-200 ease-out active:scale-95",
      // Its shadow comes a moment after the page, whose first painting it would hold up.
      page.current && [
        "before:absolute before:-inset-px before:-z-1 before:rounded-3xl before:shadow-float",
        "before:transition-opacity before:duration-300 starting:before:opacity-0",
      ],
      { "focus-visible:outline-none": isByPointer },
    ]}
    aria-haspopup="dialog"
    onpointerdown={() => (isNeeded = true)}
    onclick={show}
  >
    {#if here.icon !== MenuIcon}<span class="sr-only">Menu, </span>{/if}
    {@render name()}
    {#if here.standing !== "good"}{@render badge(SIGNS[here.standing])}{/if}
  </button>
  <!-- It is there also as it is closed, and not seen: so it goes back into the pill in every browser. -->
  <dialog
    bind:this={menu}
    class={[
      "invisible fixed inset-x-0 top-auto bottom-3.5 mx-auto flex max-h-[calc(100dvh-1.75rem)] w-85 max-w-[calc(100%-1.25rem)]",
      "overflow-visible bg-transparent text-inherit outline-none backdrop:bg-transparent",
      "transition-[visibility] delay-200 duration-0 open:pointer-events-auto open:visible open:delay-0",
    ]}
    aria-label="Menu"
    tabindex="-1"
    onclick={closeWhereChosen}
  >
    {#if isNeeded}<BarTints />{/if}
    <div
      class={[
        "absolute inset-0 rounded-[1.75rem] opacity-0 shadow-float ring ring-line transition-opacity duration-50",
        "in-open:opacity-100 in-open:delay-250 in-open:duration-300",
      ]}
    ></div>
    <!--
      What is before it reaches past its edges, where the spring goes for a moment. Round, though the cut hides its corners: of a
      full rectangle Safari takes it that nothing shows through, and draws black what is cut away, as soon as something in the menu
      moves.
    -->
    <div
      class={[
        "relative flex min-h-12 w-full transition-[clip-path] duration-200 ease-out",
        "[clip-path:inset(calc(100%-3rem)_calc(50%-var(--pill)/2)_0_round_1.5rem)]",
        "in-open:duration-600 in-open:ease-spring in-open:[clip-path:inset(0_round_1.75rem)]",
        "before:absolute before:-inset-6 before:rounded-[3.25rem] before:bg-control",
      ]}
    >
      <div
        class={[
          "relative min-w-0 flex-1 scrollbar-none overflow-x-hidden overflow-y-auto overscroll-contain",
          "opacity-0 transition-opacity duration-100",
          "in-open:opacity-100 in-open:delay-75 in-open:duration-200",
        ]}
      >
        {#if isNeeded}<Menu {followed} {open} />{/if}
      </div>
      <div
        class={[
          NAME,
          "pointer-events-none absolute bottom-0 left-1/2 max-w-full -translate-x-1/2 border-transparent",
          "transition-opacity delay-75 duration-100 in-open:opacity-0 in-open:delay-0",
        ]}
        aria-hidden="true"
      >
        {@render name()}
      </div>
    </div>
  </dialog>
</div>
