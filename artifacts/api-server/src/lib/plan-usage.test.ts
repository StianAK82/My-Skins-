import assert from "node:assert/strict";
import test from "node:test";
import { PLAN_LIMITS, premiumPriceNok } from "./app-config";

function currentPeriod(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function periodEnd(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0));
}

test("monthly period is YYYY-MM in UTC", () => {
  assert.equal(currentPeriod(new Date("2026-12-23T21:00:00Z")), "2026-12");
  assert.equal(periodEnd(new Date("2026-12-23T21:00:00Z")).toISOString(), "2027-01-01T00:00:00.000Z");
});

test("free tier is smaller than premium", () => {
  assert.ok(PLAN_LIMITS.free.generationsPerMonth < PLAN_LIMITS.premium.generationsPerMonth);
  assert.ok(PLAN_LIMITS.free.uploadsPerMonth < PLAN_LIMITS.premium.uploadsPerMonth);
  assert.ok(premiumPriceNok() > 0);
});
