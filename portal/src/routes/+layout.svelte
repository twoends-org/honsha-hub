<script lang="ts">
  import "../app.css";
  import { asset } from "$app/paths";
  import { page } from "$app/state";
  import Frame from "#lib/components/Frame.svelte";
  import type { LayoutProps } from "./$types";

  const { children, data }: LayoutProps = $props();
</script>

<svelte:head><link rel="icon" type="image/svg+xml" href={asset("favicon.svg")} /></svelte:head>

<Frame followed={data.followed} open={{ route: page.route.id, project: page.params.name }}>{@render children()}</Frame>
