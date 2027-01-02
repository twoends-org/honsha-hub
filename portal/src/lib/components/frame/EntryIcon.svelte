<!-- The icon of an entry: the mark of a project, and one of the library for what is no project's. -->
<script lang="ts">
  import type { Entry } from "#lib/entries.ts";
  import Mark from "../Mark.svelte";

  const { icon: Icon }: Pick<Entry, "icon"> = $props();
</script>

<span class="grid size-5 flex-none place-items-center">
  {#if "colour" in Icon}<Mark {...Icon} />{:else}<Icon class="size-4" />{/if}
</span>
