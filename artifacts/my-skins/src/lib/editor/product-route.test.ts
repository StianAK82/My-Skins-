import assert from "node:assert/strict";
import test from "node:test";
import { classifyItemRoute, isOfficialTemplateRoute } from "./product-route.ts";

// Mirrors artifacts/api-server/src/lib/product-route.test.ts: the client and
// the server must route free-text items the same way.
test("free-text items are routed honestly on the client too", () => {
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "refleksvest" }).route, "classic_shirt");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "arbeidsbukse" }).route, "classic_pants");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "ryggsekk" }).route, "design_sheet_3d");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "kokkehatt" }).route, "design_sheet_3d");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "sko" }).route, "design_sheet_3d");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "wetsuit" }).route, "design_sheet_3d");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "noe rart" }).route, "design_sheet_3d");
  assert.equal(classifyItemRoute({ productKind: "classic_shirt" }).route, "classic_shirt");
  assert.equal(classifyItemRoute({ productKind: "accessory" }).route, "avatar_preview");
  assert.equal(isOfficialTemplateRoute("design_sheet_3d"), false);
});

test("wishes in the prompt never override the item description on the client", () => {
  const vest = classifyItemRoute({ productKind: "free_item", itemDescription: "refleksvest", prompt: "med hjelm og sko" });
  assert.equal(vest.route, "classic_shirt");
  assert.equal(vest.itemName, "refleksvest");
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "ryggsekk", prompt: "rød skjorte" }).route, "design_sheet_3d");
  // The prompt is only a fallback when no description was written.
  assert.equal(classifyItemRoute({ productKind: "free_item", itemDescription: "  ", prompt: "arbeidsbukse" }).route, "classic_pants");
});
