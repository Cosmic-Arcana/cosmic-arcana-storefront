import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import paths from "eslint-plugin-paths";
import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { plugins: { paths }, rules: { "paths/alias": "error" } },
  {
    files: ["lib/**/*.test.ts"],
    rules: { "paths/alias": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Worktrees carry a full copy of the app, build output included; linting it twice is noise.
    ".claude/**",
    "**/.next/**",
  ]),
  eslintPluginPrettierRecommended,
]);

export default eslintConfig;
