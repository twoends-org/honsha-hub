<!-- Turns light into dark and back. -->
<script lang="ts">
  import Moon from "~icons/lucide/moon";
  import Sun from "~icons/lucide/sun";
  import { isFolded } from "#lib/fold.ts";
  import { cookieOf } from "#lib/kept.ts";
  import { type Theme, THEME_COOKIE, themeIn, turned } from "#lib/theme.ts";
  import type { Said, Tips } from "#lib/tips.svelte.ts";
  import { canUncover, uncover } from "#lib/uncover.ts";
  import { middleOf } from "#lib/wave.ts";
  import RoundButton from "./RoundButton.svelte";

  const { tips }: { tips: Tips } = $props();

  const chosen = (): Theme | null => themeIn(document.documentElement.dataset.theme);
  const system = (): Theme => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

  const says = (): Said => ({
    words: (chosen() ?? system()) === "dark" ? "Switch to light" : "Switch to dark",
    side: isFolded() ? "right" : "above",
  });

  function turn(): void {
    const word = turned(chosen(), system()) ?? "";
    document.documentElement.dataset.theme = word;
    document.cookie = cookieOf(THEME_COOKIE, word);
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

<RoundButton label="Change between light and dark" onclick={turnFrom} {@attach tips.of(says)}>
  <span
    class="grid *:col-start-1 *:row-start-1 *:size-4 *:transition *:duration-400 *:ease-out motion-reduce:*:transition-none"
  >
    <Sun class="dark:scale-30 dark:-rotate-60 dark:opacity-0" />
    <Moon class="scale-30 rotate-60 opacity-0 dark:scale-100 dark:rotate-0 dark:opacity-100" />
  </span>
</RoundButton>
