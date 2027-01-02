<!--
  The mark of a project: its initial, in its colour. `Slab.svelte` is the large one, whose glow this has while its entry is
  pointed at. Until then it is hidden, and not only clear: a clear one would be drawn all the same.
-->
<script lang="ts">
  import { initialOf, type Project } from "#lib/project.ts";

  const { name, colour }: Pick<Project, "name" | "colour"> = $props();
</script>

<span
  class={[
    "mark relative grid size-5 flex-none place-items-center rounded-md text-xs leading-none font-semibold text-on-mark bg-mark",
    "after:invisible after:absolute after:inset-0 after:rounded-md after:opacity-0 after:shadow-mark",
    "after:transition-[opacity,visibility] after:duration-200 motion-reduce:after:transition-none",
    "in-data-pointed:after:visible in-data-pointed:after:opacity-100",
  ]}
  data-colour={colour}
  aria-hidden="true"
>
  {initialOf(name)}
</span>
