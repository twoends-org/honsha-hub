<script lang="ts">
  import "../app.css";
  import latin from "@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2?url";
  import { asset } from "$app/paths";
  import { page } from "$app/state";
  import Frame from "#lib/components/frame/Frame.svelte";
  import type { LayoutProps } from "./$types";

  const { children, data }: LayoutProps = $props();
</script>

<svelte:head>
  <link rel="icon" type="image/svg+xml" href={asset("favicon.svg")} />
  <!-- The browser would ask for the letters of the page only once it read the styles. -->
  <link rel="preload" as="font" type="font/woff2" href={latin} crossorigin="anonymous" />
</svelte:head>

<Frame followed={data.followed} open={{ route: page.route.id, project: page.params.name }}>{@render children()}</Frame>
