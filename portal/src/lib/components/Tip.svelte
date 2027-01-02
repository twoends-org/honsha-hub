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
    class={["tip", tips.shown.side]}
    style:--x="{tips.shown.x}px"
    style:--y="{tips.shown.y}px"
    aria-hidden="true"
    onpointerenter={() => tips.stay()}
    onpointerleave={() => tips.leave()}
    out:fade={{ duration: prefersReducedMotion.current ? 0 : 100 }}
  >
    <p>
      {tips.shown.words}{#if tips.shown.keys}<kbd>{tips.shown.keys}</kbd>{/if}
    </p>
  </div>
{/if}

<style>
  .tip {
    position: fixed;
    z-index: 10;
    left: 0;
    top: 0;
    translate: var(--x) calc(var(--y) - 50%);
    transition: translate 0.3s var(--ease-spring);
  }
  .above {
    translate: var(--x) calc(var(--y) - 100%);
  }
  p {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 9px;
    border-radius: 9px;
    background: var(--color-ink);
    color: var(--color-on-ink);
    font-weight: 500;
    white-space: nowrap;
    box-shadow: 0 8px 20px -8px rgb(0 0 0 / 0.5);
    transform-origin: left center;
    transition:
      opacity 0.12s,
      transform 0.38s var(--ease-spring);
  }
  .above p {
    transform-origin: left bottom;
  }
  @starting-style {
    p {
      opacity: 0;
      transform: translateX(-10px) scale(0.9);
    }
    .above p {
      transform: translateY(8px) scale(0.9);
    }
  }
  kbd {
    padding: 0 5px;
    border-radius: 5px;
    background: light-dark(rgb(255 255 255 / 0.18), rgb(0 0 0 / 0.12));
    font: inherit;
    font-size: 11px;
  }
  @media (prefers-reduced-motion: reduce) {
    .tip,
    p {
      transition: none;
    }
  }
</style>
