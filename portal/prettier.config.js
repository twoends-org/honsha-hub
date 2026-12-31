import base from "./.prettierrc.json" with { type: "json" };

export default {
  ...base,
  plugins: ["prettier-plugin-svelte", "prettier-plugin-tailwindcss"],
  tailwindStylesheet: "./src/app.css",
  overrides: [{ files: "*.svelte", options: { parser: "svelte" } }],
};
