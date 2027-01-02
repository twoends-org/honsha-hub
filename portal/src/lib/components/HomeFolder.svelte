<!-- The folder of the home over its title. It leans towards a pointer that is near, and opens as it comes to it. -->
<script lang="ts">
  import GitBranch from "~icons/lucide/git-branch";
  import { leans } from "#lib/lean.svelte.ts";
</script>

<div class="solid" aria-hidden="true" {@attach leans}>
  <div>
    <span class="back"></span>
    <span class="sheet" style:--up="-12px"></span>
    <span class="sheet" style:--depth="6px" style:--turned="2.5deg" style:--aside="11px" style:--up="-13px"></span>
    <span class="sheet" style:--depth="9px" style:--turned="-2.5deg" style:--aside="-11px" style:--up="-11px"></span>
    <span class="front"><GitBranch class="size-8" /></span>
  </div>
</div>

<style>
  .back,
  .sheet,
  .front {
    position: absolute;
    transition: transform 0.34s cubic-bezier(0.3, 0, 0.1, 1);
  }

  .back {
    inset: 14px 0 4px;
    border-radius: 13px;
    background:
      radial-gradient(90% 110% at 10% 0 in srgb, oklch(0.7 0.13 265), transparent 65%),
      radial-gradient(90% 110% at 95% 20% in srgb, oklch(0.62 0.16 300), transparent 65%), oklch(0.5 0.14 275);
    box-shadow: 0 24px 30px -12px oklch(0.5 0.17 275 / 0.5);
  }
  .back::before {
    content: "";
    position: absolute;
    left: 0;
    top: -8px;
    width: 42px;
    height: 22px;
    border-radius: 9px 11px 0 0;
    background: oklch(0.66 0.13 267);
  }

  .sheet {
    inset: 10px 10px 18px;
    border-radius: 8px;
    background: white;
    box-shadow:
      0 0 0 0.5px rgb(12 14 20 / 0.2),
      0 3px 8px -2px rgb(12 14 20 / 0.3);
    transform: translateZ(var(--depth, 3px))
      translate(calc(var(--open) * var(--aside, 0px)), calc(var(--open) * var(--up)))
      rotate(calc(var(--turned, 0deg) * (1 + var(--open) * 2.6)));
  }

  /* Two lines of what is written on it. */
  .sheet::before,
  .sheet::after {
    content: "";
    position: absolute;
    left: 9px;
    top: 9px;
    width: 26px;
    height: 4px;
    background: rgb(12 14 20 / 0.18);
  }
  .sheet::after {
    top: 17px;
    width: 42px;
    background: rgb(12 14 20 / 0.1);
  }

  .front {
    inset: 32px -1px 2px;
    display: grid;
    place-items: center;
    border-radius: 13px;
    color: white;
    background: radial-gradient(160% 130% at 50% 0 in srgb, oklch(0.66 0.14 272 / 0.86), oklch(0.53 0.17 280 / 0.94));
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.32);
    transform: translateZ(14px) rotateX(calc(var(--open) * -24deg));
    transform-origin: 50% 100%;
  }
  @media (prefers-reduced-motion: reduce) {
    .back,
    .sheet,
    .front {
      transition: none;
    }
  }
</style>
