<!-- The mark of a project: its initial, tinted by its name. The home has a house. -->
<script lang="ts">
  import House from "~icons/lucide/house";

  interface Props {
    /** Null is the home. */
    name: string | null;
    large?: boolean;
  }
  const { name, large = false }: Props = $props();

  const hue = $derived([...(name ?? "home")].reduce((sum, sign) => (sum * 31 + (sign.codePointAt(0) ?? 0)) % 360, 7));
</script>

<span
  class={[
    "grid flex-none place-items-center font-semibold",
    large ? "size-10 rounded-[10px]" : "size-4.5 rounded-[5px]",
  ]}
  style:--hue={hue}
  aria-hidden="true"
>
  {#if name === null}
    <House class="size-[58%]" />
  {:else}
    <span class={large ? "text-lg" : "text-[10px]"}>{[...name][0]?.toUpperCase()}</span>
  {/if}
</span>

<style>
  span[style] {
    color: light-dark(hsl(var(--hue) 50% 32%), hsl(var(--hue) 44% 72%));
    background: light-dark(hsl(var(--hue) 50% 36% / 0.1), hsl(var(--hue) 44% 70% / 0.15));
  }
</style>
