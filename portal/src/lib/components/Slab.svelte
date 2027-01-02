<!-- The mark of a project over its title: a solid in its colour, which leans towards a pointer that is near. -->
<script lang="ts">
  import { initialOf, type Project } from "#lib/project.ts";
  import Solid from "./Solid.svelte";

  const { name, colour }: Pick<Project, "name" | "colour"> = $props();
</script>

<Solid {colour}>
  <!-- One behind the other, half a step of Tailwind's apart, darker the further back: together they are its side. -->
  {#each { length: 8 }, at}
    <span
      class="absolute inset-0 rounded-3xl first:shadow-[0_26px_36px_-10px] first:shadow-(color:--mark)/60"
      style:background="color-mix(in oklab, var(--mark-deep), black {14 - at * 2}%)"
      style:translate="0 0 calc(var(--spacing) * {at / 2 - 4})"
    ></span>
  {/each}
  <!-- A line around it, and a light at its upper edge, that leaves the initial readable. -->
  <span
    class={[
      "absolute inset-0 grid place-items-center rounded-3xl text-4xl font-semibold tracking-tighter text-on-mark bg-mark",
      "inset-shadow-[0_4px_4px_-4px] inset-ring inset-shadow-on-mark/45 inset-ring-on-mark/25",
    ]}
  >
    {initialOf(name)}
  </span>
</Solid>
