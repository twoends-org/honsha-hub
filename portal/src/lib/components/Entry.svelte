<!-- An entry of the menu: a sign or a mark, its words, and how what it leads to stands. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Standing } from "#lib/project.ts";
  import Sign from "./Sign.svelte";

  interface Props {
    /** As `resolve()` gave it. */
    href: string;
    label: string;
    open: boolean;
    standing?: Standing;
    onchoose: (() => void) | undefined;
    children: Snippet;
  }
  const { href, label, open, standing = "good", onchoose, children }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the menu resolved it -->
<li>
  <a
    {href}
    class={[
      "flex h-10 items-center gap-2.5 rounded-lg px-2 no-underline hover:text-strong wide:h-7.5",
      open ? "bg-picked font-medium text-strong" : "text-text hover:bg-hover",
    ]}
    aria-current={open ? "page" : undefined}
    onclick={onchoose}
  >
    {@render children()}
    <span class="min-w-0 flex-1 truncate">{label}</span>
    {#if standing !== "good"}<Sign {standing} />{/if}
  </a>
</li>
