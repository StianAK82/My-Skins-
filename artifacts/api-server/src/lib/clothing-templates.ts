// Canonical Roblox Classic Clothing template geometry (585x559, R15).
// Derived from the official Roblox Classic-Clothing-Templates.zip
// (Template-Shirts-R15.png / Template-Pants-R15.png; source and checksums in
// docs/ROBLOX_TEMPLATES.md). Mirrors
// artifacts/my-skins/src/lib/editor/templates.ts so preview and the
// server-side compiler share the same pixel layout.

export type TemplateType = "shirt" | "pants";

export type ZoneRect = {
  key: string;
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

export const TEMPLATE_SIZE = { width: 585, height: 559 } as const;

/** Four 64x128 faces that make up one arm (or leg) in official template order. */
const ARM_FACES = { width: 64, height: 128 } as const;

export const TEMPLATE_ZONES: Record<TemplateType, Record<string, ZoneRect>> = {
  shirt: {
    front: { key: "front", label: "Front", left: 231, top: 74, width: 128, height: 128 },
    back: { key: "back", label: "Back", left: 427, top: 74, width: 128, height: 128 },
    // Official arm columns: LEFT ARM x=308..571 (F,L,B,R), RIGHT ARM x=19..282 (L,B,R,F).
    left_sleeve: { key: "left_sleeve", label: "Left Sleeve", left: 308, top: 355, width: 256, height: ARM_FACES.height },
    right_sleeve: { key: "right_sleeve", label: "Right Sleeve", left: 19, top: 355, width: 256, height: ARM_FACES.height },
    left_leg_front: { key: "left_leg_front", label: "Left Leg Front", left: 308, top: 355, width: 64, height: 128 },
    right_leg_front: { key: "right_leg_front", label: "Right Leg Front", left: 217, top: 355, width: 64, height: 128 },
    left_leg_back: { key: "left_leg_back", label: "Left Leg Back", left: 440, top: 355, width: 64, height: 128 },
    right_leg_back: { key: "right_leg_back", label: "Right Leg Back", left: 85, top: 355, width: 64, height: 128 },
  },
  pants: {
    front: { key: "front", label: "Front", left: 231, top: 74, width: 128, height: 128 },
    back: { key: "back", label: "Back", left: 427, top: 74, width: 128, height: 128 },
    left_sleeve: { key: "left_sleeve", label: "Left Hip", left: 361, top: 74, width: 64, height: 128 },
    right_sleeve: { key: "right_sleeve", label: "Right Hip", left: 165, top: 74, width: 64, height: 128 },
    left_leg_front: { key: "left_leg_front", label: "Left Leg Front", left: 308, top: 355, width: 64, height: 128 },
    right_leg_front: { key: "right_leg_front", label: "Right Leg Front", left: 217, top: 355, width: 64, height: 128 },
    left_leg_back: { key: "left_leg_back", label: "Left Leg Back", left: 440, top: 355, width: 64, height: 128 },
    right_leg_back: { key: "right_leg_back", label: "Right Leg Back", left: 85, top: 355, width: 64, height: 128 },
  },
};

// Zones that must have opaque pixel coverage for each artifact class.
export const REQUIRED_COVERAGE_ZONES: Record<TemplateType, string[]> = {
  shirt: ["front", "back", "left_sleeve", "right_sleeve"],
  pants: ["front", "back", "left_sleeve", "right_sleeve", "left_leg_front", "right_leg_front", "left_leg_back", "right_leg_back"],
};
