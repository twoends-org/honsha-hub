import parser from "@typescript-eslint/parser";
import svelte from "eslint-plugin-svelte";

// Oxlint reads the scripts and svelte-check the types: ESLint is here for the rules on Svelte's templates alone.
export default [
  { ignores: [".svelte-kit/", "build/", "coverage/"] },
  ...svelte.configs.recommended,
  ...svelte.configs.prettier,
  { files: ["**/*.svelte", "**/*.svelte.ts"], languageOptions: { parserOptions: { parser } } },
  { rules: { "svelte/button-has-type": "error", "svelte/no-target-blank": "error" } },
  // A copied component hands on the address that it was given, which this rule refuses. Where the component is used nothing
  // looks at that address, since of the tags the rule sees <a> alone.
  { files: ["src/lib/components/ui/**"], rules: { "svelte/no-navigation-without-resolve": "off" } },
];
