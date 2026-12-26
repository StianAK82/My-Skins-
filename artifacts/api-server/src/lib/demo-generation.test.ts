import assert from "node:assert/strict";
import test from "node:test";
import { buildDemoGeneration } from "./demo-generation";

test("demo generation returns a previewable outfit for hair and accessories", () => {
  const result = buildDemoGeneration({
    prompt: "long hair princess with a gold crown and wings",
    generationId: "00000000-0000-4000-8000-000000000123",
    itemType: "classic_shirt",
  });
  assert.equal(result.meta.demo, true);
  assert.ok(result.outfitSpec.items.some((item) => item.category === "hair"));
  assert.ok(result.outfitSpec.items.some((item) => item.category === "accessory"));
});

test("demo marketplace prompts keep distinct palettes", () => {
  const moto = buildDemoGeneration({
    prompt: "blue and black motorcycle classic shirt",
    generationId: "00000000-0000-4000-8000-000000000124",
    itemType: "classic_shirt",
  });
  const jeans = buildDemoGeneration({
    prompt: "dark green jeans classic pants",
    generationId: "00000000-0000-4000-8000-000000000125",
    itemType: "classic_pants",
  });
  assert.notDeepEqual(moto.result.colorPalette, jeans.result.colorPalette);
  assert.equal(moto.outfitSpec.items.some((item) => item.label === "cap"), false);
});
