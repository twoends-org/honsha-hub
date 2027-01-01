<!-- A light behind what a page says, in the colour that it is given. It follows the pointer. -->
<script lang="ts">
  import { prefersReducedMotion } from "svelte/motion";

  let ground: HTMLElement;
  let moved = $state.raw({ x: 0, y: 0 });

  /** Where it rests, as the styles below say: a part of the width, at the top. */
  const REST = 0.7;

  function follow({ pointerType, clientX, clientY }: PointerEvent): void {
    if (pointerType === "touch" || prefersReducedMotion.current) return;
    const { left, top, width } = ground.getBoundingClientRect();
    moved = { x: clientX - left - width * REST, y: clientY - top };
  }
</script>

<svelte:window onpointermove={follow} />

<div bind:this={ground} class="absolute inset-0 -z-1 overflow-clip rounded-[inherit]" aria-hidden="true">
  <div class="light" style:translate="{moved.x}px {moved.y}px"></div>
</div>

<style>
  /* Painted once, and then only moved. In full, and made faint as a whole: a faint colour has too few shades, and shows rings. */
  .light {
    position: absolute;
    left: calc(70% - 420px);
    top: -420px;
    width: 840px;
    height: 840px;
    background: radial-gradient(closest-side in srgb, oklch(0.7 0.16 var(--hue)), transparent);
    opacity: 0.07;
    will-change: translate;
    transition: opacity 0.5s;
  }
  @starting-style {
    .light {
      opacity: 0;
    }
  }
</style>
