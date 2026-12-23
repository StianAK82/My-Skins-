import assert from "node:assert/strict";
import test from "node:test";
import { demoUploadResult } from "./roblox-open-cloud";

test("demo upload is labeled sample data and does not claim classic wearable support", () => {
  const result = demoUploadResult("shirt");
  assert.equal(result.ok, true);
  assert.equal(result.demo, true);
  assert.equal(result.classicClothingSupported, false);
  assert.match(result.message, /Demo mode/);
});
