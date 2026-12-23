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
    assert.equal(drawCalls.length, 4);
    // Official R15 pants template leg faces (64x128 each): F left, F right, B left, B right.
    assert.deepEqual(
      drawCalls.map(([, x, y, width, height]) => [Math.round(Number(x) + Number(width) / 2), Number(y), Number(height)]),
      [
        [340, 355, 128],
        [249, 355, 128],
        [472, 355, 128],
        [117, 355, 128],
      ],
    );
    for (const [, , , width] of drawCalls) assert.ok(Number(width) >= 64);
  } finally {
    globalThis.Image = previousImage;
    if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
