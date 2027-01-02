<!-- The mark of a project: its initial, in its colour. `Slab.svelte` is the large one. -->
<script lang="ts">
  import { initialOf, type Project } from "#lib/project.ts";

  const { name, colour }: Pick<Project, "name" | "colour"> = $props();
</script>

<span
  class="mark relative grid size-5 flex-none place-items-center rounded-md text-[10.5px] leading-none font-semibold text-on-mark bg-mark"
  data-colour={colour}
  aria-hidden="true"
>
  {initialOf(name)}
</span>

<style>
  /* The glow that the large one has under it. `Menu.svelte` says when it is seen: hidden, it holds no painting up. */
  .mark::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: 0 4px 9px -1px color-mix(in oklab, var(--mark) 75%, transparent);
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.22s,
      visibility 0.22s;
  }
  @media (prefers-reduced-motion: reduce) {
    .mark::after {
      transition: none;
    }
  }
</style>
