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
    "grid place-items-center rounded-full bg-control shadow-control hover:text-strong",
    large ? "size-9" : "size-7",
  ]}
  aria-label={label}
  {...rest}
>
  {@render children?.()}
</button>
