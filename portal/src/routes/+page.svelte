<script lang="ts">
  import Box from "~icons/lucide/box";
  import PageHead from "#lib/components/PageHead.svelte";
  import PageIcon from "#lib/components/PageIcon.svelte";
</script>

{#snippet icon(large: boolean)}<PageIcon icon={Box} {large} />{/snippet}

<PageHead title="Overview" underOverview={false} {icon} />
