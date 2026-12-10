import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "public/**",
      "worker/index.js",
      "examples/**",
      "coverage/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", caughtErrors: "none" },
      ],
      "no-constant-binary-expression": "error",
      "no-unreachable": "error",
    },
  },
  {
    files: ["worker/handler.js"],
    languageOptions: {
      globals: {
        APP_HTML: "readonly",
        HERO_WEBP: "readonly",
        LOGO_SVG: "readonly",
        JS_ASSET_PATH: "readonly",
        CSS_ASSET_PATH: "readonly",
        APP_JS: "readonly",
        APP_CSS: "readonly",
      },
    },
  },
];
