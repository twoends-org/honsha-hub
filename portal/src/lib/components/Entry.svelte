<!-- An entry of the menu: a project with its mark, or another page with an icon, and how what it leads to stands. -->
<script lang="ts">
  import type { Component } from "svelte";
  import type { SvelteHTMLElements } from "svelte/elements";
  import { resolve } from "$app/paths";
  import type { Standing } from "#lib/project.ts";
  import Mark from "./Mark.svelte";
  import Sign from "./Sign.svelte";

  interface Shared {
    open: boolean;
    /** Null where what it leads to has none. */
    standing: Standing | null;
  }
  interface ToProject extends Shared {
    project: string;
  }
  interface ToPage extends Shared {
    page: "/" | "/home";
    label: string;
    icon: Component<SvelteHTMLElements["svg"]>;
  }
  const entry: ToProject | ToPage = $props();
</script>

<li>
  <a
    href={"project" in entry ? resolve("/projects/[name]", { name: entry.project }) : resolve(entry.page)}
    class="flex h-10 items-center gap-2.5 quiet wide:h-7.5"
    aria-current={entry.open ? "page" : undefined}
  >
    {#if "project" in entry}<Mark name={entry.project} />{:else}<entry.icon class="mx-px size-4 flex-none" />{/if}
    <span class="min-w-0 flex-1 truncate">{"project" in entry ? entry.project : entry.label}</span>
    {#if entry.standing !== null && entry.standing !== "good"}<Sign standing={entry.standing} />{/if}
  </a>
</li>
