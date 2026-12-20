import assert from "node:assert/strict";
import test from "node:test";
import { buildGarmentArtworkPrompt, garmentArtworkZoneSchema } from "./garment-artwork";

test("garment artwork prompts target individual Roblox regions without repeating hero art", () => {
  const front = buildGarmentArtworkPrompt({ brief: "original rune hoodie", zone: "front" });
  const back = buildGarmentArtworkPrompt({ brief: "original rune hoodie", zone: "back" });
  assert.match(front, /front torso panel/i);
  assert.match(back, /back torso panel/i);
  assert.match(back, /Do not repeat a large front hero graphic/i);
  assert.notEqual(front, back);
});

test("zone schema accepts supported shirt and leg panels and rejects unknown regions", () => {
  assert.equal(garmentArtworkZoneSchema.safeParse("right_sleeve").success, true);
  assert.equal(garmentArtworkZoneSchema.safeParse("left_leg_back").success, true);
  assert.equal(garmentArtworkZoneSchema.safeParse("hood").success, false);
});

test("artwork repair prompt limits the change to the requested panel", () => {
  const prompt = buildGarmentArtworkPrompt({
    brief: "purple star hoodie",
    zone: "left_sleeve",
    repairInstruction: "make the star stripe readable",
  });
  assert.match(prompt, /Repair only this region/i);
  assert.match(prompt, /Preserve the established design/i);
});
