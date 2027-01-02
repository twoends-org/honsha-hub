<!-- Folds the menu at the side to its icons, and opens it. -->
<script lang="ts">
  import PanelLeft from "~icons/lucide/panel-left";
  import { fold, isFolded, keyOfFold } from "#lib/fold.ts";
  import type { Said, Tips } from "#lib/tips.svelte.ts";
  import RoundButton from "../RoundButton.svelte";

  const { tips }: { tips: Tips } = $props();

  const says = (): Said => ({
    words: isFolded() ? "Open the menu" : "Fold the menu",
    keys: keyOfFold(),
    side: isFolded() ? "right" : "above",
  });
</script>

<RoundButton label="Fold or open the menu" onclick={fold} {@attach tips.of(says)}>
  <PanelLeft class="size-4" />
</RoundButton>
