<!-- Turns light into dark and back. -->
<script lang="ts">
  import Moon from "~icons/lucide/moon";
  import Sun from "~icons/lucide/sun";
  import { cookieOf, themeIn, turned } from "#lib/theme.ts";
  import { canUncover, uncover } from "#lib/uncover.ts";
  import { middleOf } from "#lib/wave.ts";
  import RoundButton from "./RoundButton.svelte";

  function turn(): void {
    const { dataset } = document.documentElement;
    const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const chosen = turned(themeIn(dataset.theme), system);
    dataset.theme = chosen ?? "";
    document.cookie = cookieOf(chosen);
  }

  function turnFrom({ currentTarget }: { currentTarget: HTMLElement }): void {
    if (!canUncover()) {
      turn();
      return;
    }
    void uncover({
      what: "theme",
      from: middleOf(currentTarget.getBoundingClientRect()),
      over: () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight }),
      change: turn,
    });
  }
</script>

<RoundButton label="Change between light and dark" title="Light or dark" onclick={turnFrom}>
  <span
    class="grid *:col-start-1 *:row-start-1 *:size-4 *:transition *:duration-420 *:ease-out motion-reduce:*:transition-none"
  >
    <Sun class="dark:scale-30 dark:-rotate-60 dark:opacity-0" />
    <Moon class="scale-30 rotate-60 opacity-0 dark:scale-100 dark:rotate-0 dark:opacity-100" />
  </span>
</RoundButton>
