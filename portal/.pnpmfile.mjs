// What an app of SvelteKit adds to `pnpm-workspace.yaml`, which can extend no other file.
export const hooks = {
  updateConfig: (config) => ({
    ...config,
    // The names of these folders end up in the build: the default length is another on Windows than on Linux.
    virtualStoreDirMaxLength: 60,
    overrides: {
      ...config.overrides,
      // @tailwindcss/typography asks for 6.0.10 exactly, which has two known vulnerabilities (GHSA-67xj-gfww-g738,
      // GHSA-rj75-hqrm-r3gf).
      "postcss-selector-parser@<6.1.6": "^6.1.6",
    },
  }),
};
