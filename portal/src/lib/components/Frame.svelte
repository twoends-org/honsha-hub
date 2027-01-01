<!-- What every page stands in: the menu, at the side or in a pill at the bottom where the window is narrow, and the panel. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import { fold, isKeyOfFold } from "#lib/fold.ts";
  import { settled } from "#lib/settled.svelte.ts";
  import Dock from "./Dock.svelte";
  import Menu from "./Menu.svelte";
  import Panel from "./Panel.svelte";

  interface Props extends Pick<ComponentProps<typeof Menu>, "followed" | "open"> {
    children: Snippet;
  }
  const { followed, open, children }: Props = $props();

  const colour = $derived(followed.projects.find(({ name }) => name === open.project)?.colour);

  const page = settled();
  let side: HTMLElement;

  function foldByKey(event: KeyboardEvent): void {
    if (!isKeyOfFold(event) || !side.checkVisibility()) return;
    event.preventDefault();
    fold();
  }
</script>

<svelte:window onkeydown={foldByKey} />

<a
  href="#content"
  class="fixed top-2 left-2 z-10 -translate-y-14 rounded-lg bg-control px-3 py-2 text-strong shadow-control focus:translate-y-0"
>
  Go to the content
</a>
<Dock {followed} {open} />
{#if page.current}
  <div class="tint top-1" data-tints="top" aria-hidden="true"></div>
  <div class="tint bottom-0.75" data-tints="bottom" aria-hidden="true"></div>
{/if}
<div
  class={[
    "wide:grid wide:grid-cols-[14.75rem_minmax(0,1fr)] folded:grid-cols-[3.25rem_minmax(0,1fr)]",
    "transition-[grid-template-columns] duration-320 ease-out motion-reduce:transition-none",
  ]}
>
  <div
    bind:this={side}
    class="sticky top-0 z-1 hidden h-dvh scrollbar-none overflow-x-hidden overflow-y-auto wide:block"
  >
    <Menu {followed} {open} />
  </div>
  <div class="p-2 wide:pl-0">
    <Panel {colour} {children} />
  </div>
</div>

<style>
  /*
   * Safari gives its bars the colour of what is fixed at the edge of the window, and reads no `theme-color`. With nothing there
   * it takes the ground's as the page loads, and keeps it though light turns into dark. So there are these two, which are seen
   * by it alone: the mask hides them. The colour still moves a moment after the circle of the theme, since Safari looks for
   * it at what changes. Their place and size are those that it is known to take.
   */
  .tint {
    position: fixed;
    z-index: 10;
    left: 5%;
    right: 5%;
    height: 12px;
    background: var(--color-ground);
    mask-image: linear-gradient(transparent, transparent);
    pointer-events: none;
    transition: background-color 0.7s;
  }
  @media (prefers-reduced-motion: reduce) {
    .tint {
      transition: none;
    }
  }
</style>
