<!-- What stands over a title, with a depth. `lean.svelte.ts` says how far it leans, and whether the pointer came to it. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { leans } from "#lib/lean.svelte.ts";
  import type { Colour } from "#lib/project.ts";

  const { colour, children }: { colour?: Colour; children: Snippet } = $props();
</script>

<!-- A finger on it turns it, and neither scrolls the page nor picks its letter. -->
<div
  class="relative mt-1 mb-7.5 size-23 touch-none select-none [--lean-x:0] [--lean-y:0] [--open:0] perspective-normal"
  data-colour={colour}
  aria-hidden="true"
  {@attach leans}
>
  <div
    class={[
      "absolute inset-0 will-change-transform transform-3d",
      "rotate-x-[calc(var(--lean-y)*1deg)] rotate-y-[calc(var(--lean-x)*1deg)]",
    ]}
  >
    {@render children()}
  </div>
</div>
