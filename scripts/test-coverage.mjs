import { mkdir, readdir } from "node:fs/promises";
import { spawn } from "node:child_process";
await mkdir("coverage", { recursive: true });
const tests = (await readdir("tests"))
  .filter((f) => f.endsWith(".test.mjs"))
  .sort()
  .map((f) => "tests/" + f);
const scope = [
  "dataset",
  "evidence-policy",
  "engine",
  "api",
  "workflows",
  "market",
  "market-info",
  "client-api",
  "session-store",
  "workspace-backup",
  "navigation",
  "chart-view",
  "research-review",
  "accessibility",
];
const args = [
  "--import",
  "./scripts/coverage-scope.mjs",
  "--experimental-test-coverage",
  "--test",
  "--test-coverage-lines=90",
  "--test-coverage-branches=80",
  "--test-coverage-functions=90",
  ...scope.map((f) => "--test-coverage-include=src/" + f + ".js"),
  "--test-coverage-include=src/server/**",
  "--test-reporter=spec",
  "--test-reporter-destination=stdout",
  "--test-reporter=lcov",
  "--test-reporter-destination=coverage/lcov.info",
  ...tests,
];
const child = spawn(process.execPath, args, { stdio: "inherit" });
child.on("error", (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
