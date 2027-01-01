<!-- The mark of a project: its initial, tinted by its name. -->
<script lang="ts">
  import { hueOf } from "#lib/project.ts";

  interface Props {
    name: string;
    large?: boolean;
  }
  const { name, large = false }: Props = $props();
</script>

<span
  class={[
    "grid flex-none place-items-center bg-mark font-semibold text-on-mark",
    large ? "size-10 rounded-[10px]" : "size-4.5 rounded-[5px]",
  ]}
  style:--hue={hueOf(name)}
  aria-hidden="true"
>
  <span class={large ? "text-lg" : "text-[10px]"}>{[...name][0]?.toUpperCase()}</span>
</span>
