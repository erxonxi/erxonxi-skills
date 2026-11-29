import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { closeSync, copyFileSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

test("architecture gate checks external imports in domain and application", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "architecture-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const script = path.join(root, "scripts/check-architecture.mjs");
  mkdirSync(path.dirname(script));
  copyFileSync(new URL("../../scripts/check-architecture.mjs", import.meta.url), script);

  const probes = [
    ["domain", "Dynamic", "export class Dynamic { load() { return import('node:fs'); } }", "node:fs"],
    ["domain", "Message", 'export class Message { async load() { return `${await import("node:os")}`; } }', "node:os"],
    ["application", "Static", "import lodash from 'lodash';", "lodash"],
    ["application", "AfterRegex", "const containsApostrophe = /'/;\nimport fs from 'node:fs';", "node:fs"],
    ["application", "SideEffect", "import 'side-effect-package';", "side-effect-package"],
    ["application", "Reexport", "export { readFile } from 'node:fs/promises';", "node:fs/promises"],
    ["application", "Dynamic", "export const load = () => import( /* lazy */ 'node:path');", "node:path"],
    ["application", "Require", "import { createRequire } from 'node:module';", "node:module"],
    ["application", "Loader", "const load = module.createRequire(import.meta.url);", "createRequire"],
    ["application", "CommonJS", "const data = require('external-data');", "external-data"],
  ];
  for (const [layer, name, source] of probes) {
    const dir = path.join(root, "src/contexts/billing/subscriptions", layer);
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, name + ".js"), source);
  }
  const allowed = path.join(root, "src/contexts/billing/subscriptions/domain/Allowed.js");
  writeFileSync(allowed, `// import("node:fs");
const importExample = /import('external-package')/;
export class Allowed { example() { return "import('external-package')"; } }`);

  const log = path.join(root, "check.log");
  const output = openSync(log, "w");
  t.after(() => closeSync(output));
  const result = spawnSync(process.execPath, [script], { stdio: ["ignore", output, output] });
  assert.ifError(result.error);
  const diagnostics = readFileSync(log, "utf8");
  assert.equal(result.status, 1, diagnostics);
  const violations = diagnostics.split("\n").filter((line) => line.includes("  - "));
  assert.equal(violations.length, probes.length, diagnostics);
  for (const [layer, name, , specifier] of probes) {
    const expectedPath = `${layer}/${name}.js:`;
    const found = violations.some((line) => line.includes(expectedPath) && line.includes(`'${specifier}'`));
    assert.ok(found, diagnostics);
  }
});
