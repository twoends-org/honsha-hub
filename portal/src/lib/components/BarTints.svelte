<!--
  What Safari colours its bars by, at both edges of the window. An open dialog holds them too: it makes inert all that lies under
  it, and Safari passes over that.
-->
{#each ["top-1", "bottom-0.75"] as edge (edge)}
  <div
    class={[
      "tint pointer-events-none fixed inset-x-[5%] z-10 h-3 bg-ground",
      "transition-colors duration-150 motion-reduce:transition-none",
      edge,
    ]}
    aria-hidden="true"
  ></div>
{/each}

<style>
  /*
   * Safari reads no `theme-color`, and with nothing fixed there it keeps the colour that the ground had as the page loaded.
   * The mask hides them from everybody else, and their place and size are those that it is known to take.
   */
  .tint {
    mask-image: linear-gradient(transparent, transparent);
  }
  /* Safari looks at them again only once the circle of the theme has passed: begun before, the fade would be seen as a jump. */
  :global(:root:active-view-transition-type(theme)) .tint {
    transition-delay: var(--theme-takes);
  }
</style>
