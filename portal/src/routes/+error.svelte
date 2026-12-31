<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  const title = $derived(page.status === 404 ? "There is no such page" : "This page cannot be shown");
</script>

<svelte:head><title>{title} · Honsha</title></svelte:head>

<div class="px-4 pt-6 wide:px-7 wide:pt-10">
  <h1 class="text-[1.5625rem] leading-tight font-semibold tracking-tight text-strong">{title}</h1>
  <p class="mt-2 wrap-anywhere">{page.error?.message}</p>
  <p class="mt-4">
    <a href={resolve("/")} class="text-strong underline underline-offset-4">Go to the overview</a>
  </p>
</div>
