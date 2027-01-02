import parser from "@typescript-eslint/parser";
import tailwind from "eslint-plugin-better-tailwindcss";
import svelte from "eslint-plugin-svelte";

// Oxlint reads the scripts and svelte-check the types: ESLint is here for the rules on Svelte's templates alone.
export default [
  { ignores: [".svelte-kit/", "build/", "coverage/"] },
  ...svelte.configs.recommended,
  ...svelte.configs.prettier,
  { files: ["**/*.svelte", "**/*.svelte.ts"], languageOptions: { parserOptions: { parser } } },
  { rules: { "svelte/button-has-type": "error", "svelte/no-target-blank": "error" } },
  {
    files: ["**/*.svelte"],
    plugins: { "better-tailwindcss": tailwind },
    // By the size of the letters it knows that 16 pixels are `4`, which grows with them.
    settings: { "better-tailwindcss": { entryPoint: "src/app.css", rootFontSize: 16 } },
    rules: {
      "better-tailwindcss/enforce-canonical-classes": "error",
      "better-tailwindcss/no-conflicting-classes": "error",
      "better-tailwindcss/no-deprecated-classes": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "SvelteStyleElement",
          message: "Write a look with Tailwind's classes, or in src/app.css where none can be given.",
        },
      ],
    },
  },
];
