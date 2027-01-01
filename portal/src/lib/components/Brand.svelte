<!-- The name of the portal with its sign, a placeholder until it has a mark of its own. `static/favicon.svg` holds the same sign. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { Tips } from "#lib/tips.svelte.ts";
  import { isFolded } from "#lib/fold.ts";

  const { tips }: { tips: Tips } = $props();
</script>

<a
  href={resolve("/")}
  class="group flex h-10 items-center gap-2.25 rounded-[20px] px-2.75 text-[15px] font-semibold text-strong wide:h-8 wide:rounded-[11px] wide:px-1.25 wide:text-sm"
  {@attach tips.of(() => (isFolded() ? { words: "Honsha", side: "right" } : null))}
>
  <span
    class={[
      "seal relative grid size-5.5 flex-none place-items-center overflow-clip rounded-[7px] bg-ink text-on-ink",
      "transition-[scale] duration-200 ease-out group-active:scale-90 motion-reduce:transition-none",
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

<style>
  /* A shine passes over the sign as it is pointed at. It has one colour: a gradient would hold the first painting up. */
  .seal::after {
    content: "";
    position: absolute;
    inset: -6px auto -6px -12px;
    width: 6px;
    background: light-dark(rgb(255 255 255 / 0.4), rgb(0 0 0 / 0.2));
    transform: rotate(15deg);
  }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    a:hover .seal::after {
      transform: translateX(44px) rotate(15deg);
      transition: transform 0.7s var(--ease-out);
    }
  }
</style>
