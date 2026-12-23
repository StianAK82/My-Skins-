import { createHash } from "crypto";
import { createCanvas, loadImage, type Image, type SKRSContext2D } from "@napi-rs/canvas";
import { TEMPLATE_SIZE, TEMPLATE_ZONES } from "./clothing-templates";

// Deterministic compiler for AI-generated classic clothing artwork.
// Every required UV surface must be supplied by its own AI-generated panel.
// Missing surfaces are never filled by copying another surface, and two
// surfaces may never contain the same artwork.

export type AiProductKind = "classic_shirt" | "classic_pants" | "tshirt_motif";
export type ShirtPanelZone = "front" | "back" | "left_sleeve" | "right_sleeve";
export type PantsPanelZone = "left_leg_front" | "right_leg_front" | "left_leg_back" | "right_leg_back";
export type ProductPanelZone = ShirtPanelZone | PantsPanelZone;

export const SHIRT_PANEL_ZONES: readonly ShirtPanelZone[] = ["front", "back", "left_sleeve", "right_sleeve"];
export const PANTS_PANEL_ZONES: readonly PantsPanelZone[] = ["left_leg_front", "right_leg_front", "left_leg_back", "right_leg_back"];
export const TSHIRT_MOTIF_SIZE = 512;
export const DESIGN_SHEET_SIZE = 1024;

export function requiredPanelZones(productKind: AiProductKind): readonly ProductPanelZone[] {
  if (productKind === "classic_shirt") return SHIRT_PANEL_ZONES;
  if (productKind === "classic_pants") return PANTS_PANEL_ZONES;
  // One motif panel; it is stored under the "front" slot.
  return ["front"];
}

export type CompiledProductArtwork = {
  productKind: AiProductKind;
  png: Buffer;
  sha256: string;
  mimeType: "image/png";
  width: number;
  height: number;
  byteSize: number;
  panelHashes: Partial<Record<ProductPanelZone, string>>;
  /** Zones that received an identical image hash. Must always be empty for READY. */
  duplicateSurfaces: Array<[ProductPanelZone, ProductPanelZone]>;
};

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/** Only inline data URLs are accepted (same SSRF rule as clothing-compiler). */
export function isAllowedPanelSource(src: string): boolean {
  return typeof src === "string" && src.startsWith("data:image/");
}

async function decodePanel(src: string | undefined, zone: string): Promise<{ image: Image; hash: string }> {
  if (!src) throw new Error(`MISSING_SURFACE:${zone}`);
  if (!isAllowedPanelSource(src)) throw new Error(`INVALID_SURFACE_SOURCE:${zone}`);
  const buffer = Buffer.from(src.split(",")[1] ?? "", "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error(`INVALID_SURFACE_SIZE:${zone}`);
  let image: Image;
  try {
    image = await loadImage(buffer);
  } catch {
    throw new Error(`UNDECODABLE_SURFACE:${zone}`);
  }
  if (!image.width || !image.height) throw new Error(`UNDECODABLE_SURFACE:${zone}`);
  // Normalised 16x16 signature catches re-encoded copies of the same artwork.
  const sig = createCanvas(16, 16);
  const sctx = sig.getContext("2d");
  drawCover(sctx, image, 0, 0, 16, 16);
  const hash = createHash("sha256").update(sig.data()).digest("hex");
  return { image, hash };
}

function drawCover(ctx: SKRSContext2D, image: Image, dx: number, dy: number, dw: number, dh: number) {
  const scale = Math.max(dw / image.width, dh / image.height);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (image.width - sw) / 2;
  const sy = (image.height - sh) / 2;
  ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
}

/** Draw the four vertical quarters of a sleeve panel into the four arm faces (left to right). */
function drawSleeveBand(ctx: SKRSContext2D, image: Image, bandLeft: number, top: number) {
  const quarter = image.width / 4;
  for (let index = 0; index < 4; index += 1) {
    const faceLeft = bandLeft + index * 64;
    const scale = Math.max(64 / quarter, 128 / image.height);
    const sw = 64 / scale;
    const sh = 128 / scale;
    const sx = index * quarter + (quarter - sw) / 2;
    const sy = (image.height - sh) / 2;
    ctx.drawImage(image, sx, sy, sw, sh, faceLeft, top, 64, 128);
  }
}

/**
 * Deterministic 1024x1024 PNG wrapper for a standalone realistic item design
 * sheet (items that do not fit any official classic template). This is a
 * design reference for Roblox Studio or 3D/UGC, not a classic upload file.
 */
export async function compileDesignSheetPng(input: { sheet: string }): Promise<{
  png: Buffer;
  sha256: string;
  mimeType: "image/png";
  width: number;
  height: number;
  byteSize: number;
}> {
  if (!isAllowedPanelSource(input.sheet)) throw new Error("INVALID_SURFACE_SOURCE:design_sheet");
  const buffer = Buffer.from(input.sheet.split(",")[1] ?? "", "base64");
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) throw new Error("INVALID_SURFACE_SIZE:design_sheet");
  let image: Image;
  try {
    image = await loadImage(buffer);
  } catch {
    throw new Error("UNDECODABLE_SURFACE:design_sheet");
  }
  if (!image.width || !image.height) throw new Error("UNDECODABLE_SURFACE:design_sheet");
  const canvas = createCanvas(DESIGN_SHEET_SIZE, DESIGN_SHEET_SIZE);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, DESIGN_SHEET_SIZE, DESIGN_SHEET_SIZE);
  const scale = Math.min(DESIGN_SHEET_SIZE / image.width, DESIGN_SHEET_SIZE / image.height);
  const dw = image.width * scale;
  const dh = image.height * scale;
  ctx.drawImage(image, (DESIGN_SHEET_SIZE - dw) / 2, (DESIGN_SHEET_SIZE - dh) / 2, dw, dh);
  const png = canvas.toBuffer("image/png");
  return {
    png,
    sha256: createHash("sha256").update(png).digest("hex"),
    mimeType: "image/png",
    width: DESIGN_SHEET_SIZE,
    height: DESIGN_SHEET_SIZE,
    byteSize: png.length,
  };
}

export function findDuplicateSurfaces(
  hashes: Partial<Record<ProductPanelZone, string>>,
): Array<[ProductPanelZone, ProductPanelZone]> {
  const entries = Object.entries(hashes).filter((entry): entry is [ProductPanelZone, string] => Boolean(entry[1]));
  const duplicates: Array<[ProductPanelZone, ProductPanelZone]> = [];
  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      if (entries[i][1] === entries[j][1]) duplicates.push([entries[i][0], entries[j][0]]);
    }
  }
  return duplicates;
}

export async function compileProductArtwork(input: {
  productKind: AiProductKind;
  panels: Partial<Record<ProductPanelZone, string>>;
  /** Garment base colour for areas the design brief leaves plain (torso sides, arm ends...). */
  baseColor?: string;
}): Promise<CompiledProductArtwork> {
  if (input.productKind === "tshirt_motif") {
    const motifSource = input.panels.front ?? input.panels.left_leg_front;
    const { image } = await decodePanel(motifSource, "motif");
    const canvas = createCanvas(TSHIRT_MOTIF_SIZE, TSHIRT_MOTIF_SIZE);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, TSHIRT_MOTIF_SIZE, TSHIRT_MOTIF_SIZE);
    drawCover(ctx, image, 0, 0, TSHIRT_MOTIF_SIZE, TSHIRT_MOTIF_SIZE);
    const png = canvas.toBuffer("image/png");
    return {
      productKind: input.productKind,
      png,
      sha256: createHash("sha256").update(png).digest("hex"),
      mimeType: "image/png",
      width: TSHIRT_MOTIF_SIZE,
      height: TSHIRT_MOTIF_SIZE,
      byteSize: png.length,
      panelHashes: { front: createHash("sha256").update(png).digest("hex") },
      duplicateSurfaces: [],
    };
  }

  const templateType = input.productKind === "classic_pants" ? "pants" : "shirt";
  const zones = TEMPLATE_ZONES[templateType];
  const required = requiredPanelZones(input.productKind);
  // Fail before drawing if a required surface is missing: never copy a surface.
  for (const zone of required) {
    if (!input.panels[zone]) throw new Error(`MISSING_SURFACE:${zone}`);
  }
  const decoded = new Map<ProductPanelZone, { image: Image; hash: string }>();
  const panelHashes: Partial<Record<ProductPanelZone, string>> = {};
  for (const zone of required) {
    const panel = await decodePanel(input.panels[zone], zone);
    decoded.set(zone, panel);
    panelHashes[zone] = panel.hash;
  }
  const duplicateSurfaces = findDuplicateSurfaces(panelHashes);
  if (duplicateSurfaces.length > 0) {
    throw new Error(`DUPLICATE_SURFACE_ARTWORK:${duplicateSurfaces.map((pair) => pair.join("=")).join(",")}`);
  }

  const canvas = createCanvas(TEMPLATE_SIZE.width, TEMPLATE_SIZE.height);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height);
  ctx.fillStyle = input.baseColor ?? "#334155";
  ctx.fillRect(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height);

  for (const zone of required) {
    const panel = decoded.get(zone)!;
    const rect = zones[zone];
    if (!rect) throw new Error(`MISSING_TEMPLATE_ZONE:${zone}`);
    if (zone === "left_sleeve" || zone === "right_sleeve") {
      drawSleeveBand(ctx, panel.image, rect.left, rect.top);
    } else {
      drawCover(ctx, panel.image, rect.left, rect.top, rect.width, rect.height);
    }
  }

  const png = canvas.toBuffer("image/png");
  const sha256 = createHash("sha256").update(png).digest("hex");
  return {
    productKind: input.productKind,
    png,
    sha256,
    mimeType: "image/png",
    width: TEMPLATE_SIZE.width,
    height: TEMPLATE_SIZE.height,
    byteSize: png.length,
    panelHashes,
    duplicateSurfaces,
  };
}
