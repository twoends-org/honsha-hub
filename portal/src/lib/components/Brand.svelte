<!-- The name of the portal with its sign, a placeholder until it has a mark of its own. `static/favicon.svg` holds the same sign. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { Tips } from "#lib/tips.svelte.ts";
  import { isFolded } from "#lib/fold.ts";

  const { tips }: { tips: Tips } = $props();
</script>

<!-- A shine passes over the sign as it is pointed at. It has one colour: a gradient would hold the first painting up. -->
<a
  href={resolve("/")}
  class="group flex h-10 items-center gap-2.25 rounded-full px-2.75 text-sm font-semibold text-strong wide:h-8 wide:rounded-xl wide:px-1.25"
  {@attach tips.of(() => (isFolded() ? { words: "Honsha", side: "right" } : null))}
>
  <span
    class={[
      "relative grid size-5.5 flex-none place-items-center overflow-clip rounded-md bg-ink text-on-ink",
      "transition-transform duration-200 ease-out group-active:scale-90 motion-reduce:transition-none",
      "after:absolute after:-inset-y-1.5 after:-left-3 after:w-1.5 after:rotate-15 after:bg-on-ink/30",
      "motion-safe:group-hover:after:translate-x-11 motion-safe:group-hover:after:transition-transform",
      "motion-safe:group-hover:after:duration-700 motion-safe:group-hover:after:ease-out",
    ]}
  >
    <svg class="size-5" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 6.2h11M6 9.6h8M7.2 6.2v8.3M12.8 6.2v8.3"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
      />
    </svg>
  </span>
  <span class="whitespace-nowrap transition-opacity duration-150 motion-reduce:transition-none folded:opacity-0">
    Honsha
  </span>
</a>
