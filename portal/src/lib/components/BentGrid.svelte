<!-- A grid behind what a page says, which bends towards the pointer, or the finger, and is drawn again only as it moves. -->
<script lang="ts">
  import { prefersReducedMotion, Spring } from "svelte/motion";
  import { devicePixelRatio, innerHeight } from "svelte/reactivity/window";

  /** In pixels: from one line to the next, and from one point of a line to the next. */
  const CELL = 32;
  const STEP = 8;
  /** How far past the edges it is drawn, where a line that bends would leave them empty: to half a cell, so that none lies on the top or the left. */
  const PAST = 4.5 * CELL;
  /** What a point goes of its way to the pointer, at the most; and how fast this grows less away from it. */
  const MOST = 0.62;
  const WIDE = 16_000;
  /** In pixels: from there on it is less than any eye sees. */
  const REACH = 340;
  const MOVES = { stiffness: 0.13, damping: 0.8 };

  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let height = $state(0);
  const middle = new Spring({ x: 0, y: 0 }, MOVES);
  /** From 0, where it is straight, to 1. */
  const pull = new Spring(0, MOVES);

  function follow({ clientX, clientY, target }: PointerEvent): void {
    // Not what lies over the page, as the menu does.
    const isOver = target instanceof Node && canvas.closest("main")?.contains(target);
    if (!isOver || prefersReducedMotion.current) {
      rest();
      return;
    }
    const { left, top } = canvas.getBoundingClientRect();
    void middle.set({ x: clientX - left, y: clientY - top }, { instant: pull.current === 0 });
    pull.target = 1;
  }
  function rest(): void {
    pull.target = 0;
  }

  // Where there is nothing to scroll to, a finger that moves on the page is the grid's. Two of them still enlarge the page.
  $effect(() => {
    const page = canvas.closest("main")?.style;
    // How tall the page is, is no state: the grid, which is as tall as the panel, says when to look at it again.
    const fits = height > 0 && document.body.offsetHeight <= (innerHeight.current ?? 0);
    page?.setProperty("touch-action", fits ? "pinch-zoom" : "");
    return () => page?.removeProperty("touch-action");
  });

  /** Point by point only near the pointer: the rest of a line is straight. */
  function draw(lines: CanvasRenderingContext2D, x: number, y: number, part: number): void {
    const bent = (right: number, down: number): [number, number] => {
      const [across, along] = [right - x, down - y];
      const by = part * MOST * Math.exp(-(across * across + along * along) / WIDE);
      return [right - across * by, down - along * by];
    };
    /** The points between the ends of a line of this length, which passes this far from the pointer, itself this far along it. */
    const between = (length: number, away: number, at: number): number[] => {
      if (part === 0 || Math.abs(away) > REACH) return [];
      const first = Math.ceil(Math.max(-PAST, at - REACH) / STEP);
      const last = Math.floor(Math.min(length + PAST, at + REACH) / STEP);
      return Array.from({ length: Math.max(0, last - first + 1) }, (_, one) => (first + one) * STEP);
    };
    lines.beginPath();
    for (let right = -PAST; right <= width + PAST; right += CELL) {
      lines.moveTo(...bent(right, -PAST));
      for (const down of between(height, right - x, y)) lines.lineTo(...bent(right, down));
      lines.lineTo(...bent(right, height + PAST));
    }
    for (let down = -PAST; down <= height + PAST; down += CELL) {
      lines.moveTo(...bent(-PAST, down));
      for (const right of between(width, down - y, x)) lines.lineTo(...bent(right, down));
      lines.lineTo(...bent(width + PAST, down));
    }
    lines.stroke();
  }

  $effect(() => {
    const lines = canvas.getContext("2d");
    const dots = devicePixelRatio.current ?? 1;
    const [across, down] = [Math.round(width * dots), Math.round(height * dots)];
    if (!lines || across === 0) return;
    // At each frame a new canvas would cost more than what is drawn on it.
    if (canvas.width !== across || canvas.height !== down) {
      canvas.width = across;
      canvas.height = down;
    }
    lines.setTransform(dots, 0, 0, dots, 0, 0);
    lines.clearRect(0, 0, width, height);
    // As clear on the light as on the dark.
    lines.strokeStyle = "rgb(128 128 128 / 0.26)";
    draw(lines, middle.current.x, middle.current.y, pull.current);
  });
</script>

<svelte:window onpointerdown={follow} onpointermove={follow} />
<svelte:body onpointerleave={rest} />

<canvas
  bind:this={canvas}
  bind:clientWidth={width}
  bind:clientHeight={height}
  class="absolute inset-0 -z-1 size-full rounded-panel md:top-12 md:h-[calc(100%-3rem)] md:rounded-t-none"
  aria-hidden="true"
></canvas>
