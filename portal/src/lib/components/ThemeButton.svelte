<!-- Turns light into dark and back. -->
<script lang="ts">
  import Contrast from "~icons/lucide/contrast";
  import { cookieOf, themeIn, turned } from "#lib/theme.ts";
  import RoundButton from "./RoundButton.svelte";

  function turn(): void {
    const { dataset } = document.documentElement;
    const system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    const chosen = turned(themeIn(dataset.theme), system);
    dataset.theme = chosen ?? "";
    document.cookie = cookieOf(chosen);
  }
</script>

<RoundButton label="Change between light and dark" title="Light or dark" onclick={turn}>
  <Contrast class="size-4 [&_path]:fill-current" />
</RoundButton>
