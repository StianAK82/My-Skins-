import { z } from "zod";

export const requiredVisualViews = ["front", "side", "back", "front_45", "back_45"] as const;
export const finalVisualStatusSchema = z.enum(["READY", "NEEDS_REPAIR", "UNSUPPORTED", "MANUAL_REVIEW"]);

export const visualRepairDirectiveSchema = z.object({
  targetItemId: z.string().min(1).max(100),
  targetGroup: z.string().min(1).max(100),
  targetZone: z.enum(["front", "back", "left_sleeve", "right_sleeve", "left_leg_front", "right_leg_front", "left_leg_back", "right_leg_back"]).optional(),
  issue: z.string().min(1).max(240),
  operation: z.enum(["adjust_proportions", "adjust_placement", "adjust_material", "repair_construction", "repair_clipping", "regenerate_texture"]),
  instruction: z.string().min(1).max(300),
  severity: z.enum(["critical", "major", "minor"]),
}).superRefine((repair, ctx) => {
  if (repair.operation === "regenerate_texture" && !repair.targetZone)
    ctx.addIssue({ code: "custom", path: ["targetZone"], message: "Texture repairs must identify a Roblox UV region" });
});

export const visualDesignReviewSchema = z.object({
  status: finalVisualStatusSchema,
  observations: z.object({
    selectedConceptVisible: z.boolean(), heroElementVisible: z.boolean(), silhouetteMatches: z.boolean(),
    materialsReadable: z.boolean(), frontBackCoherent: z.boolean(), noCriticalClipping: z.boolean(),
    noRequestedItemMissing: z.boolean(), originalEnough: z.boolean(), classicExportValid: z.boolean(),
    realWorldItemCorrect: z.boolean(),
  }),
  defects: z.array(z.string().min(1).max(240)).max(12),
  repairs: z.array(visualRepairDirectiveSchema).max(8),
  summary: z.string().min(1).max(500),
}).superRefine((review, ctx) => {
  const allPass = Object.values(review.observations).every(Boolean);
  if (review.status === "READY" && (!allPass || review.defects.length || review.repairs.length))
    ctx.addIssue({ code: "custom", message: "READY requires every visible observation to pass with no defects or repairs" });
});

export type VisualDesignReview = z.infer<typeof visualDesignReviewSchema>;
export type VisualRepairDirective = z.infer<typeof visualRepairDirectiveSchema>;

export const visualReviewRequestSchema = z.object({
  generationId: z.string().min(1).max(100), attempt: z.number().int().min(1).max(3),
  prompt: z.string().min(1).max(600), outfitSummary: z.string().min(1).max(2_000),
  itemIds: z.array(z.string().min(1).max(100)).min(1).max(24),
  classicExportValid: z.boolean(),
  productKind: z.enum(["classic_shirt", "classic_pants", "tshirt_motif", "accessory"]).optional(),
  avatarBodyType: z.enum(["blocky", "slender", "stocky"]).optional(),
  textRequested: z.boolean().optional(),
  // Free-text real-world item the child named (for example «refleksvest»).
  itemDescription: z.string().min(1).max(200).optional(),
  itemBlueprint: z.string().min(1).max(2000).optional(),
  views: z.array(z.object({ view: z.enum(requiredVisualViews), imageUrl: z.string().startsWith("data:image/").max(8_000_000) })).length(5)
    .superRefine((views, ctx) => { for (const required of requiredVisualViews) if (!views.some(view => view.view === required)) ctx.addIssue({ code: "custom", message: `Missing required ${required} view` }); }),
});
export type VisualReviewRequest = z.infer<typeof visualReviewRequestSchema>;

export function buildVisualReviewPrompt(input: VisualReviewRequest): string {
  return [
    "You are the categorical final visual reviewer for a premium Roblox skin.",
    "Judge only pixels in all five supplied browser renders. Never infer quality from metadata and never return a numeric score.",
    `Original request: ${input.prompt}`, `Stable item IDs: ${input.itemIds.join(", ")}`, `Outfit: ${input.outfitSummary}`,
    `Classic export preflight valid: ${input.classicExportValid}`,
    ...(input.productKind ? [`Product kind: ${input.productKind} (${input.productKind === "tshirt_motif" ? "an isolated motif printed on the front of a classic T-shirt" : input.productKind === "classic_pants" ? "classic trousers: front and back of both legs must be coherent" : input.productKind === "accessory" ? "accessory shown in preview only; it is not exportable yet" : "classic shirt: front, back and both sleeves must be coherent"})`] : []),
    ...(input.avatarBodyType ? [`Selected avatar body type: ${input.avatarBodyType}. Check that the garment fits this body type without gaps, stretching or clipping.`] : []),
    ...(input.itemDescription ? [`Real-world item the child asked for: ${input.itemDescription}.`] : []),
    ...(input.itemBlueprint ? [`Real-world item blueprint from the design stage (authoritative):\n${input.itemBlueprint}`] : []),
    "Real-world realism check: the item must look like the specific thing the child named — correct shape and cut, correct materials, seams, pockets, fasteners, buttons, reflective bands and logo placement where they really sit on that kind of item in real life. A generic hero graphic or a motif that does not suit the item fails realWorldItemCorrect.",
    `Text requested by the user: ${input.textRequested ? "yes" : "no"}. If no text was requested, any visible letter, word or logo on the garment is a defect. If text was requested, check the spelling letter by letter and report any misspelling as a defect.`,
    "Check: selected concept visible; hero element visible; silhouette matches; the product type matches the request (for a T-shirt motif: one isolated motif, no garment painted around it); materials readable; front/back coherent; no critical clipping; no requested item missing; original enough (no recognizable protected character, brand logo or copy of a specific creator's design); Classic export valid; real-world item correct (shape, materials, seams, pockets, fasteners, buttons, reflective bands, logo placement where they really sit on that kind of item).",
    "Every repair must name one supplied stable item ID and the smallest affected existing group. Preserve the concept and unrelated groups.",
    "For a localized fabric/artwork defect, use operation regenerate_texture and identify exactly one affected UV targetZone (front, back, left_sleeve, right_sleeve, left_leg_front, right_leg_front, left_leg_back, right_leg_back). Do not request texture regeneration for geometry, fit, or clipping defects.",
    "Return strict JSON only: status (READY, NEEDS_REPAIR, UNSUPPORTED, MANUAL_REVIEW), observations booleans, concrete defects, localized repairs, summary.",
  ].join("\n");
}

export function decideVisualReview(review: VisualDesignReview, attempt: number, maxAttempts = 3) {
  const allPass = Object.values(review.observations).every(Boolean);
  if (review.status === "UNSUPPORTED") return { status: "UNSUPPORTED" as const, repairs: [], defects: review.defects };
  if (allPass && !review.defects.length && !review.repairs.length) return { status: "READY" as const, repairs: [], defects: [] };
  const textureRepairs = review.repairs.filter((repair) => repair.operation === "regenerate_texture" && repair.targetZone);
  if (attempt < maxAttempts && textureRepairs.length) return { status: "NEEDS_REPAIR" as const, repairs: review.repairs, defects: review.defects };
  return { status: "MANUAL_REVIEW" as const, repairs: [], defects: review.defects };
}
