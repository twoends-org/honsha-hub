<!-- The mark of a project over its title: a solid in its colour, which leans towards a pointer that is near. -->
<script lang="ts">
  import { leans } from "#lib/lean.svelte.ts";
  import { initialOf, type Project } from "#lib/project.ts";

  const { name, colour }: Pick<Project, "name" | "colour"> = $props();
</script>

<div class="solid" data-colour={colour} aria-hidden="true" {@attach leans}>
  <div>
    {#each { length: 8 }, at}<span class="layer" style:--at={at}></span>{/each}
    <span class="face text-on-mark bg-mark">{initialOf(name)}</span>
  </div>
</div>

<style>
  .layer,
  .face {
    position: absolute;
    inset: 0;
    border-radius: 25px;
  }

  /* One behind the other, 2 pixels apart, darker the further back: together they are its side. */
  .layer {
    background: color-mix(in oklab, var(--mark-deep), black calc(14% - var(--at) * 2%));
    transform: translateZ(calc(var(--at) * 2px - 16px));
  }
  .layer:first-child {
    box-shadow: 0 26px 36px -10px color-mix(in oklab, var(--mark) 60%, transparent);
  }

  .face {
    display: grid;
    place-items: center;
    font-size: 40px;
    font-weight: 600;
    letter-spacing: -0.04em;
    /* A line around it, and a light at its upper edge, that leaves the initial readable. */
    box-shadow:
      inset 0 0 0 1px rgb(255 255 255 / 0.26),
      inset 0 4px 4px -4px rgb(255 255 255 / 0.45);
  }
</style>
