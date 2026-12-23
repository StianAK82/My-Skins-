import assert from "node:assert/strict";
import test from "node:test";
import {
  buildVisualReviewPrompt,
  decideVisualReview,
  requiredVisualViews,
  visualDesignReviewSchema,
  visualReviewRequestSchema,
} from "./visual-design-review";

// Fixed benchmark for the visual evaluator gate. Each case is a hand-written
// review verdict; the test proves the gate reacts correctly (detects defects,
// blocks READY, sends repairable defects to repair, and ends in MANUAL_REVIEW
// when a defect cannot be repaired within the fixed round limit).

const observations = {
  selectedConceptVisible: true,
  heroElementVisible: true,
  silhouetteMatches: true,
  materialsReadable: true,
  frontBackCoherent: true,
  noCriticalClipping: true,
  noRequestedItemMissing: true,
  originalEnough: true,
  classicExportValid: true,
  realWorldItemCorrect: true,
};

const baseRequest = {
  generationId: "generation-1",
  attempt: 1,
  prompt: "green dragon hoodie",
  outfitSummary: "product=classic_shirt",
  itemIds: ["classic-shirt-01"],
  classicExportValid: true,
  productKind: "classic_shirt" as const,
  avatarBodyType: "stocky" as const,
  textRequested: false,
  views: requiredVisualViews.map((view) => ({ view, imageUrl: "data:image/png;base64,AA==" })),
};

const textureRepair = {
  targetItemId: "classic-shirt-01",
  targetGroup: "front panel",
  targetZone: "front" as const,
  issue: "The hero dragon is barely visible on the chest",
  operation: "regenerate_texture" as const,
  instruction: "Make the dragon emblem larger and higher contrast on the front",
  severity: "major" as const,
};

test("benchmark: clean five-view verdict passes only when every observation is true", () => {
  const ready = visualDesignReviewSchema.parse({ status: "READY", observations, defects: [], repairs: [], summary: "All views pass" });
  assert.equal(decideVisualReview(ready, 1).status, "READY");
});

test("benchmark: evaluator cannot mark READY while any defect or failed observation exists", () => {
  const invalid = visualDesignReviewSchema.safeParse({ status: "READY", observations, defects: ["Hero hidden"], repairs: [], summary: "Contradiction" });
  assert.equal(invalid.success, false);
  // Every single failed observation is detected and blocks READY.
  for (const key of Object.keys(observations)) {
    const defective = visualDesignReviewSchema.parse({
      status: "NEEDS_REPAIR",
      observations: { ...observations, [key]: false },
      defects: [`${key} failed`],
      repairs: [textureRepair],
      summary: "Defect found",
    });
    assert.equal(decideVisualReview(defective, 1).status, "NEEDS_REPAIR", `${key} must be detected`);
    assert.equal(decideVisualReview(defective, 3).status, "MANUAL_REVIEW", `${key} must block export after max rounds`);
  }
});

test("benchmark: repairable texture defect is sent to targeted repair within the round limit", () => {
  const review = visualDesignReviewSchema.parse({
    status: "NEEDS_REPAIR",
    observations: { ...observations, heroElementVisible: false },
    defects: ["Hero is hidden", "Spelling is wrong on the back"],
    repairs: [textureRepair],
    summary: "Fix front panel",
  });
  const attempt1 = decideVisualReview(review, 1);
  assert.equal(attempt1.status, "NEEDS_REPAIR");
  assert.deepEqual(attempt1.repairs.map((repair) => repair.targetZone), ["front"]);
  const attempt2 = decideVisualReview(review, 2);
  assert.equal(attempt2.status, "NEEDS_REPAIR");
  const attempt3 = decideVisualReview(review, 3);
  assert.equal(attempt3.status, "MANUAL_REVIEW");
  assert.equal(attempt3.repairs.length, 0);
});

test("benchmark: unrepairable defects end in MANUAL_REVIEW instead of being marked fixed", () => {
  const unzoned = visualDesignReviewSchema.parse({
    status: "NEEDS_REPAIR",
    observations: { ...observations, silhouetteMatches: false },
    defects: ["The sleeves are detached from the torso"],
    repairs: [{ targetItemId: "classic-shirt-01", targetGroup: "sleeves", issue: "Detached sleeves", operation: "repair_construction", instruction: "Fix sleeve attachment", severity: "critical" }],
    summary: "Construction defect",
  });
  // No regenerate_texture repair -> the client cannot auto-repair -> manual review.
  assert.equal(decideVisualReview(unzoned, 1).status, "MANUAL_REVIEW");
  const unsupported = visualDesignReviewSchema.parse({ status: "UNSUPPORTED", observations: { ...observations, noRequestedItemMissing: false }, defects: ["Not supported"], repairs: [], summary: "Unsupported" });
  assert.equal(decideVisualReview(unsupported, 1).status, "UNSUPPORTED");
});

test("benchmark: texture repairs without an exact UV zone are rejected", () => {
  const invalid = visualDesignReviewSchema.safeParse({
    status: "NEEDS_REPAIR",
    observations: { ...observations, heroElementVisible: false },
    defects: ["Hero missing"],
    repairs: [{ ...textureRepair, targetZone: undefined }],
    summary: "Vague repair",
  });
  assert.equal(invalid.success, false);
});

test("benchmark: reviewer prompt checks product kind, avatar body fit and text rules", () => {
  const prompt = buildVisualReviewPrompt(visualReviewRequestSchema.parse(baseRequest));
  assert.match(prompt, /Product kind: classic_shirt/);
  assert.match(prompt, /Selected avatar body type: stocky/);
  assert.match(prompt, /Text requested by the user: no/);
  assert.match(prompt, /original enough/i);
  assert.match(prompt, /never return a numeric score/i);
  const textCase = buildVisualReviewPrompt(visualReviewRequestSchema.parse({ ...baseRequest, productKind: "tshirt_motif", avatarBodyType: "slender", textRequested: true }));
  assert.match(textCase, /Product kind: tshirt_motif/);
  assert.match(textCase, /check the spelling/i);
});

test("benchmark: reviewer checks the named real-world item and its blueprint", () => {
  const prompt = buildVisualReviewPrompt(visualReviewRequestSchema.parse({
    ...baseRequest,
    productKind: "classic_shirt",
    itemDescription: "refleksvest",
    itemBlueprint: "Reflective bands around the torso and shoulders; zip front.",
  }));
  assert.match(prompt, /Real-world item the child asked for: refleksvest/);
  assert.match(prompt, /Reflective bands around the torso/);
  assert.match(prompt, /A generic hero graphic or a motif that does not suit the item fails realWorldItemCorrect/);
  // A failing real-world observation blocks READY exactly like the other observations.
  const defective = visualDesignReviewSchema.parse({
    status: "NEEDS_REPAIR",
    observations: { ...observations, realWorldItemCorrect: false },
    defects: ["Looks like a generic hoodie, not a hi-vis vest"],
    repairs: [textureRepair],
    summary: "Wrong item",
  });
  assert.equal(decideVisualReview(defective, 1).status, "NEEDS_REPAIR");
  assert.equal(decideVisualReview(defective, 3).status, "MANUAL_REVIEW");
});
