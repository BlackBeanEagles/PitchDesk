import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const workerPath = resolve(projectRoot, "dist/server/index.js");
const manifestPath = resolve(projectRoot, "dist/.openai/hosting.json");

const [source, manifest] = await Promise.all([
  readFile(workerPath, "utf8"),
  readFile(manifestPath, "utf8"),
]);
JSON.parse(manifest);

// A data URL forces ESM parsing even though the generated output has no package.json.
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const workerModule = await import(moduleUrl);
assert.equal(
  typeof workerModule.default?.fetch,
  "function",
  `${pathToFileURL(workerPath)} must export default.fetch`,
);

console.log("Artifact is valid ESM and exports default.fetch");
const heroResponse=await workerModule.default.fetch(new Request('https://signaldesk.test/assets/financial-district.webp'));
assert.equal(heroResponse.status,200);
assert.equal(heroResponse.headers.get('Content-Type'),'image/webp');
const heroBytes=new Uint8Array(await heroResponse.arrayBuffer());
assert.equal(new TextDecoder().decode(heroBytes.slice(0,4)),'RIFF');
assert.equal(new TextDecoder().decode(heroBytes.slice(8,12)),'WEBP');
assert.ok(heroBytes.length>1000,'Hero asset must be bundled into the deployed Worker.');
const homeResponse=await workerModule.default.fetch(new Request('https://signaldesk.test/'));
assert.equal(homeResponse.status,200);
assert.ok((await homeResponse.text()).includes('/assets/financial-district.webp'));
console.log('Hosted homepage and bundled WebP image routes passed.');
