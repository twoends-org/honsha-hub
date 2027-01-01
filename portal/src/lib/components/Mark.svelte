<!-- The mark of a project: its initial, in its colour. `Slab.svelte` is the large one. -->
<script lang="ts">
  import { initialOf, type Project } from "#lib/project.ts";

  const { name, colour }: Pick<Project, "name" | "colour"> = $props();
</script>

<span
  class={[
    "relative grid size-5 flex-none place-items-center rounded-md text-[10.5px] leading-none font-semibold text-on-mark bg-mark",
    "after:absolute after:inset-0 after:rounded-md after:opacity-0 after:shadow-glow after:transition-opacity after:duration-220",
    "group-hover:after:opacity-100",
  ]}
  data-colour={colour}
  aria-hidden="true"
>
  {initialOf(name)}
</span>
