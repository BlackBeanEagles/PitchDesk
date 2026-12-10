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
const logoResponse = await workerModule.default.fetch(
  new Request("https://signaldesk.test/assets/pitchdesk-mark.svg"),
);
assert.equal(logoResponse.status, 200);
assert.match(logoResponse.headers.get("Content-Type"), /image\/svg\+xml/);
assert.match(await logoResponse.text(), /PitchDesk research mark/);
const heroResponse = await workerModule.default.fetch(
  new Request("https://signaldesk.test/assets/financial-district.webp"),
);
assert.equal(heroResponse.status, 200);
assert.equal(heroResponse.headers.get("Content-Type"), "image/webp");
const heroBytes = new Uint8Array(await heroResponse.arrayBuffer());
assert.equal(new TextDecoder().decode(heroBytes.slice(0, 4)), "RIFF");
assert.equal(new TextDecoder().decode(heroBytes.slice(8, 12)), "WEBP");
assert.ok(
  heroBytes.length > 1000,
  "Hero asset must be bundled into the deployed Worker.",
);
const homeResponse = await workerModule.default.fetch(
  new Request("https://signaldesk.test/"),
);
assert.equal(homeResponse.status, 200);
assert.ok(
  (await homeResponse.text()).includes("/assets/financial-district.webp"),
);
console.log("Hosted homepage and bundled WebP image routes passed.");
const { Script } = await import("node:vm");
const builtHTML = await readFile(
  resolve(projectRoot, "dist/client.html"),
  "utf8",
);
const scriptPath = builtHTML.match(/<script type="module" src="([^"]+)"/)[1];
const scriptResponse = await workerModule.default.fetch(
  new Request("https://signaldesk.test" + scriptPath),
);
assert.equal(scriptResponse.status, 200);
const script = await scriptResponse.text();
new Script(script);
assert.ok(!builtHTML.includes("/* APP_JS */"));
assert.match(
  homeResponse.headers.get("content-security-policy"),
  /script-src 'self';/,
);
assert.ok(
  !homeResponse.headers
    .get("content-security-policy")
    .includes("script-src 'self' 'unsafe-inline'"),
);
const { sampleDataset } = await import("../src/sample.js");
const stream = await workerModule.default.fetch(
  new Request("https://signaldesk.test/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      dataset: sampleDataset(),
      companyId: "A04",
      mode: "rules",
      stream: true,
    }),
  }),
);
assert.equal(stream.status, 200);
assert.match(stream.headers.get("Content-Type"), /ndjson/);
const items = (await stream.text()).trim().split("\n").map(JSON.parse);
assert.equal(items.filter((x) => x.type === "progress").length, 6);
assert.equal(items.at(-1).data.selected.companyId, "A04");
const unavailable = await workerModule.default.fetch(
  new Request("https://signaldesk.test/api/research", {
    method: "POST",
    body: JSON.stringify({
      dataset: sampleDataset(),
      mode: "ollama",
      stream: true,
    }),
  }),
);
assert.equal(JSON.parse((await unavailable.text()).trim()).type, "error");
console.log(
  "Bundled client syntax, hosted research stream and explicit Ollama-unavailable error passed.",
);
