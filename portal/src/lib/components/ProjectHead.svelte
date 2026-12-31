<!-- The head of the page of a project, or of the home: the way back, its mark and its name. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import ChevronRight from "~icons/lucide/chevron-right";
  import Mark from "./Mark.svelte";

  /** Null is the home. */
  const { name }: { name: string | null } = $props();

  const title = $derived(name ?? "The home");
</script>

<svelte:head><title>{title} · Honsha</title></svelte:head>

<nav aria-label="Where this page is" class="border-b border-line-soft px-4 wide:px-5">
  <ol class="flex h-12 items-center gap-2">
    <li>
      <a href={resolve("/")} class="-ml-2 rounded-md px-2 py-1 text-muted hover:bg-hover hover:text-strong">Overview</a>
    </li>
    <li class="flex min-w-0 items-center gap-2" aria-current="page">
      <ChevronRight class="size-3.5 flex-none text-muted" />
      <Mark {name} />
      <span class="truncate font-medium text-strong">{title}</span>
    </li>
  </ol>
</nav>
<div class="mx-auto max-w-270 px-4 pt-6 pb-8 wide:px-10 wide:pt-11 wide:pb-14">
  <Mark {name} large />
  <h1 class="mt-4 text-[1.5625rem] leading-tight font-semibold tracking-tight wrap-anywhere text-strong">{title}</h1>
</div>
