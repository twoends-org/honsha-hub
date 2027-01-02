<!-- A light behind what a page says, in the colour that it is given. It comes after the pointer, softly. -->
<script lang="ts">
  import { prefersReducedMotion, Spring } from "svelte/motion";

  let ground: HTMLElement;
  /** It stops half a pixel from where it goes: nobody sees the rest of a light with no edge, which takes as long again. */
  const moved = new Spring({ x: 0, y: 0 }, { stiffness: 0.06, damping: 0.35, precision: 0.5 });

  /** Where it rests, as its classes say: a part of the width, at the top. */
  const REST = 0.7;

  function follow({ pointerType, clientX, clientY }: PointerEvent): void {
    if (pointerType === "touch" || prefersReducedMotion.current) return;
    const { left, top, width } = ground.getBoundingClientRect();
    moved.target = { x: clientX - left - width * REST, y: clientY - top };
  }
</script>

<svelte:window onpointermove={follow} />

<div bind:this={ground} class="absolute inset-0 -z-1 overflow-clip rounded-panel" aria-hidden="true">
  <!-- Painted once, and then only moved. In full, and made faint as a whole: a faint colour has too few shades, and shows rings. -->
  <div
    class={[
      "absolute -top-105 left-7/10 -ml-105 size-210 opacity-7 will-change-transform",
      "bg-[radial-gradient(closest-side_in_srgb,oklch(from_var(--mark)_0.7_0.16_h),transparent)]",
      "transition-opacity duration-500 starting:opacity-0",
    ]}
    style:translate="{moved.current.x}px {moved.current.y}px"
  ></div>
</div>
