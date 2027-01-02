<!-- The panel that each page stands in. A page that is chosen by a link is uncovered by a wave from where it was chosen. -->
<script lang="ts">
  import { type Snippet, tick } from "svelte";
  import { onNavigate } from "$app/navigation";
  import type { Colour } from "#lib/project.ts";
  import { settled } from "#lib/settled.svelte.ts";
  import { canUncover, uncover } from "#lib/uncover.ts";
  import { chosenAt } from "#lib/wave.ts";
  import Light from "./Light.svelte";

  interface Props {
    /** Of the project that the page is of. */
    colour: Colour | undefined;
    children: Snippet;
  }
  const { colour, children }: Props = $props();

  let panel: HTMLElement;
  /** The wave that is passing: each is another one. */
  let wave = $state.raw<symbol | null>(null);
  const page = settled();

  onNavigate((navigation) => {
    const { from, to, type } = navigation;
    if (type !== "link" || from?.url.pathname === to?.url.pathname || !canUncover()) return;
    const chosen = chosenAt(navigation.event);

    return new Promise((resolve) => {
      void open(chosen, async () => {
        resolve();
        // One that another choice cut short fails, and that choice opens a wave of its own.
        await Promise.allSettled([navigation.complete]);
      });
    });
  });

  async function open(chosen: ReturnType<typeof chosenAt>, arrived: () => Promise<void>): Promise<void> {
    const passing = Symbol("wave");
    await uncover({
      what: "page",
      from: chosen,
      over: () => {
        const { left, top, right, bottom } = panel.getBoundingClientRect();
        return { left, top, right, bottom: Math.min(bottom, innerHeight) };
      },
      change: async () => {
        await arrived();
        wave = passing;
        await tick();
      },
    });
    // Another page may have been chosen meanwhile, and its wave stays.
    if (wave === passing) wave = null;
  }
</script>

<div class="relative isolate rounded-panel shadow-panel" data-colour={colour}>
  <main
    bind:this={panel}
    id="content"
    tabindex="-1"
    class="relative isolate min-h-[calc(100dvh-1rem)] rounded-panel bg-panel bg-grain"
  >
    {#if page.current}<Light />{/if}
    {@render children()}
  </main>
  <div class="edge absolute inset-0 -z-1 overflow-clip rounded-panel" aria-hidden="true">
    {#if page.current || wave !== null}
      {#key wave}<span class={{ spreads: wave !== null }}></span>{/key}
    {/if}
  </div>
</div>

<style>
  /* The browser draws the panel alone twice, as it was and as it is, and the edge of the wave over it: all else stays alive. */
  :global(:root:active-view-transition-type(page)) {
    view-transition-name: none;
    & main {
      view-transition-name: panel;
    }
    & .edge {
      view-transition-name: edge;
    }
  }
  :global(::view-transition-group(edge)) {
    z-index: 1;
  }
  :global(::view-transition-old(edge)) {
    display: none;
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
    /* The three of the mark alone, and three times around: less than half of it is on the window at once. */
    background: repeating-conic-gradient(
      in srgb,
      var(--mark) 0deg 15deg,
      var(--mark-beside) 45deg 60deg,
      var(--mark-deep) 90deg,
      var(--mark) 120deg
    );
    mask: radial-gradient(closest-side, transparent 86%, #000 96%, transparent);
    will-change: transform, opacity;
  }
  .edge .spreads {
    left: calc(var(--wave-x) - 320px);
    top: calc(var(--wave-y) - 320px);
    transform: scale(calc(var(--spread) * var(--wave-reach) / 320));
    animation:
      spread 0.62s cubic-bezier(0.3, 0.1, 0.2, 1) both,
      fade 0.62s both;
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
