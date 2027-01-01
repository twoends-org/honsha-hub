<!--
  What Safari colours its bars by, at both edges of the window. An open dialog holds them too: it makes inert all that lies under
  it, and Safari passes over that.
-->
<div class="tint top-1" data-tints="top" aria-hidden="true"></div>
<div class="tint bottom-0.75" data-tints="bottom" aria-hidden="true"></div>

<style>
  /*
   * Safari gives its bars the colour of what is fixed at the edge of the window, and reads no `theme-color`. With nothing there
   * it takes the ground's as the page loads, and keeps it though light turns into dark. So there are these two, which are seen
   * by it alone: the mask hides them. Their place and size are those that it is known to take.
   */
  .tint {
    position: fixed;
    z-index: 10;
    left: 5%;
    right: 5%;
    height: 12px;
    background: var(--color-ground);
    mask-image: linear-gradient(transparent, transparent);
    pointer-events: none;
    transition: background-color 0.18s ease-in-out;
  }
  /* Safari looks at them again only once the circle of the theme has passed: begun before, the fade would be seen as a jump. */
  :global(:root:active-view-transition-type(theme)) .tint {
    transition-delay: var(--theme-takes);
  }
  @media (prefers-reduced-motion: reduce) {
    .tint {
      transition: none;
    }
  }
</style>
