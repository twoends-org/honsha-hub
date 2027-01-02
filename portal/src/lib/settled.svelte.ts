import { onMount } from "svelte";

/**
 * Turns true a moment after the page is on the screen, where nobody waits for it any more: for what a browser takes long to
 * get ready the first time. With the page it would make this come later, and as it is used it would make that stop.
 */
export function settled(): { readonly current: boolean } {
  let current = $state(false);
  onMount(() => {
    const later = setTimeout(() => (current = true), 200);
    return () => clearTimeout(later);
  });
  return {
    get current() {
      return current;
    },
  };
}
