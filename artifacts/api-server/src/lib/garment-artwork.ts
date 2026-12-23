import { z } from "zod";

export const garmentArtworkZoneSchema = z.enum([
  "front",
  "back",
  "left_sleeve",
  "right_sleeve",
  "left_leg_front",
  "right_leg_front",
  "left_leg_back",
  "right_leg_back",
]);

export type GarmentArtworkZone = z.infer<typeof garmentArtworkZoneSchema>;

export type GarmentArtworkProduct = "classic_shirt" | "classic_pants" | "tshirt_motif";

// What the child's item really is in the real world. The AI fills this in
// before concepts are made, so the design is built like the real thing instead
// of a generic motif (seams, pockets, fasteners, reflective bands, logo spots).
export const itemBlueprintSchema = z
  .object({
    itemName: z.string().min(1).max(80),
    itemCategory: z.enum([
      "upper_body",
      "lower_body",
      "full_body",
      "headwear",
      "footwear",
      "handwear",
      "backwear",
      "accessory",
      "print",
      "unknown",
    ]),
    realWorldForm: z.string().min(5).max(240),
    materials: z.array(z.string().min(1).max(80)).min(1).max(6),
    construction: z.array(z.string().min(1).max(160)).min(1).max(8),
    functionalDetails: z.array(z.string().min(1).max(160)).max(8),
    surfacePlan: z
      .array(z.object({ area: z.string().min(1).max(80), details: z.string().min(1).max(200) }).strict())
      .min(1)
      .max(8),
    wrongForThisItem: z.array(z.string().min(1).max(160)).max(6),
  })
  .strict();

export type ItemBlueprint = z.infer<typeof itemBlueprintSchema>;

export function blueprintSummary(blueprint: ItemBlueprint): string {
  return [
    `Real-world item: ${blueprint.itemName} (${blueprint.itemCategory}).`,
    `Real-world form and cut: ${blueprint.realWorldForm}`,
    `Materials: ${blueprint.materials.join(", ")}.`,
    `Construction: ${blueprint.construction.join("; ")}.`,
    ...(blueprint.functionalDetails.length
      ? [`Functional details: ${blueprint.functionalDetails.join("; ")}.`]
      : []),
    `Where details really sit: ${blueprint.surfacePlan.map((entry) => `${entry.area}: ${entry.details}`).join(" | ")}.`,
    ...(blueprint.wrongForThisItem.length
      ? [`Wrong for this item (never draw these): ${blueprint.wrongForThisItem.join("; ")}.`]
      : []),
  ].join("\n");
}

export function buildItemBlueprintPrompt(input: {
  itemDescription: string;
  prompt?: string;
  route: string;
}) {
  const routeNote =
    input.route === "classic_shirt"
      ? "The artwork will later be painted on the official Roblox classic SHIRT template (front torso, back torso and both sleeves). Sleeves can show the real base layer under a sleeveless item (for example a work shirt under a hi-vis vest)."
      : input.route === "classic_pants"
        ? "The artwork will later be painted on the official Roblox classic PANTS template (front and back of both legs, plus hip panels)."
        : input.route === "tshirt_motif"
          ? "The artwork will later be one isolated print motif for the front of a classic T-shirt."
          : "The item does not fit a Roblox classic template. The artwork will be a standalone realistic design sheet (front and back view of the item alone) that the child can download and use in Roblox Studio or for 3D/UGC.";
  return [
    "You are the My Skins real-world item expert.",
    "A child wants to make ONE specific piece of clothing or equipment. First understand what it really is and how it really looks in the real world.",
    `Item (the child's own words): ${input.itemDescription}`,
    ...(input.prompt ? [`The child's design wishes: ${input.prompt}`] : []),
    `Export route chosen by code: ${input.route}. ${routeNote}`,
    "Describe the real-world item: correct shape and cut, real materials (fabric weave, knit, leather, neoprene, ripstop, metal, plastic, rubber), real seams and stitching, pockets, fasteners (zippers, buckles, snaps, Velcro, lacing, adjustable straps), buttons on a real placket, reflective bands where safety gear has them, and logo/emblem placement only where such an item really has it.",
    "Never turn the item into a generic hero motif, a generic hoodie or a random graphic. Any decoration must belong to this item and sit where it really sits.",
    "surfacePlan names the real surfaces of this item (for example front, back, left sleeve, right sleeve, left leg, right leg, brim, crown, strap, pocket, sole, or front view and back view for a standalone item) and says what really sits on each one.",
    "wrongForThisItem lists things that would be wrong for this item so later stages avoid them (for example a random cartoon on a hi-vis vest, a face painted on fabric, details copied from a different garment).",
    "Return strict JSON only with: itemName, itemCategory (upper_body|lower_body|full_body|headwear|footwear|handwear|backwear|accessory|print|unknown), realWorldForm, materials, construction, functionalDetails, surfacePlan [{area, details}], wrongForThisItem.",
  ].join("\n");
}

const zoneDirections: Record<GarmentArtworkZone, string> = {
  front: "front torso panel, viewed straight on",
  back: "back torso panel, viewed straight on; coordinate its colors and motifs with the front",
  left_sleeve: "left sleeve panel, viewed flat; it wraps the whole left arm, continue the garment design without repeating the front hero graphic",
  right_sleeve: "right sleeve panel, viewed flat; it wraps the whole right arm, coordinate with the left sleeve while keeping details distinct",
  left_leg_front: "front of the left trouser leg, a tall narrow vertical panel",
  right_leg_front: "front of the right trouser leg, a tall narrow vertical panel coordinated with the left leg",
  left_leg_back: "back of the left trouser leg, a tall narrow vertical panel coordinated with the front",
  right_leg_back: "back of the right trouser leg, a tall narrow vertical panel coordinated with the other leg panels",
};

export function buildGarmentArtworkPrompt(input: {
  brief: string;
  zone: GarmentArtworkZone;
  repairInstruction?: string;
  productKind?: GarmentArtworkProduct;
  allowText?: boolean;
  itemDescription?: string;
  itemBlueprint?: string;
  referenceImage?: boolean;
}) {
  const product = input.productKind ?? (input.zone.includes("leg") ? "classic_pants" : "classic_shirt");
  const textRule = input.allowText
    ? "Only draw the exact words or numbers the user asked for; spell them correctly and keep them large and readable."
    : "Do NOT draw any letters, words, numbers, captions or logos — the user did not ask for text on the garment.";
  const productRule =
    product === "classic_pants"
      ? "This artwork goes into a Roblox classic PANTS template: keep the panel a tall cloth surface (waistband, seams, pockets and leg details are fine)."
      : product === "tshirt_motif"
        ? "This artwork is ONE isolated motif that will be printed on a Roblox classic T-shirt: no garment, no cloth background, transparent background."
        : "This artwork goes into a Roblox classic SHIRT template: draw only the flat cloth surface of this body part.";
  return [
    "Create original, polished Roblox classic-clothing artwork for one UV region.",
    `Design brief: ${input.brief}`,
    ...(input.itemDescription ? [`The child is making this real-world item: ${input.itemDescription}`] : []),
    ...(input.itemBlueprint ? ["Real-world item blueprint from the design stage (authoritative):", input.itemBlueprint] : []),
    `Exact region: ${zoneDirections[input.zone]}.`,
    productRule,
    "Fill the complete canvas with this region's fabric and design. Keep all details inside the panel, use clear color blocking and Roblox-thumbnail legibility, and preserve the same palette and visual language as the other garment regions.",
    "Design it like the real thing: correct cut and panels for this kind of item, believable materials (weave, knit, leather grain, neoprene, ripstop, metal, plastic), real seams and stitching, pockets, fasteners (zipper, buckles, snaps, Velcro, lacing, straps), buttons in a real placket, reflective bands where safety gear has them, and logos or emblems only where such an item really has them.",
    "Never replace the item's own construction with a generic hero graphic or a motif that does not suit it. Any decoration must belong to this item and sit where it really sits.",
    ...(product === "classic_shirt"
      ? ["If the real item has no sleeves or is worn over another layer, paint the visible real base layer on the sleeve panels (for example a plain work shirt under a hi-vis vest) so the avatar looks correct."]
      : []),
    ...(input.referenceImage
      ? [
          "A reference image of another panel of the SAME garment is attached. Match its exact palette, material texture, light direction, line weight and art style so every panel clearly belongs to one garment.",
          "Draw only this new region. Do not copy the reference panel's composition, and do not repeat its main graphic.",
        ]
      : []),
    "Quality bar: layered shading, clear value range, crisp readable shapes at avatar thumbnail size, clean fabric edges. No flat clip-art, no muddy colors, no plastic look.",
    "Keep the concept original; do not reproduce protected characters, brands, logos, signature symbols, or exact costumes, and do not imitate a specific Roblox creator.",
    textRule,
    "Draw only the flat cloth surface, never a person, mannequin, garment outline, scene, border, watermark, or unrequested text.",
    "Do not repeat a large front hero graphic on the back, sleeves, or legs. Place seams and edge details so neighboring UV regions can meet cleanly.",
    ...(input.repairInstruction
      ? [
          `Repair only this region according to this visual-review instruction: ${input.repairInstruction}`,
          "Preserve the established design, palette, materials, and all unrelated regions.",
        ]
      : []),
  ].join("\n");
}

export function buildMotifPrompt(input: { brief: string; allowText?: boolean }) {
  return [
    "Flat 2D game artwork: one isolated motif for the front of a Roblox classic T-shirt.",
    `Design brief: ${input.brief}`,
    "Draw ONLY the hero motif / emblem / graphic, faithfully including every requested detail.",
    "Center it, bold and high contrast, with clean edges, isolated on a fully transparent background (no cloth, no shirt, no person, no frame, no shadow halo).",
    "Keep it original: do not reproduce protected characters, brands, logos or exact costumes, and do not imitate a specific Roblox creator.",
    input.allowText
      ? "Only draw the exact words or numbers the user asked for; spell them correctly and keep them readable."
      : "Do NOT draw any letters, words, numbers or logos — the user did not ask for text.",
    "No watermark, no border.",
  ].join("\n");
}

// Design sheet for items that do not fit any official classic template
// (hats, backpacks, shoes, gloves, belts, full-body suits ...). It is a
// downloadable design reference for Roblox Studio or 3D/UGC, not a classic
// template and not Roblox-approved.
export function buildDesignSheetPrompt(input: {
  itemDescription: string;
  brief: string;
  allowText?: boolean;
  blueprint?: string;
  repairInstruction?: string;
}) {
  return [
    `Realistic design sheet illustration of ONE real-world item that a child wants to make: ${input.itemDescription}.`,
    `Design brief: ${input.brief}`,
    ...(input.blueprint ? ["Real-world item blueprint from the design stage (authoritative):", input.blueprint] : []),
    "Show the item alone as a standalone object: a clean front view on the left and a clean back view on the right, same scale, orthographic, like a professional product design sheet.",
    "Draw it like the real thing: correct shape and cut, believable materials (fabric weave, knit, leather grain, neoprene, ripstop, metal, plastic, rubber), real seams and stitching, pockets, fasteners (zippers, buckles, snaps, Velcro, lacing, adjustable straps), buttons, reflective bands where safety gear has them, and logos or emblems only where such an item really has them.",
    "Never replace the item's own construction with a generic hero graphic or unrelated motif.",
    "Quality bar: layered shading, clear value range, crisp readable shapes at avatar thumbnail size. No flat clip-art, no muddy colors.",
    "No person, no avatar, no mannequin, no hands, no background scene, no watermark, no border.",
    "Keep the concept original: do not reproduce protected characters, brands, logos, signature symbols or exact costumes, and do not imitate a specific Roblox creator.",
    input.allowText
      ? "Only draw the exact words or numbers the user asked for; spell them correctly and keep them readable."
      : "Do NOT draw any letters, words, numbers or logos — the user did not ask for text.",
    ...(input.repairInstruction
      ? [`Apply this change to the design: ${input.repairInstruction}`, "Preserve the rest of the established design."]
      : []),
  ].join("\n");
}
