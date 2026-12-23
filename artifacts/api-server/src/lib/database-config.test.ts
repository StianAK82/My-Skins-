import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";

test("published database import fails without DATABASE_URL", () => {
  const result = spawnSync(process.execPath, ["--import", "tsx", "--eval", "import('@workspace/db')"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: "", CURSOR_APP_ID: "app_test" },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /DatabaseConfigurationError/);
  assert.match(result.stderr, /DATABASE_URL/);
});
