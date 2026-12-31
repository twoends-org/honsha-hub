import { defineConfig, type OxlintConfig } from "oxlint";
import base from "./.oxlintrc.json" with { type: "json" };

export default defineConfig({
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- read from JSON, its words have the type `string` alone
  extends: [base as OxlintConfig],
  plugins: ["vitest"],
  // Oxlint takes no `env` from what it extends.
  env: { browser: true, node: true },
  rules: {
    "import/no-unassigned-import": ["error", { allow: ["**/*.css"] }],
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: ["@lucide/**"], message: "Import ~icons/lucide/<name> instead." }] },
    ],
  },
});
