<!-- The head of the page of a project, which the overview sums up, or of the home, which stands beside it: where it is, its mark or icon, and its name. -->
<script lang="ts">
  import type { Component } from "svelte";
  import type { SvelteHTMLElements } from "svelte/elements";
  import { resolve } from "$app/paths";
  import ChevronRight from "~icons/lucide/chevron-right";
  import Mark from "./Mark.svelte";

  interface OfHome {
    home: string;
    icon: Component<SvelteHTMLElements["svg"]>;
    /** What it is, for who does not know the word. */
    about: string;
  }
  const head: { project: string } | OfHome = $props();

  const title = $derived("project" in head ? head.project : head.home);
</script>

<svelte:head><title>{title} · Honsha</title></svelte:head>

<nav aria-label="Where this page is" class="border-b border-line-soft px-4 wide:px-5">
  <ol class="flex h-12 items-center gap-2">
    {#if "project" in head}
      <li class="flex items-center gap-2">
        <a href={resolve("/")} class="-ml-2 quiet py-1 text-muted">Overview</a>
        <ChevronRight class="size-3.5 flex-none text-muted" />
      </li>
    {/if}
    <li class="flex min-w-0 items-center gap-2" aria-current="page">
      {#if "project" in head}<Mark name={head.project} />{:else}<head.icon class="size-4 flex-none" />{/if}
      <span class="truncate font-medium text-strong">{title}</span>
    </li>
  </ol>
</nav>
<div class="mx-auto max-w-270 px-4 pt-6 pb-8 wide:px-10 wide:pt-11 wide:pb-14">
  {#if "project" in head}
    <Mark name={head.project} large />
  {:else}
    <span class="grid size-10 place-items-center rounded-[10px] bg-picked text-strong">
      <head.icon class="size-5" />
    </span>
  {/if}
  <h1 class="mt-4">{title}</h1>
  {#if "about" in head}<p class="mt-2 text-muted">{head.about}</p>{/if}
</div>
