import type { TemplateType } from "./design-state.ts";

export type ZoneRect = { key: string; label: string; left: number; top: number; width: number; height: number };
export const TEMPLATE_SIZE = { width: 585, height: 559 };

const rect = (key: string, label: string, left: number, top: number, width: number, height: number): ZoneRect => ({
  key, label, left, top, width, height,
});

// Official Roblox classic clothing UV panels measured from Template-Shirts-R15 / Template-Pants-R15 (585×559).
const TORSO = {
  up: rect("torso_up", "Torso Up", 231, 8, 128, 64),
  right: rect("torso_right", "Torso Right", 165, 74, 64, 128),
  front: rect("front", "Front", 231, 74, 128, 128),
  left: rect("torso_left", "Torso Left", 361, 74, 64, 128),
  back: rect("back", "Back", 427, 74, 128, 128),
  down: rect("torso_down", "Torso Down", 231, 204, 128, 64),
};

const RIGHT_LIMB = {
  up: rect("right_limb_up", "Right Limb Up", 217, 289, 64, 64),
  left: rect("right_limb_left", "Right Limb Left", 19, 355, 64, 128),
  back: rect("right_limb_back", "Right Limb Back", 85, 355, 64, 128),
  right: rect("right_limb_right", "Right Limb Right", 151, 355, 64, 128),
  front: rect("right_sleeve", "Right Sleeve", 217, 355, 64, 128),
  down: rect("right_limb_down", "Right Limb Down", 217, 485, 64, 64),
};

const LEFT_LIMB = {
  up: rect("left_limb_up", "Left Limb Up", 308, 289, 64, 64),
  front: rect("left_sleeve", "Left Sleeve", 308, 355, 64, 128),
  left: rect("left_limb_left", "Left Limb Left", 374, 355, 64, 128),
  back: rect("left_limb_back", "Left Limb Back", 440, 355, 64, 128),
  right: rect("left_limb_right", "Left Limb Right", 506, 355, 64, 128),
  down: rect("left_limb_down", "Left Limb Down", 308, 485, 64, 64),
};

export const OFFICIAL_PANELS: Record<TemplateType, ZoneRect[]> = {
  shirt: [...Object.values(TORSO), ...Object.values(RIGHT_LIMB), ...Object.values(LEFT_LIMB)],
  pants: [...Object.values(TORSO), ...Object.values(RIGHT_LIMB), ...Object.values(LEFT_LIMB)],
};

export const TEMPLATE_ZONES: Record<TemplateType, Record<string, ZoneRect>> = {
  shirt: {
    front: TORSO.front,
    back: TORSO.back,
    left_sleeve: LEFT_LIMB.front,
    right_sleeve: RIGHT_LIMB.front,
    left_leg_front: rect("left_leg_front", "Left Leg Front", 308, 355, 64, 128),
    right_leg_front: rect("right_leg_front", "Right Leg Front", 217, 355, 64, 128),
    left_leg_back: rect("left_leg_back", "Left Leg Back", 440, 355, 64, 128),
    right_leg_back: rect("right_leg_back", "Right Leg Back", 85, 355, 64, 128),
  },
  pants: {
    front: TORSO.front,
    back: TORSO.back,
    left_sleeve: TORSO.left,
    right_sleeve: TORSO.right,
    left_leg_front: rect("left_leg_front", "Left Leg Front", 308, 355, 64, 128),
    right_leg_front: rect("right_leg_front", "Right Leg Front", 217, 355, 64, 128),
    left_leg_back: rect("left_leg_back", "Left Leg Back", 440, 355, 64, 128),
    right_leg_back: rect("right_leg_back", "Right Leg Back", 85, 355, 64, 128),
  },
};

export const ZONE_COMPANIONS: Record<TemplateType, Record<string, ZoneRect[]>> = {
  shirt: {
    front: [TORSO.front, TORSO.up, TORSO.down, TORSO.left, TORSO.right],
    back: [TORSO.back],
    left_sleeve: Object.values(LEFT_LIMB),
    right_sleeve: Object.values(RIGHT_LIMB),
  },
  pants: {
    front: [TORSO.front, TORSO.up, TORSO.down, TORSO.left, TORSO.right],
    back: [TORSO.back],
    left_leg_front: Object.values(LEFT_LIMB),
    right_leg_front: Object.values(RIGHT_LIMB),
    left_leg_back: [LEFT_LIMB.back],
    right_leg_back: [RIGHT_LIMB.back],
  },
};

export function facesForZone(template: TemplateType, zoneKey: string): ZoneRect[] {
  return ZONE_COMPANIONS[template][zoneKey] ?? (TEMPLATE_ZONES[template][zoneKey] ? [TEMPLATE_ZONES[template][zoneKey]] : []);
}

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
