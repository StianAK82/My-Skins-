import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { PNG } from "pngjs";
import { TEMPLATE_SIZE, TEMPLATE_ZONES } from "./clothing-templates";

const RED = [226, 35, 26];
const BLUE = [0, 116, 189];
const YELLOW = [246, 183, 2];
const GREEN = [2, 183, 87];
const CYAN = [0, 162, 255];
const ORANGE = [246, 136, 2];

function officialTemplate(name: "shirts" | "pants"): PNG {
  const path = fileURLToPath(new URL(`../../../my-skins/public/templates/Template-${name === "shirts" ? "Shirts" : "Pants"}-R15.png`, import.meta.url));
  return PNG.sync.read(readFileSync(path));
}

function pixelAt(png: PNG, x: number, y: number): number[] {
  const index = (y * png.width + x) * 4;
  return [png.data[index], png.data[index + 1], png.data[index + 2]];
}

test("official Roblox R15 templates are the 585x559 files stored in the repo", () => {
  for (const name of ["shirts", "pants"] as const) {
    const png = officialTemplate(name);
    assert.equal(png.width, TEMPLATE_SIZE.width);
    assert.equal(png.height, TEMPLATE_SIZE.height);
  }
});

test("shirt template zones land on the official colour blocks", () => {
  const png = officialTemplate("shirts");
  const zones = TEMPLATE_ZONES.shirt;
  const centre = (key: string) => {
    const zone = zones[key];
    return pixelAt(png, zone.left + 8, zone.top + 8);
  };
  assert.deepEqual(centre("front"), RED);
  assert.deepEqual(centre("back"), BLUE);
  // Sleeve bands wrap four 64x128 faces in official template order.
  const leftBand = zones.left_sleeve;
  assert.deepEqual([0, 1, 2, 3].map((i) => pixelAt(png, leftBand.left + i * 64 + 8, leftBand.top + 8)), [RED, YELLOW, BLUE, GREEN]);
  const rightBand = zones.right_sleeve;
  assert.deepEqual([0, 1, 2, 3].map((i) => pixelAt(png, rightBand.left + i * 64 + 8, rightBand.top + 8)), [YELLOW, BLUE, GREEN, RED]);
  // Leg faces shared with the pants layout.
  assert.deepEqual(centre("left_leg_front"), RED);
  assert.deepEqual(centre("right_leg_front"), RED);
  assert.deepEqual(centre("left_leg_back"), BLUE);
  assert.deepEqual(centre("right_leg_back"), BLUE);
});

test("pants template zones land on the official colour blocks", () => {
  const png = officialTemplate("pants");
  const zones = TEMPLATE_ZONES.pants;
  const centre = (key: string) => {
    const zone = zones[key];
    return pixelAt(png, zone.left + 8, zone.top + 8);
  };
  assert.deepEqual(centre("front"), RED);
  assert.deepEqual(centre("back"), BLUE);
  assert.deepEqual(centre("left_sleeve"), YELLOW);
  assert.deepEqual(centre("right_sleeve"), GREEN);
  assert.deepEqual(centre("left_leg_front"), RED);
  assert.deepEqual(centre("right_leg_front"), RED);
  assert.deepEqual(centre("left_leg_back"), BLUE);
  assert.deepEqual(centre("right_leg_back"), BLUE);
  assert.deepEqual(pixelAt(png, 240, 16), CYAN);
  assert.deepEqual(pixelAt(png, 240, 212), ORANGE);
});
