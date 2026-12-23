import type { TemplateType } from "./design-state.ts";

export type ZoneRect = { key: string; label: string; left: number; top: number; width: number; height: number };
export const TEMPLATE_SIZE = { width: 585, height: 559 };

// Canonical Roblox R15 classic clothing template geometry (585x559).
// Derived from the official Roblox Classic-Clothing-Templates.zip
// (Template-Shirts-R15.png / Template-Pants-R15.png, see docs/ROBLOX_TEMPLATES.md).
// Mirrored on the server in artifacts/api-server/src/lib/clothing-templates.ts.
export const TEMPLATE_ZONES: Record<TemplateType, Record<string, ZoneRect>> = {
  shirt: {
    front: { key: "front", label: "Front", left: 231, top: 74, width: 128, height: 128 },
    back: { key: "back", label: "Back", left: 427, top: 74, width: 128, height: 128 },
    // Sleeves wrap the whole arm: four 64x128 faces in template order.
    left_sleeve: { key: "left_sleeve", label: "Left Sleeve", left: 308, top: 355, width: 256, height: 128 },
    right_sleeve: { key: "right_sleeve", label: "Right Sleeve", left: 19, top: 355, width: 256, height: 128 },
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

export function getZonesForTemplate(template: TemplateType): ZoneRect[] {
  return Object.values(TEMPLATE_ZONES[template]);
}

export function snapLayerToZone(input: { x: number; y: number; zone: ZoneRect }) {
  const { x, y, zone } = input;
  return {
    x: Math.min(zone.left + zone.width, Math.max(zone.left, x)),
    y: Math.min(zone.top + zone.height, Math.max(zone.top, y)),
  };
}
