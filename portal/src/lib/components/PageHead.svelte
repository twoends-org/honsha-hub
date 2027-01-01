<!-- The head of a page: a line that says where it is, which a phone has in its pill, and its title. -->
<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import EntryIcon from "./EntryIcon.svelte";

  interface Props extends ComponentProps<typeof EntryIcon> {
    title: string;
    /** What stands large over the title. */
    figure?: Snippet;
    about?: string | undefined;
    children?: Snippet;
  }
  const { title, icon, figure, about, children }: Props = $props();
</script>

<svelte:head><title>{title} · Honsha</title></svelte:head>

<div class="where hidden h-12 items-center gap-2 border-b border-line-soft px-5 wide:flex" aria-hidden="true">
  <EntryIcon {icon} />
  <span class="truncate font-medium text-strong">{title}</span>
</div>
<div class="mx-auto max-w-270 px-4 pt-6 pb-24 wide:px-10 wide:pt-11 wide:pb-14">
  {@render figure?.()}
  <h1>{title}</h1>
  {#if about}<p class="mt-2 wrap-anywhere text-muted">{about}</p>{/if}
  {@render children?.()}
</div>
