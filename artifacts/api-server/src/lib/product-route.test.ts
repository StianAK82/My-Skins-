import assert from "node:assert/strict";
import test from "node:test";
import { classifyItemRoute, isOfficialTemplateRoute } from "./product-route";

test("free-text clothing items map to the honest export route", () => {
  const cases: Array<[string, string, string]> = [
    ["refleksvest", "classic_shirt", "template_upper"],
    ["rustning", "classic_shirt", "template_upper"],
    ["uniform", "classic_shirt", "template_upper"],
    ["arbeidsbukse", "classic_pants", "template_lower"],
    ["ryggsekk", "design_sheet_3d", "design_sheet"],
    ["kokkehatt", "design_sheet_3d", "design_sheet"],
    ["sko", "design_sheet_3d", "design_sheet"],
    ["hansker", "design_sheet_3d", "design_sheet"],
    ["belte", "design_sheet_3d", "design_sheet"],
    ["wetsuit", "design_sheet_3d", "design_sheet"],
    ["shorts", "design_sheet_3d", "design_sheet"],
    ["T-skjorte motiv", "tshirt_motif", "template_tshirt"],
  ];
  for (const [itemDescription, route, reasonKey] of cases) {
    const decision = classifyItemRoute({ productKind: "free_item", itemDescription });
    assert.equal(decision.route, route, `${itemDescription} -> ${route}`);
    assert.equal(decision.reasonKey, reasonKey, `${itemDescription} -> ${reasonKey}`);
    assert.equal(decision.officialTemplate, route !== "design_sheet_3d");
    assert.equal(decision.itemName, itemDescription);
  }
});

test("fixed shortcut cards keep their existing route", () => {
  assert.equal(classifyItemRoute({ productKind: "classic_shirt" }).route, "classic_shirt");
  assert.equal(classifyItemRoute({ productKind: "classic_pants" }).route, "classic_pants");
  assert.equal(classifyItemRoute({ productKind: "tshirt_motif" }).route, "tshirt_motif");
  assert.equal(classifyItemRoute({ productKind: "accessory" }).route, "avatar_preview");
  assert.equal(classifyItemRoute({ productKind: "accessory" }).officialTemplate, false);
});

test("wishes in the prompt never override the item description", () => {
  const vest = classifyItemRoute({
    productKind: "free_item",
    itemDescription: "refleksvest",
    prompt: "med hjelm og sko i samme stil",
  });
  assert.equal(vest.route, "classic_shirt");
  assert.equal(vest.itemName, "refleksvest");

  const backpack = classifyItemRoute({
    productKind: "free_item",
    itemDescription: "ryggsekk",
    prompt: "rød skjorte og refleksvest",
  });
  assert.equal(backpack.route, "design_sheet_3d");

  // The prompt is used only when no description was written.
  assert.equal(classifyItemRoute({ productKind: "free_item", prompt: "ryggsekk" }).route, "design_sheet_3d");
  assert.equal(
    classifyItemRoute({ productKind: "free_item", itemDescription: "  ", prompt: "arbeidsbukse" }).route,
    "classic_pants",
  );
});

test("unknown free-text items never pretend to fit a classic template", () => {
  const decision = classifyItemRoute({ productKind: "free_item", itemDescription: "svevende teppe" });
  assert.equal(decision.route, "design_sheet_3d");
  assert.equal(decision.templateKind, null);
  assert.equal(decision.officialTemplate, false);
  assert.equal(isOfficialTemplateRoute(decision.route), false);
  assert.equal(isOfficialTemplateRoute("classic_shirt"), true);
});
