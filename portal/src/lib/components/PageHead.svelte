<!-- The head of a page: where it is, its icon and its title. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import ChevronRight from "~icons/lucide/chevron-right";

  interface Props {
    title: string;
    /** Whether the overview sums up what the page is of. */
    underOverview: boolean;
    /** Large over the title, and small where the page says where it is. */
    icon: Snippet<[large: boolean]>;
    about?: string | undefined;
    children?: Snippet;
  }
  const { title, underOverview, icon, about, children }: Props = $props();
</script>

<svelte:head><title>{title} · Honsha</title></svelte:head>

<nav aria-label="Where this page is" class="border-b border-line-soft px-4 wide:px-5">
  <ol class="flex h-12 items-center gap-2">
    {#if underOverview}
      <li class="flex items-center gap-2">
        <a href={resolve("/")} class="-ml-2 quiet py-1 text-muted">Overview</a>
        <ChevronRight class="size-3.5 flex-none text-muted" />
      </li>
    {/if}
    <li class="flex min-w-0 items-center gap-2" aria-current="page">
      {@render icon(false)}
      <span class="truncate font-medium text-strong">{title}</span>
    </li>
  </ol>
</nav>
<div class="mx-auto max-w-270 px-4 pt-6 pb-24 wide:px-10 wide:pt-11 wide:pb-14">
  {@render icon(true)}
  <h1 class="mt-4">{title}</h1>
  {#if about}<p class="mt-2 wrap-anywhere text-muted">{about}</p>{/if}
  {@render children?.()}
</div>
