import { OFFICIAL_PANELS, TEMPLATE_SIZE, TEMPLATE_ZONES, facesForZone } from "./templates";

const PANTS_ARTWORK_ZONES = ["left_leg_front", "right_leg_front", "left_leg_back", "right_leg_back"] as const;

/** Files that together make up one complete classic outfit. */
export type OutfitFiles = {
  shirt: string; // full 585x559 shirt template PNG
  pants?: string; // full 585x559 pants template PNG
  tshirt?: string; // square motif PNG (classic t-shirt)
};

export type AccessorySize = "small" | "medium" | "large";

/** Semantic accessory size used consistently by generation, revisions and 3D preview. */
export function accessoryPreviewScale(size: AccessorySize | undefined): number {
  if (size === "large") return 1.35;
  if (size === "small") return 0.75;
  return 1;
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** Pick the darkest palette color as pants base, and a brighter one as accent. */
export function pickPantsColors(palette: string[]): { base: string; accent: string } {
  const valid = palette.filter((c) => /^#?[0-9a-f]{6}$/i.test(c.trim()));
  if (valid.length === 0) return { base: "#1e293b", accent: "#64748b" };
  const sorted = [...valid].sort((a, b) => luminance(a) - luminance(b));
  const base = sorted[0];
  const accent = sorted[sorted.length - 1] === base ? "#e2e8f0" : sorted[sorted.length - 1];
  return { base, accent };
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Render a Roblox classic pants template PNG that matches the outfit:
 * base color everywhere, an accent stripe down the outside of each leg,
 * and (optionally) a small version of the AI motif on the right leg.
 */
export async function renderPantsTexture(input: {
  base: string;
  accent: string;
  motifUrl?: string;
  fabricUrl?: string;
  panels?: Partial<Record<(typeof PANTS_ARTWORK_ZONES)[number], string>>;
}): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = TEMPLATE_SIZE.width;
  canvas.height = TEMPLATE_SIZE.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = input.base;
  for (const panel of OFFICIAL_PANELS.pants) {
    ctx.fillRect(panel.left, panel.top, panel.width, panel.height);
  }

  const zones = TEMPLATE_ZONES.pants;
  const legs = [zones.left_leg_front, zones.right_leg_front, zones.left_leg_back, zones.right_leg_back];

  if (input.panels && Object.keys(input.panels).length > 0) {
    for (const zoneKey of PANTS_ARTWORK_ZONES) {
      const imageUrl = input.panels[zoneKey];
      if (!imageUrl) throw new Error(`Missing generated pants artwork for ${zoneKey}`);
      const image = await loadImage(imageUrl);
      if (!image) throw new Error(`Unable to load generated pants artwork for ${zoneKey}`);
      const sourceWidth = image.naturalWidth || image.width;
      const sourceHeight = image.naturalHeight || image.height;
      for (const zone of facesForZone("pants", zoneKey)) {
        const scale = Math.max(zone.width / sourceWidth, zone.height / sourceHeight);
        const width = sourceWidth * scale;
        const height = sourceHeight * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(zone.left, zone.top, zone.width, zone.height);
        ctx.clip();
        ctx.drawImage(image, zone.left + (zone.width - width) / 2, zone.top + (zone.height - height) / 2, width, height);
        ctx.restore();
      }
    }
  } else {
    // Keep the legacy fabric path for saved designs that predate per-zone art.
    const fabricImg = input.fabricUrl ? await loadImage(input.fabricUrl) : null;
    if (fabricImg) {
      for (const zone of Object.values(zones)) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(zone.left, zone.top, zone.width, zone.height);
        ctx.clip();
        const size = Math.max(zone.width, zone.height);
        ctx.drawImage(fabricImg, zone.left + zone.width / 2 - size / 2, zone.top + zone.height / 2 - size / 2, size, size);
        ctx.restore();
      }
    } else {
      // Accent stripe down the outer edge of each leg + waistband bar.
      ctx.fillStyle = input.accent;
      for (const leg of legs) {
        if (!leg) continue;
        const stripeW = 12;
        const outerLeft = leg.key.startsWith("left") ? leg.left : leg.left + leg.width - stripeW;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(outerLeft, leg.top, stripeW, leg.height);
        ctx.globalAlpha = 0.5;
        ctx.fillRect(leg.left, leg.top, leg.width, 8);
        ctx.globalAlpha = 1;
      }
    }
  }

  // Small motif on the right leg front, if we have one.
  if (input.motifUrl && (!input.panels || Object.keys(input.panels).length === 0)) {
    const img = await loadImage(input.motifUrl);
    const leg = zones.right_leg_front;
    if (img && leg) {
      const size = Math.min(leg.width, leg.height) * 0.6;
      ctx.save();
      ctx.beginPath();
      ctx.rect(leg.left, leg.top, leg.width, leg.height);
      ctx.clip();
      ctx.drawImage(img, leg.left + (leg.width - size) / 2, leg.top + leg.height * 0.15, size, size);
      ctx.restore();
    }
  }

  return canvas.toDataURL("image/png");
}

/** Downscale the AI motif to a square PNG suitable as a classic t-shirt (and for storage). */
export async function renderTShirtTexture(motifUrl: string, size = 512): Promise<string | undefined> {
  const img = await loadImage(motifUrl);
  if (!img) return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  ctx.drawImage(img, 0, 0, size, size);
  return canvas.toDataURL("image/png");
}

/** Parse a stored pending outfit; accepts the legacy plain-data-URL format too. */
export function parsePendingOutfit(raw: string): OutfitFiles | null {
  if (raw.startsWith("data:")) return { shirt: raw };
  try {
    const parsed = JSON.parse(raw) as OutfitFiles;
    if (typeof parsed.shirt === "string" && parsed.shirt.startsWith("data:")) return parsed;
  } catch {
    /* fall through */
  }
  return null;
}
