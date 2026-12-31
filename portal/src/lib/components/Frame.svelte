<!-- What every page stands in: the menu at the side, or behind a button where the window is narrow, and the panel. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import MenuIcon from "~icons/lucide/menu";
  import Menu from "./Menu.svelte";
  import RoundButton from "./RoundButton.svelte";
  import Seal from "./Seal.svelte";

  interface Props extends Pick<ComponentProps<typeof Menu>, "followed" | "open"> {
    children: Snippet;
  }
  const { followed, open, children }: Props = $props();

  let bar: HTMLElement;
  let drawer: HTMLDialogElement;
  let shown = $state(false);

  function show(): void {
    shown = true;
    drawer.showModal();
  }

  /** By a click beside it, or on a link of its menu, the one to the open page too. */
  function closeWhereChosen({ target }: MouseEvent): void {
    if (target === drawer || (target instanceof Element && target.closest("a"))) drawer.close();
  }

  /** On a window that became wide the menu is at its side. */
  function closeWhereWide(): void {
    if (!bar.checkVisibility()) drawer.close();
  }
</script>

<svelte:window onresize={closeWhereWide} />

<a
  href="#content"
  class="fixed top-2 left-2 z-10 -translate-y-14 rounded-lg bg-control px-3 py-2 text-strong shadow-control focus:translate-y-0"
>
  Go to the content
</a>
<div class="wide:grid wide:grid-cols-[14.75rem_minmax(0,1fr)]">
  <header bind:this={bar} class="flex h-13 items-center gap-2.5 px-3.5 wide:hidden">
    <RoundButton label="Menu" large aria-haspopup="dialog" onclick={show}>
      <MenuIcon class="size-4" />
    </RoundButton>
    <p class="flex items-center gap-2 text-sm font-semibold text-strong"><Seal />Honsha</p>
  </header>
  <div class="sticky top-0 hidden h-dvh overflow-y-auto wide:block"><Menu {followed} {open} /></div>
  <div class="px-2 pb-2 wide:py-2 wide:pl-0">
    <main
      id="content"
      tabindex="-1"
      class="min-h-[calc(100dvh-3.75rem)] rounded-xl border border-line bg-panel wide:min-h-[calc(100dvh-1rem)]"
    >
      {@render children()}
    </main>
  </div>
</div>

<dialog
  bind:this={drawer}
  aria-label="Menu"
  class="m-2 h-[calc(100dvh-1rem)] max-h-none w-[min(18rem,calc(100%-4rem))] rounded-xl border border-line bg-panel text-text backdrop:bg-veil"
  onclose={() => (shown = false)}
  onclick={closeWhereChosen}
>
  {#if shown}<Menu {followed} {open} />{/if}
</dialog>
