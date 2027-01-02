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
      <!--
        Painted once, 320 pixels from its middle to its end, and then only made larger. It stands behind the panel, which hides it at
        rest, away from its round corners: the browser draws it over the panel while the wave passes. It has the three colours of the
        mark alone, and three times around: less than half of it is on the window at once.
      -->
      {#key wave}
        <span
          class={[
            "absolute size-[calc(2*var(--half))] rounded-full will-change-[scale,opacity] [--half:320px]",
            "bg-[repeating-conic-gradient(in_srgb,var(--mark)_0deg_15deg,var(--mark-beside)_45deg_60deg,var(--mark-deep)_90deg,var(--mark)_120deg)]",
            "mask-[radial-gradient(closest-side,transparent_86%,#000_96%,transparent)]",
            wave === null
              ? "top-0 left-0"
              : "top-(--wave-y) left-(--wave-x) -mt-(--half) -ml-(--half) scale-[calc(var(--spread)*var(--wave-reach)/320)] animate-wave",
          ]}
        ></span>
      {/key}
    {/if}
  </div>
</div>
