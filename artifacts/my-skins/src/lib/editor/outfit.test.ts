import assert from "node:assert/strict";
import test from "node:test";
import { renderPantsTexture } from "./outfit.ts";

test("pants export places each independently generated panel in its own Roblox UV region", async () => {
  const previousImage = globalThis.Image;
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const drawCalls: unknown[][] = [];
  const context = {
    fillStyle: "",
    globalAlpha: 1,
    fillRect() {},
    clearRect() {},
    save() {},
    beginPath() {},
    rect() {},
    clip() {},
    drawImage(...args: unknown[]) { drawCalls.push(args); },
    restore() {},
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext() { return context; },
    toDataURL() { return "data:image/png;base64,compiled-pants"; },
  };
  class LoadedImage {
    onload: null | (() => void) = null;
    onerror: null | (() => void) = null;
    naturalWidth = 1024;
    naturalHeight = 1536;
    width = 1024;
    height = 1536;
    set src(_value: string) { this.onload?.(); }
  }
  globalThis.Image = LoadedImage as unknown as typeof Image;
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });

  try {
    const result = await renderPantsTexture({
      base: "#1e293b",
      accent: "#64748b",
      panels: {
        left_leg_front: "front-left",
        right_leg_front: "front-right",
        left_leg_back: "back-left",
        right_leg_back: "back-right",
      },
    });
    assert.equal(result, "data:image/png;base64,compiled-pants");
    assert.equal(canvas.width, 585);
    assert.equal(canvas.height, 559);
    const origins = drawCalls.map(([, x, y]) => `${x},${y}`);
    assert.equal(origins.some((origin) => origin.startsWith("308,") || origin.includes(",355")), true);
    assert.equal(drawCalls.some(([, x, y]) => Number(x) <= 308 && Number(y) <= 355 && Number(x) + 90 >= 308), true);
    assert.equal(drawCalls.some(([, x, y]) => Number(y) === 355 || Number(y) < 355), true);
    assert.equal(drawCalls.length >= 4, true);
  } finally {
    globalThis.Image = previousImage;
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
