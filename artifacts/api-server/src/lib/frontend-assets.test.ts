import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { clientFile, inspectFrontend } from "./frontend-assets";

function fixture(scriptBody: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "myskins-frontend-"));
  mkdirSync(path.join(dir, "client"));
  writeFileSync(path.join(dir, "index.html"), '<script type="module" src="/client/index-test.js"></script>');
  writeFileSync(path.join(dir, "client", "index-test.js"), scriptBody);
  return dir;
}

test("accepts a browser bundle and rejects tsc-style CommonJS", () => {
  const browser = fixture('const __vite__mapDeps=()=>[];\nconsole.log("studio");\n');
  const accepted = inspectFrontend(browser);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.script, "/client/index-test.js");
  assert.equal(accepted.sha256?.length, 64);

  const commonjs = fixture('"use strict";\n\nObject.defineProperty(exports, "__esModule", {\n  value: true\n});\n');
  const rejected = inspectFrontend(commonjs);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, "commonjs");
});

test("client file lookup stays inside the client directory", () => {
  const dir = fixture("console.log(1)");
  assert.equal(clientFile(dir, "/index-test.js"), path.join(dir, "client", "index-test.js"));
  assert.equal(clientFile(dir, "/../index.html"), null);
  assert.equal(clientFile(dir, "/nested/../../index.html"), null);
});
