import { readFile, mkdir, writeFile, copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { build } from "esbuild";

const root = new URL("../", import.meta.url),
  at = (path) => new URL(path, root),
  read = (path) => readFile(at(path), "utf8");
const styleFiles = [
  "src/styles.css",
  "src/light.css",
  "src/pages.css",
  "src/enhancements.css",
  "src/atmosphere.css",
  "src/accessibility.css",
];
const [shell, styles, hero, logo, client] = await Promise.all([
  read("src/index.html"),
  Promise.all(styleFiles.map(read)),
  readFile(at("assets/financial-district.webp")),
  read("assets/pitchdesk-mark.svg"),
  build({
    absWorkingDir: fileURLToPath(root),
    entryPoints: ["src/app.js"],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2022",
    minify: true,
    legalComments: "none",
  }),
]);
const js = client.outputFiles[0].text;
const css = (
  await build({
    stdin: { contents: styles.join("\n"), loader: "css" },
    write: false,
    minify: true,
  })
).outputFiles[0].text;
const digest = (value) =>
  createHash("sha256").update(value).digest("hex").slice(0, 12);
const jsPath = `/assets/app-${digest(js)}.js`,
  cssPath = `/assets/app-${digest(css)}.css`;
const html = shell
  .replace(
    /<style>\s*\/\* APP_CSS \*\/\s*<\/style>/,
    `<link rel="stylesheet" href="${cssPath}">`,
  )
  .replace(
    /<script type="module">\s*\/\* APP_JS \*\/\s*<\/script>/,
    `<script type="module" src="${jsPath}"></script>`,
  );
if (html.includes("APP_JS") || html.includes("APP_CSS"))
  throw new Error("Build failed to replace frontend asset placeholders.");
const worker = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ["worker/handler.js"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "browser",
  target: "es2022",
  legalComments: "none",
  define: {
    APP_HTML: JSON.stringify(html),
    HERO_WEBP: JSON.stringify(hero.toString("base64")),
    LOGO_SVG: JSON.stringify(logo),
    JS_ASSET_PATH: JSON.stringify(jsPath),
    CSS_ASSET_PATH: JSON.stringify(cssPath),
    APP_JS: JSON.stringify(js),
    APP_CSS: JSON.stringify(css),
  },
});
await Promise.all([
  mkdir(at("dist/server/"), { recursive: true }),
  mkdir(at("dist/.openai/"), { recursive: true }),
  mkdir(at("public/assets/"), { recursive: true }),
]);
await Promise.all([
  writeFile(at("dist/client.html"), html),
  writeFile(at("public/index.html"), html),
  writeFile(at("public" + jsPath), js),
  writeFile(at("public" + cssPath), css),
  writeFile(at("dist/server/index.js"), worker.outputFiles[0].text),
  copyFile(
    at("assets/financial-district.webp"),
    at("public/assets/financial-district.webp"),
  ),
  copyFile(
    at("assets/pitchdesk-mark.svg"),
    at("public/assets/pitchdesk-mark.svg"),
  ),
  copyFile(at(".openai/hosting.json"), at("dist/.openai/hosting.json")),
]);
console.log(
  `Built PitchDesk: ${(Buffer.byteLength(js) / 1024).toFixed(1)} KB JS; ${(Buffer.byteLength(css) / 1024).toFixed(1)} KB CSS. Hashed assets; shared research engine.`,
);
