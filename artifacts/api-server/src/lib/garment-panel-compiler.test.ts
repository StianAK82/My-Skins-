import assert from "node:assert/strict";
import test from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { PNG } from "pngjs";
import { compileDesignSheetPng, compileProductArtwork, requiredPanelZones, SHIRT_PANEL_ZONES, PANTS_PANEL_ZONES, TSHIRT_MOTIF_SIZE, DESIGN_SHEET_SIZE } from "./garment-panel-compiler";

function solidPanel(color: string, width = 512, height = 512): string {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, width, height);
  return `data:image/png;base64,${canvas.toBuffer("image/png").toString("base64")}`;
}

function quarterPanel(colors: [string, string, string, string]): string {
  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext("2d");
  colors.forEach((color, index) => {
    ctx.fillStyle = color;
    ctx.fillRect(index * 128, 0, 128, 512);
  });
  return `data:image/png;base64,${canvas.toBuffer("image/png").toString("base64")}`;
}

function decode(data: Buffer): PNG {
  return PNG.sync.read(data);
}

function pixel(png: PNG, x: number, y: number): number[] {
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
}

const RED = [220, 30, 30, 255];
const GREEN = [30, 200, 60, 255];
const BLUE = [30, 60, 220, 255];
const GOLD = [230, 190, 40, 255];

test("shirt compiler maps each generated panel to its own official UV surface", async () => {
  const panels = { front: solidPanel("rgb(220,30,30)"), back: solidPanel("rgb(30,200,60)"), left_sleeve: solidPanel("rgb(30,60,220)"), right_sleeve: solidPanel("rgb(230,190,40)") };
  const compiled = await compileProductArtwork({ productKind: "classic_shirt", panels, baseColor: "#101010" });
  assert.equal(compiled.width, 585);
  assert.equal(compiled.height, 559);
  assert.equal(compiled.duplicateSurfaces.length, 0);
  const png = decode(compiled.png);
  assert.deepEqual(pixel(png, 231 + 64, 74 + 64), RED);
  assert.deepEqual(pixel(png, 427 + 64, 74 + 64), GREEN);
  assert.deepEqual(pixel(png, 308 + 128, 355 + 64), BLUE);
  assert.deepEqual(pixel(png, 19 + 128, 355 + 64), GOLD);
  // Torso side that no AI panel targets stays the plain garment base colour (not a copied surface).
  assert.deepEqual(pixel(png, 180, 140), [16, 16, 16, 255]);
  assert.equal(compiled.panelHashes.front?.length, 64);
});

test("sleeve panels wrap as four distinct arm faces", async () => {
  const panels = {
    front: solidPanel("rgb(10,10,10)"),
    back: solidPanel("rgb(20,20,20)"),
    left_sleeve: quarterPanel(["rgb(220,30,30)", "rgb(30,200,60)", "rgb(30,60,220)", "rgb(230,190,40)"]),
    right_sleeve: quarterPanel(["rgb(230,190,40)", "rgb(30,60,220)", "rgb(30,200,60)", "rgb(220,30,30)"]),
  };
  const compiled = await compileProductArtwork({ productKind: "classic_shirt", panels });
  const png = decode(compiled.png);
  assert.deepEqual([0, 1, 2, 3].map((i) => pixel(png, 308 + i * 64 + 32, 355 + 64)), [RED, GREEN, BLUE, GOLD]);
  assert.deepEqual([0, 1, 2, 3].map((i) => pixel(png, 19 + i * 64 + 32, 355 + 64)), [GOLD, BLUE, GREEN, RED]);
});

test("missing or copied surfaces are rejected instead of filled", async () => {
  assert.deepEqual(requiredPanelZones("classic_shirt"), SHIRT_PANEL_ZONES);
  assert.deepEqual(requiredPanelZones("classic_pants"), PANTS_PANEL_ZONES);
  await assert.rejects(
    () => compileProductArtwork({ productKind: "classic_shirt", panels: { front: solidPanel("rgb(200,10,10)"), back: solidPanel("rgb(10,200,10)"), left_sleeve: solidPanel("rgb(10,10,200)") } }),
    /MISSING_SURFACE:right_sleeve/,
  );
  await assert.rejects(
    () => compileProductArtwork({
      productKind: "classic_shirt",
      panels: { front: solidPanel("rgb(200,10,10)"), back: solidPanel("rgb(200,10,10)"), left_sleeve: solidPanel("rgb(10,10,200)"), right_sleeve: solidPanel("rgb(230,190,40)") },
    }),
    /DUPLICATE_SURFACE_ARTWORK:front=back/,
  );
});

test("pants compiler fills the 585x559 pants template with four leg panels", async () => {
  const panels = {
    left_leg_front: solidPanel("rgb(220,30,30)", 1024, 1536),
    right_leg_front: solidPanel("rgb(30,200,60)", 1024, 1536),
    left_leg_back: solidPanel("rgb(30,60,220)", 1024, 1536),
    right_leg_back: solidPanel("rgb(230,190,40)", 1024, 1536),
  };
  const compiled = await compileProductArtwork({ productKind: "classic_pants", panels, baseColor: "#1e293b" });
  const png = decode(compiled.png);
  assert.deepEqual(pixel(png, 308 + 32, 355 + 64), RED);
  assert.deepEqual(pixel(png, 217 + 32, 355 + 64), GREEN);
  assert.deepEqual(pixel(png, 440 + 32, 355 + 64), BLUE);
  assert.deepEqual(pixel(png, 85 + 32, 355 + 64), GOLD);
  assert.deepEqual(pixel(png, 231 + 64, 74 + 64), [30, 41, 59, 255]);
});

test("T-shirt motif compiles to a 512x512 transparent PNG", async () => {
  const canvas = createCanvas(1024, 1024);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgb(240,90,20)";
  ctx.fillRect(362, 362, 300, 300);
  const motif = `data:image/png;base64,${canvas.toBuffer("image/png").toString("base64")}`;
  const compiled = await compileProductArtwork({ productKind: "tshirt_motif", panels: { front: motif } });
  assert.equal(compiled.width, TSHIRT_MOTIF_SIZE);
  assert.equal(compiled.height, TSHIRT_MOTIF_SIZE);
  const png = decode(compiled.png);
  assert.deepEqual(pixel(png, 256, 256), [240, 90, 20, 255]);
  assert.equal(pixel(png, 4, 4)[3], 0);
});

test("design sheet for non-template items compiles to a 1024x1024 transparent PNG", async () => {
  const canvas = createCanvas(1024, 1024);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgb(40,120,220)";
  ctx.fillRect(256, 256, 512, 512);
  const sheet = `data:image/png;base64,${canvas.toBuffer("image/png").toString("base64")}`;
  const compiled = await compileDesignSheetPng({ sheet });
  assert.equal(compiled.width, DESIGN_SHEET_SIZE);
  assert.equal(compiled.height, DESIGN_SHEET_SIZE);
  assert.equal(compiled.sha256.length, 64);
  const png = decode(compiled.png);
  assert.deepEqual(pixel(png, 512, 512), [40, 120, 220, 255]);
  assert.equal(pixel(png, 8, 8)[3], 0);
  await assert.rejects(() => compileDesignSheetPng({ sheet: "https://example.com/item.png" }), /INVALID_SURFACE_SOURCE:design_sheet/);
});
