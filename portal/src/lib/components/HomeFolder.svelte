<!-- The folder of the home over its title. It leans towards a pointer that is near, and opens as it comes to it. -->
<script lang="ts">
  import GitBranch from "~icons/lucide/git-branch";
  import Solid from "./Solid.svelte";

  /** From the back: in Tailwind's steps how far to the front each is, and where it goes as the folder opens; in degrees how it lies. */
  const SHEETS = [
    { depth: 0.75, turned: 0, aside: 0, up: -3 },
    { depth: 1.5, turned: 2.5, aside: 2.75, up: -3.25 },
    { depth: 2.25, turned: -2.5, aside: -2.75, up: -2.75 },
  ];
  const MOVES = "transition-transform duration-300 ease-in-out";
</script>

<Solid>
  <span
    class={[
      "absolute inset-x-0 top-3.5 bottom-1 rounded-xl bg-[oklch(0.5_0.14_275)] shadow-[0_24px_30px_-12px_oklch(0.5_0.17_275/0.5)]",
      "bg-[radial-gradient(90%_110%_at_10%_0_in_srgb,oklch(0.7_0.13_265),transparent_65%),radial-gradient(90%_110%_at_95%_20%_in_srgb,oklch(0.62_0.16_300),transparent_65%)]",
      "before:absolute before:-top-2 before:left-0 before:h-5.5 before:w-10.5 before:rounded-t-lg before:bg-[oklch(0.66_0.13_267)]",
    ]}
  ></span>
  {#each SHEETS as { depth, turned, aside, up } (depth)}
    <!-- With two lines of what is written on it. -->
    <span
      class={[
        "absolute inset-x-2.5 top-2.5 bottom-4.5 rounded-lg bg-on-mark [--step:calc(var(--open)*var(--spacing))]",
        "shadow-[0_0_0_0.5px_rgb(12_14_20/0.2),0_3px_8px_-2px_rgb(12_14_20/0.3)]",
        "before:absolute before:top-2 before:left-2 before:h-1 before:w-6.5 before:bg-[rgb(12_14_20/0.18)]",
        "after:absolute after:top-4 after:left-2 after:h-1 after:w-10.5 after:bg-[rgb(12_14_20/0.1)]",
        MOVES,
      ]}
      style:translate="calc(var(--step) * {aside}) calc(var(--step) * {up}) calc(var(--spacing) * {depth})"
      style:rotate="calc({turned}deg * (1 + var(--open) * 2.6))"
    ></span>
  {/each}
  <span
    class={[
      "absolute -inset-x-px top-8 bottom-0.5 grid origin-bottom translate-z-3.5 rotate-x-[calc(var(--open)*-24deg)] place-items-center",
      "rounded-xl text-on-mark inset-ring inset-ring-on-mark/30",
      "bg-radial-[160%_130%_at_50%_0_in_srgb] from-[oklch(0.66_0.14_272/0.86)] to-[oklch(0.53_0.17_280/0.94)]",
      MOVES,
    ]}
  >
    <GitBranch class="size-8" />
  </span>
</Solid>
