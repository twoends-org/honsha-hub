<!-- How a project stands, by an icon and a colour, with its words for who does not see it. In order it has none. -->
<script lang="ts">
  import CircleQuestionMark from "~icons/lucide/circle-question-mark";
  import Clock from "~icons/lucide/clock";
  import Triangle from "~icons/lucide/triangle-exclamation-point";
  import type { Standing } from "#lib/project.ts";

  const SIGNS = {
    grave: { Icon: Triangle, colour: "text-grave", words: "Needs attention" },
    due: { Icon: Clock, colour: "text-due", words: "Something is due" },
    unknown: { Icon: CircleQuestionMark, colour: "text-unknown", words: "Not known" },
  };
  const { standing }: { standing: Exclude<Standing, "good"> } = $props();

  const { Icon, colour, words } = $derived(SIGNS[standing]);
</script>

<Icon class={["size-3.5 flex-none", colour]} />
<span class="sr-only">{words}</span>
