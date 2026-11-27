import globals from "globals";
import pluginJs from "@eslint/js";
import tseslint from "typescript-eslint";

export default [
  {
    ignores: [
      "app/proto/**/*.ts",
      "index.js",
      "node_modules/**",
      "android/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,jsx,tsx}"],
    languageOptions: {
      globals: {...globals.browser, ...globals.node},
    },
  },
  pluginJs.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      // Upstream code uses `let`, `any`, and switch-case declarations heavily.
      // Keep these off until the legacy files are migrated.
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {argsIgnorePattern: "^_", varsIgnorePattern: "^_"},
      ],
      "@typescript-eslint/ban-ts-comment": "off",
      "no-case-declarations": "off",
      "no-prototype-builtins": "off",
      "prefer-const": "off",
    },
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    rules: {
      "@typescript-eslint/no-var-requires": "off",
    },
  },
];
