import { FlatCompat } from "@eslint/eslintrc";
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import tenantScopeRule from "./eslint-rules/no-raw-drizzle-outside-infrastructure.js";

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

const tenantScopePlugin = {
  rules: {
    "no-raw-drizzle-outside-infrastructure": tenantScopeRule,
  },
};

export default tseslint.config(
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "dist/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "drizzle/**",
      "next-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...compat.extends("next/core-web-vitals"),
  {
    plugins: {
      "tenant-scope": tenantScopePlugin,
    },
    rules: {
      "tenant-scope/no-raw-drizzle-outside-infrastructure": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/modules/**/domain/**/*.ts", "src/**/domain/**/*.ts"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    files: ["**/*.config.{js,ts,mjs}", "eslint-rules/**/*.js"],
    rules: {
      "@typescript-eslint/no-var-requires": "off",
    },
  },
);
