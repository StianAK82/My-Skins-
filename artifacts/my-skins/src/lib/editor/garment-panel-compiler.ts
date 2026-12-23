import { TEMPLATE_SIZE, TEMPLATE_ZONES } from "./templates.ts";

// Deterministic client compiler for AI-generated classic clothing artwork.
// Mirrors artifacts/api-server/src/lib/garment-panel-compiler.ts so the PNG
// shown in the preview and the PNG the child downloads are the exact same file.
// Every required UV surface must come from its own AI-generated panel: a
// missing surface is never filled by copying another surface.

export type ExportProductKind = "classic_shirt" | "classic_pants" | "tshirt_motif";
export type ShirtPanelZone = "front" | "back" | "left_sleeve" | "right_sleeve";
export type PantsPanelZone = "left_leg_front" | "right_leg_front" | "left_leg_back" | "right_leg_back";
export type ProductPanelZone = ShirtPanelZone | PantsPanelZone;

export const SHIRT_PANEL_ZONES: readonly ShirtPanelZone[] = ["front", "back", "left_sleeve", "right_sleeve"];
export const PANTS_PANEL_ZONES: readonly PantsPanelZone[] = ["left_leg_front", "right_leg_front", "left_leg_back", "right_leg_back"];
export const TSHIRT_MOTIF_SIZE = 512;
export const DESIGN_SHEET_SIZE = 1024;

export function requiredPanelZones(productKind: ExportProductKind): readonly ProductPanelZone[] {
  if (productKind === "classic_shirt") return SHIRT_PANEL_ZONES;
  if (productKind === "classic_pants") return PANTS_PANEL_ZONES;
  return ["front"];
}

export function exportedArtworkSize(productKind: ExportProductKind): { width: number; height: number } {
  return productKind === "tshirt_motif"
    ? { width: TSHIRT_MOTIF_SIZE, height: TSHIRT_MOTIF_SIZE }
    : { width: TEMPLATE_SIZE.width, height: TEMPLATE_SIZE.height };
}

export function artworkFileName(productKind: ExportProductKind | "accessory"): string {
  if (productKind === "classic_pants") return "my-skins-bukse.png";
  if (productKind === "tshirt_motif") return "my-skins-tskjorte-motiv.png";
  if (productKind === "accessory") return "my-skins-tilbehor-forhandsvisning.png";
  return "my-skins-skjorte.png";
}

/** Downloadable design sheet for items that do not fit a classic Roblox template. */
export function designSheetFileName(): string {
  return "my-skins-designark.png";
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, dx: number, dy: number, dw: number, dh: number) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = Math.max(dw / width, dh / height);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (width - sw) / 2;
  const sy = (height - sh) / 2;
  ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawSleeveBand(ctx: CanvasRenderingContext2D, image: HTMLImageElement, bandLeft: number, top: number) {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const quarter = width / 4;
  for (let index = 0; index < 4; index += 1) {
    const faceLeft = bandLeft + index * 64;
    const scale = Math.max(64 / quarter, 128 / height);
    const sw = 64 / scale;
    const sh = 128 / scale;
    const sx = index * quarter + (quarter - sw) / 2;
    const sy = (height - sh) / 2;
    ctx.drawImage(image, sx, sy, sw, sh, faceLeft, top, 64, 128);
  }
}

function panelSignature(image: HTMLImageElement): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    drawCover(ctx, image, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let hash = 2166136261;
    for (let i = 0; i < data.length; i += 1) {
      hash ^= data[i];
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return hash.toString(16);
  } catch {
    return "";
  }
}

export type CompiledArtwork = {
  productKind: ExportProductKind | "design_sheet";
  png: string;
  width: number;
  height: number;
  mimeType: "image/png";
  panelZones: ProductPanelZone[];
};

/** Compiles generated panels into the official Roblox template file. */
export async function compileProductArtwork(input: {
  productKind: ExportProductKind;
  panels: Partial<Record<ProductPanelZone, string>>;
  baseColor?: string;
}): Promise<CompiledArtwork> {
  if (input.productKind === "tshirt_motif") {
    const src = input.panels.front;
    if (!src) throw new Error("MISSING_SURFACE:motif");
    const image = await loadImage(src);
    if (!image) throw new Error("UNDECODABLE_SURFACE:motif");
    const canvas = document.createElement("canvas");
    canvas.width = TSHIRT_MOTIF_SIZE;
    canvas.height = TSHIRT_MOTIF_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("CANVAS_UNAVAILABLE");
    ctx.clearRect(0, 0, TSHIRT_MOTIF_SIZE, TSHIRT_MOTIF_SIZE);
    drawCover(ctx, image, 0, 0, TSHIRT_MOTIF_SIZE, TSHIRT_MOTIF_SIZE);
    return {
      productKind: input.productKind,
      png: canvas.toDataURL("image/png"),
      width: TSHIRT_MOTIF_SIZE,
      height: TSHIRT_MOTIF_SIZE,
      mimeType: "image/png",
      panelZones: ["front"],
    };
  }

  const template = input.productKind === "classic_pants" ? "pants" : "shirt";
  const zones = TEMPLATE_ZONES[template];
  const required = requiredPanelZones(input.productKind) as readonly ShirtPanelZone[] | readonly PantsPanelZone[];
  const decoded = new Map<ProductPanelZone, HTMLImageElement>();
  const signatures = new Map<ProductPanelZone, string>();
  for (const zone of required) {
    const src = input.panels[zone];
    if (!src) throw new Error(`MISSING_SURFACE:${zone}`);
    const image = await loadImage(src);
    if (!image) throw new Error(`UNDECODABLE_SURFACE:${zone}`);
    decoded.set(zone, image);
    const signature = panelSignature(image);
    if (signature) {
      for (const [otherZone, otherSignature] of signatures) {
        if (otherSignature === signature) throw new Error(`DUPLICATE_SURFACE_ARTWORK:${otherZone}=${zone}`);
      }
      signatures.set(zone, signature);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = TEMPLATE_SIZE.width;
  canvas.height = TEMPLATE_SIZE.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS_UNAVAILABLE");
  ctx.clearRect(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height);
  ctx.fillStyle = input.baseColor ?? "#334155";
  ctx.fillRect(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height);

  for (const zone of required) {
    const rect = zones[zone];
    if (!rect) throw new Error(`MISSING_TEMPLATE_ZONE:${zone}`);
    const image = decoded.get(zone)!;
    if (zone === "left_sleeve" || zone === "right_sleeve") drawSleeveBand(ctx, image, rect.left, rect.top);
    else drawCover(ctx, image, rect.left, rect.top, rect.width, rect.height);
  }

  return {
    productKind: input.productKind,
    png: canvas.toDataURL("image/png"),
    width: TEMPLATE_SIZE.width,
    height: TEMPLATE_SIZE.height,
    mimeType: "image/png",
    panelZones: [...required] as ProductPanelZone[],
  };
}

/** Deterministic 1024x1024 PNG wrapper for a standalone realistic item design sheet. */
export async function compileDesignSheet(input: { sheet: string }): Promise<CompiledArtwork> {
  const image = await loadImage(input.sheet);
  if (!image) throw new Error("UNDECODABLE_SURFACE:design_sheet");
  const canvas = document.createElement("canvas");
  canvas.width = DESIGN_SHEET_SIZE;
  canvas.height = DESIGN_SHEET_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS_UNAVAILABLE");
  ctx.clearRect(0, 0, DESIGN_SHEET_SIZE, DESIGN_SHEET_SIZE);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = Math.min(DESIGN_SHEET_SIZE / width, DESIGN_SHEET_SIZE / height);
  const dw = width * scale;
  const dh = height * scale;
  ctx.drawImage(image, (DESIGN_SHEET_SIZE - dw) / 2, (DESIGN_SHEET_SIZE - dh) / 2, dw, dh);
  return {
    productKind: "design_sheet",
    png: canvas.toDataURL("image/png"),
    width: DESIGN_SHEET_SIZE,
    height: DESIGN_SHEET_SIZE,
    mimeType: "image/png",
    panelZones: [],
  };
}

/** 585x559 preview atlas that puts a classic T-shirt motif on the front torso. */
export async function compileTshirtPreviewAtlas(input: { motifUrl: string; baseColor?: string }): Promise<string> {
  const image = await loadImage(input.motifUrl);
  if (!image) throw new Error("UNDECODABLE_SURFACE:motif");
  const canvas = document.createElement("canvas");
  canvas.width = TEMPLATE_SIZE.width;
  canvas.height = TEMPLATE_SIZE.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS_UNAVAILABLE");
  ctx.fillStyle = input.baseColor ?? "#f1f5f9";
  ctx.fillRect(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height);
  const zone = TEMPLATE_ZONES.shirt.front;
  ctx.save();
  ctx.beginPath();
  ctx.rect(zone.left, zone.top, zone.width, zone.height);
  ctx.clip();
  ctx.drawImage(image, zone.left, zone.top, zone.width, zone.height);
  ctx.restore();
  return canvas.toDataURL("image/png");
}
