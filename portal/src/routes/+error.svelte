<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";

  const title = $derived(page.status === 404 ? "There is no such page" : "This page cannot be shown");
</script>

<svelte:head><title>{title} · Honsha</title></svelte:head>

<div class="px-4 pt-6 wide:px-7 wide:pt-10">
  <h1>{title}</h1>
  <p class="mt-2 wrap-anywhere">{page.error?.message}</p>
  <p class="mt-4">
    <a href={resolve("/")} class="link">Go to the overview</a>
  </p>
</div>
