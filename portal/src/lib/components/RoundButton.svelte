<!-- A round button that shows an icon alone, and says in words what it does. -->
<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";

  interface Props extends Pick<HTMLButtonAttributes, "aria-haspopup" | "children" | "onclick" | "title"> {
    /** For a screen reader. */
    label: string;
    large?: boolean;
  }
  const { label, large = false, children, ...rest }: Props = $props();
</script>

<button
  type="button"
  class={[
    "grid touch-manipulation place-items-center rounded-full bg-control shadow-control",
    "transition-[scale,color,background-color,box-shadow] duration-220 ease-out motion-reduce:transition-none",
    "hover:bg-control-over hover:text-strong hover:shadow-control-over",
    "active:scale-90 active:bg-control-pressed active:shadow-control-pressed active:duration-50",
    large ? "size-9" : "size-7.5",
  ]}
  aria-label={label}
  {...rest}
>
  {@render children?.()}
</button>
