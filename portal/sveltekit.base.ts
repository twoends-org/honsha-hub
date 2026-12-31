// What `vite.config.ts` hands to its plugins, the same in each project of this baseline.

/** Runes in the project's own components; those of a package keep the mode that they were written in. */
export const compilerOptions = {
  runes: ({ filename }: { filename: string }): boolean | undefined =>
    filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
};

/** An icon is hidden from screen readers. One that says something alone is given `aria-hidden={undefined}` and a label. */
export const iconOptions = {
  compiler: "svelte" as const,
  iconCustomizer: (_set: string, _name: string, props: Record<string, string>): void => {
    props["aria-hidden"] = "true";
  },
};

/**
 * Svelte writes style attributes, hence their exception. `build.assetsInlineLimit` must be 0: else Vite writes small images and
 * fonts as addresses of `data:`, which are refused here.
 */
export const csp = {
  mode: "auto" as const,
  directives: {
    "default-src": ["none" as const],
    "script-src": ["self" as const],
    "style-src": ["self" as const],
    "style-src-attr": ["unsafe-inline" as const],
    "img-src": ["self" as const],
    "font-src": ["self" as const],
    "media-src": ["self" as const],
    "manifest-src": ["self" as const],
    "connect-src": ["self" as const],
    "base-uri": ["none" as const],
    "form-action": ["self" as const],
    "frame-ancestors": ["none" as const],
    "object-src": ["none" as const],
  },
};
