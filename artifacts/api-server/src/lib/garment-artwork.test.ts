import assert from "node:assert/strict";
import test from "node:test";
import {
  blueprintSummary,
  buildDesignSheetPrompt,
  buildGarmentArtworkPrompt,
  buildItemBlueprintPrompt,
  garmentArtworkZoneSchema,
  itemBlueprintSchema,
} from "./garment-artwork";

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

test("artwork prompt designs the named real-world item with real construction details", () => {
  const prompt = buildGarmentArtworkPrompt({
    brief: "neon pink safety vest",
    zone: "front",
    productKind: "classic_shirt",
    itemDescription: "refleksvest",
    itemBlueprint: "Reflective bands around the torso; zip front.",
  });
  assert.match(prompt, /real-world item: refleksvest/i);
  assert.match(prompt, /Reflective bands around the torso/);
  assert.match(prompt, /seams and stitching, pockets, fasteners/i);
  assert.match(prompt, /Never replace the item's own construction with a generic hero graphic/i);
});

test("artwork prompt with a reference panel asks for matching style and not copied composition", () => {
  const prompt = buildGarmentArtworkPrompt({
    brief: "neon pink safety vest",
    zone: "back",
    productKind: "classic_shirt",
    itemDescription: "refleksvest",
    referenceImage: true,
  });
  assert.match(prompt, /reference image of another panel of the SAME garment/i);
  assert.match(prompt, /Match its exact palette, material texture, light direction/i);
  assert.match(prompt, /Do not copy the reference panel's composition/i);
  assert.match(prompt, /Quality bar: layered shading/i);
});

test("artwork prompt without a reference panel does not mention a reference image", () => {
  const prompt = buildGarmentArtworkPrompt({ brief: "plain tee", zone: "back", productKind: "classic_shirt" });
  assert.doesNotMatch(prompt, /reference image/i);
});

test("item blueprint schema and prompts describe the real-world item before drawing", () => {
  const blueprint = itemBlueprintSchema.parse({
    itemName: "ryggsekk",
    itemCategory: "backwear",
    realWorldForm: "rounded backpack with a top carry handle and two adjustable shoulder straps",
    materials: ["ripstop nylon", "padded mesh"],
    construction: ["main zip compartment", "front pocket with zipper", "padded back panel"],
    functionalDetails: ["reflective strip on the front pocket", "side bottle pocket"],
    surfacePlan: [
      { area: "front view", details: "front pocket, zipper pulls, small woven label patch" },
      { area: "back view", details: "two padded shoulder straps and back panel" },
    ],
    wrongForThisItem: ["a cartoon character printed over the whole bag"],
  });
  const prompt = buildItemBlueprintPrompt({ itemDescription: "ryggsekk", prompt: "blå og oransje", route: "design_sheet_3d" });
  assert.match(prompt, /real-world item expert/i);
  assert.match(prompt, /Ryggsekk/i);
  assert.match(prompt, /does not fit a Roblox classic template/i);
  const summary = blueprintSummary(blueprint);
  assert.match(summary, /Real-world form and cut/i);
  assert.match(summary, /front pocket, zipper pulls/i);
  const sheet = buildDesignSheetPrompt({ itemDescription: "ryggsekk", brief: "blue and orange", blueprint: summary });
  assert.match(sheet, /front view on the left and a clean back view on the right/i);
  assert.match(sheet, /No person, no avatar, no mannequin/i);
  assert.match(sheet, /do not reproduce protected characters/i);
});
