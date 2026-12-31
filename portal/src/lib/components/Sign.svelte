<!-- How a project stands, by a form and a colour, with its words for who does not see it. In order it has none. -->
<script lang="ts">
  import type { Standing } from "#lib/project.ts";

  const { standing }: { standing: Exclude<Standing, "good"> } = $props();
</script>

<svg class="size-3 flex-none" viewBox="0 0 16 16" fill="none" stroke-width="1.6" aria-hidden="true">
  {#if standing === "grave"}
    <path d="M8 1.6 14.4 8 8 14.4 1.6 8z" class="fill-grave" />
    <path d="M8 5v3.4M8 10.6v.1" class="stroke-panel" stroke-linecap="round" />
  {:else if standing === "due"}
    <circle cx="8" cy="8" r="5.7" class="stroke-due" />
    <path d="M8 4.6a3.4 3.4 0 0 1 0 6.8z" class="fill-due" />
  {:else}
    <circle cx="8" cy="8" r="5.7" class="stroke-unknown" stroke-dasharray="2.2 2.3" />
  {/if}
</svg>
<span class="sr-only">{standing === "unknown" ? "Not known" : "Needs attention"}</span>
