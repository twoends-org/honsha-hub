<!-- An icon of the library as the head of a page shows it: alone where the page says where it is, and in a square over the title. -->
<script lang="ts">
  import type { Component } from "svelte";
  import type { SvelteHTMLElements } from "svelte/elements";

  interface Props {
    icon: Component<SvelteHTMLElements["svg"]>;
    large: boolean;
  }
  const { icon: Icon, large }: Props = $props();
</script>

{#if large}
  <span class="grid size-10 place-items-center rounded-[10px] bg-picked text-strong"><Icon class="size-5" /></span>
{:else}
  <Icon class="size-4 flex-none" />
{/if}
