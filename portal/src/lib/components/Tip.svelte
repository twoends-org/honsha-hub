<!-- The tooltip of the menu. `tips.svelte.ts` says what it shows, and where. -->
<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";
  import { fade } from "svelte/transition";
  import { isKeyOfFold } from "#lib/fold.ts";
  import type { Tips } from "#lib/tips.svelte.ts";

  const { tips }: { tips: Tips } = $props();

  /** What it says may be true no more once the menu is folded or opened. */
  function closeBy(event: KeyboardEvent): void {
    if (event.key === "Escape" || isKeyOfFold(event)) tips.close();
  }
</script>

<svelte:window onkeydown={closeBy} />
<svelte:document onpointerleave={() => tips.leave()} />

{#if tips.shown !== null}
  <div
    class="fixed top-0 left-0 z-10 transition-transform duration-300 ease-spring motion-reduce:transition-none"
    style:translate="{tips.shown.x}px calc({tips.shown.y}px - {tips.shown.side === 'above' ? 100 : 50}%)"
    role="tooltip"
    aria-hidden="true"
    onpointerenter={() => tips.stay()}
    onpointerleave={() => tips.leave()}
    out:fade={{ duration: prefersReducedMotion.current ? 0 : 100 }}
  >
    <p
      class={[
        "flex items-center gap-2 rounded-lg bg-ink px-2.25 py-1.5 font-medium whitespace-nowrap text-on-ink shadow-float",
        "transition duration-300 ease-spring motion-reduce:transition-none starting:scale-90 starting:opacity-0",
        tips.shown.side === "above"
          ? "origin-bottom-left starting:translate-y-2"
          : "origin-left starting:-translate-x-2.5",
      ]}
    >
      {tips.shown.words}{#if tips.shown.keys}<kbd class="rounded-sm bg-on-ink/15 px-1.25 font-sans text-xs">
          {tips.shown.keys}
        </kbd>{/if}
    </p>
  </div>
{/if}
