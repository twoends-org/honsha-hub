<!--
  What Safari colours its bars by, at both edges of the window. An open dialog holds them too: it makes inert all that lies under
  it, and Safari passes over that.

  Safari reads no `theme-color`, and with nothing fixed there it keeps the colour that the ground had as the page loaded. The mask
  hides them from everybody else, and their place and size are those that it is known to take. `transitions.css` says when they fade.
-->
{#each ["top-1", "bottom-0.75"] as edge (edge)}
  <div
    class={[
      "tint pointer-events-none fixed inset-x-[5%] z-10 h-3 bg-ground mask-[linear-gradient(transparent,transparent)]",
      "transition-colors duration-150",
      edge,
    ]}
    aria-hidden="true"
  ></div>
{/each}
