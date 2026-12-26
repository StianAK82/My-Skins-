import assert from "node:assert/strict";
import test from "node:test";
import { demoPublishResult, SELLING_RULES } from "./roblox-marketplace";

test("selling rules match current Roblox classic fees", () => {
  assert.equal(SELLING_RULES.uploadFeeRobux, 80);
  assert.equal(SELLING_RULES.classicPublishAdvanceRobux, 10);
  assert.equal(SELLING_RULES.requiresPlusOrPremiumToStayOnSale, true);
});

test("demo publish does not claim a live marketplace listing", () => {
  const result = demoPublishResult();
  assert.equal(result.demo, true);
  assert.equal(result.status, "demo");
  assert.match(result.handoffUrl, /create\.roblox\.com/);
});
