<!-- What every page stands in: the menu, at the side or in a pill at the bottom where the window is narrow, and the panel. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import { type Entry, entryOf } from "#lib/entries.ts";
  import { fold, isKeyOfFold } from "#lib/fold.ts";
  import { settled } from "#lib/settled.svelte.ts";
  import BarTints from "./BarTints.svelte";
  import Dock from "./Dock.svelte";
  import EntryIcon from "./EntryIcon.svelte";
  import Menu from "./Menu.svelte";
  import Panel from "./Panel.svelte";

  interface Props extends Pick<ComponentProps<typeof Menu>, "followed" | "open"> {
    children: Snippet;
  }
  const { followed, open, children }: Props = $props();

  const here = $derived<Pick<Entry, "label" | "icon">>(
    entryOf(followed, open) ?? { label: "Error 404", icon: Triangle },
  );
  const colour = $derived(followed.projects.find(({ name }) => name === open.project)?.colour);

  const page = settled();
  let side: HTMLElement;

  function foldByKey(event: KeyboardEvent): void {
    if (!isKeyOfFold(event) || !side.checkVisibility()) return;
    event.preventDefault();
    fold();
  }
</script>

<svelte:head><title>{here.label} · Honsha</title></svelte:head>
<svelte:window onkeydown={foldByKey} />

<a
  href="#content"
  class="fixed top-2 left-2 z-10 -translate-y-14 rounded-lg bg-control px-3 py-2 text-strong shadow-control focus:translate-y-0"
>
  Go to the content
</a>
<Dock {followed} {open} />
{#if page.current}<BarTints />{/if}
<div
  class={[
    "wide:grid wide:grid-cols-[14.75rem_minmax(0,1fr)] folded:grid-cols-[3.25rem_minmax(0,1fr)]",
    "transition-[grid-template-columns] duration-300 ease-out motion-reduce:transition-none",
  ]}
>
  <div
    bind:this={side}
    class="sticky top-0 z-1 hidden h-dvh scrollbar-none overflow-x-hidden overflow-y-auto wide:block"
  >
    <Menu {followed} {open} />
  </div>
  <div class="p-2 wide:pl-0">
    <Panel {colour}>
      <!-- Where the page is: a screen reader has it from the heading, and a phone in its pill. -->
      <div class="hidden h-12 items-center gap-2 border-b border-line-soft px-5 wide:flex" aria-hidden="true">
        <EntryIcon icon={here.icon} />
        <span class="truncate font-medium text-strong">{here.label}</span>
      </div>
      <div class="mx-auto max-w-270 px-4 pt-6 pb-24 wide:px-10 wide:pt-11 wide:pb-14">{@render children()}</div>
    </Panel>
  </div>
</div>
