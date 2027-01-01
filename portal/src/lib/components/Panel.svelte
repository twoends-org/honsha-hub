<!-- The panel that each page stands in. A page that is chosen by a link is uncovered by a wave from where it was chosen. -->
<script lang="ts">
  import { onMount, type Snippet, tick } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { onNavigate } from "$app/navigation";
  import { hueOf } from "#lib/project.ts";
  import { chosenAt, waveIn } from "#lib/wave.ts";

  interface Props {
    children: Snippet;
  }
  const { children }: Props = $props();

  /** Of a page that is no project's. */
  const PLAIN_HUE = 265;

  let panel: HTMLElement;
  let wave = $state.raw<{ hue: number } | null>(null);
  let edgeIsThere = $state(false);

  // The browser takes a tenth of a second to paint the edge the first time. So it does that once the page is on the screen,
  // where nobody waits for it: with the page it would come that much later, and at the first wave it would stop that one.
  onMount(() => {
    const later = setTimeout(() => (edgeIsThere = true), 200);
    return () => clearTimeout(later);
  });

  /** Another page may have been chosen meanwhile, and its wave stays. */
  async function takeAway(ended: typeof wave, finished: Promise<unknown>): Promise<void> {
    await finished;
    if (wave === ended) wave = null;
  }

  onNavigate((navigation) => {
    const { from, to, type } = navigation;
    if (type !== "link" || from?.url.pathname === to?.url.pathname) return;
    if (prefersReducedMotion.current || !("startViewTransition" in document)) return;
    const chosen = chosenAt(navigation.event);
    const name = to?.params?.name;
    const opening = { hue: name === undefined ? PLAIN_HUE : hueOf(name) };

    return new Promise((resolve) => {
      const { finished } = document.startViewTransition(async () => {
        resolve();
        // One that another choice cut short fails, and that choice opens a wave of its own.
        await Promise.allSettled([navigation.complete]);
        const { left, top, right, bottom } = panel.getBoundingClientRect();
        const { x, y, reach } = waveIn({ left, top, right, bottom: Math.min(bottom, innerHeight) }, chosen);
        const { style } = document.documentElement;
        style.setProperty("--wave-x", `${x}px`);
        style.setProperty("--wave-y", `${y}px`);
        style.setProperty("--wave-reach", String(reach));
        wave = opening;
        await tick();
      });
      void takeAway(opening, finished);
    });
  });
</script>

<div class="relative isolate">
  <main
    bind:this={panel}
    id="content"
    tabindex="-1"
    class="min-h-[calc(100dvh-3.75rem)] rounded-xl border border-line bg-panel wide:min-h-[calc(100dvh-1rem)]"
  >
    {@render children()}
  </main>
  <div class="edge absolute inset-0 -z-1 overflow-clip rounded-xl" aria-hidden="true">
    {#if edgeIsThere || wave !== null}
      {#key wave}<span class={{ spreads: wave !== null }} style:--hue={wave?.hue ?? PLAIN_HUE}></span>{/key}
    {/if}
  </div>
</div>

<style>
  /* The browser draws the panel alone twice, as it was and as it is, and the edge of the wave over it: all else stays alive. */
  :global(:root) {
    view-transition-name: none;
  }
  main {
    view-transition-name: panel;
  }
  .edge {
    view-transition-name: edge;
  }
  :global(::view-transition-group(edge)) {
    z-index: 1;
  }
  :global(::view-transition-old(edge)) {
    display: none;
  }
  :global(::view-transition) {
    pointer-events: none;
  }
  :global(::view-transition-group(panel)),
  :global(::view-transition-group(edge)),
  :global(::view-transition-old(panel)),
  :global(::view-transition-new(edge)) {
    animation: none;
  }
  :global(::view-transition-old(panel)),
  :global(::view-transition-new(panel)) {
    mix-blend-mode: normal;
  }
  :global(::view-transition-new(panel)) {
    animation: uncover 0.62s cubic-bezier(0.3, 0.1, 0.2, 1) both;
  }
  @keyframes -global-uncover {
    from {
      clip-path: circle(0 at var(--wave-x) var(--wave-y));
    }
    to {
      clip-path: circle(calc(var(--wave-reach) * 1px) at var(--wave-x) var(--wave-y));
    }
  }

  /*
   * Painted once, 320 pixels from its middle to its end, and then only made larger. It stands behind the panel, which hides it
   * at rest, away from its round corners: the browser draws it over the panel while the wave passes.
   */
  .edge span {
    position: absolute;
    left: 0;
    top: 0;
    width: 640px;
    height: 640px;
    border-radius: 50%;
    background: conic-gradient(
      oklch(0.7 0.2 var(--hue)),
      oklch(0.74 0.17 calc(var(--hue) + 40)),
      oklch(0.78 0.13 calc(var(--hue) + 90)),
      oklch(0.72 0.19 calc(var(--hue) - 35)),
      oklch(0.7 0.2 var(--hue))
    );
    mask: radial-gradient(closest-side, transparent 86%, #000 96%, transparent);
    will-change: transform, opacity;
  }
  .edge .spreads {
    left: calc(var(--wave-x) - 320px);
    top: calc(var(--wave-y) - 320px);
    animation:
      spread 0.62s cubic-bezier(0.3, 0.1, 0.2, 1) both,
      fade 0.62s both;
  }
  @keyframes spread {
    from {
      transform: scale(0);
    }
    to {
      transform: scale(calc(var(--wave-reach) / 320));
    }
  }
  /* It is half way across after a third of its time. From there on it goes as it slows down, and is gone before it stops. */
  @keyframes fade {
    from {
      opacity: 1;
    }
    32% {
      opacity: 0.85;
      animation-timing-function: cubic-bezier(0.17, 0.52, 0.42, 1);
    }
    to {
      opacity: 0;
    }
  }
</style>
