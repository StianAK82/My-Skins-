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

const zoneDirections: Record<GarmentArtworkZone, string> = {
  front: "front torso panel, viewed straight on",
  back: "back torso panel, viewed straight on; coordinate its colors and motifs with the front",
  left_sleeve: "left sleeve panel, viewed flat; continue the garment design without repeating the front hero graphic",
  right_sleeve: "right sleeve panel, viewed flat; coordinate with the left sleeve while keeping details distinct",
  left_leg_front: "front of the left trouser leg, a tall narrow vertical panel",
  right_leg_front: "front of the right trouser leg, a tall narrow vertical panel coordinated with the left leg",
  left_leg_back: "back of the left trouser leg, a tall narrow vertical panel coordinated with the front",
  right_leg_back: "back of the right trouser leg, a tall narrow vertical panel coordinated with the other leg panels",
};

export function buildGarmentArtworkPrompt(input: {
  brief: string;
  zone: GarmentArtworkZone;
  repairInstruction?: string;
}) {
  return [
    "Create original, polished Roblox classic-clothing artwork for one UV region.",
    `Design brief: ${input.brief}`,
    `Exact region: ${zoneDirections[input.zone]}.`,
    "Fill the complete canvas with this region's fabric and design. Keep all details inside the panel, use clear color blocking and Roblox-thumbnail legibility, and preserve the same palette and visual language as the other garment regions.",
    "Keep the concept original; do not reproduce protected characters, logos, signature symbols, or exact costumes.",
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
