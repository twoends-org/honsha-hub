<!-- The mark of a project: its initial, tinted by its name. -->
<script lang="ts">
  interface Props {
    name: string;
    large?: boolean;
  }
  const { name, large = false }: Props = $props();

  const hue = $derived([...name].reduce((sum, sign) => (sum * 31 + (sign.codePointAt(0) ?? 0)) % 360, 7));
</script>

<span
  class={[
    "grid flex-none place-items-center bg-mark font-semibold text-on-mark",
    large ? "size-10 rounded-[10px]" : "size-4.5 rounded-[5px]",
  ]}
  style:--hue={hue}
  aria-hidden="true"
>
  <span class={large ? "text-lg" : "text-[10px]"}>{[...name][0]?.toUpperCase()}</span>
</span>
