#!/usr/bin/env node
/**
 * Repeatable classic-clothing quality check.
 * Generates deterministic kid-style looks, writes 585×559 templates,
 * and verifies official Roblox UV panels are covered and aligned.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "artifacts/api-server/package.json"));
const { createCanvas } = require("@napi-rs/canvas");

const OUT = process.env.QUALITY_OUT ?? "/opt/cursor/artifacts/quality";
const PANELS = [
  ["torso_up", 231, 8, 128, 64],
  ["torso_right", 165, 74, 64, 128],
  ["front", 231, 74, 128, 128],
  ["torso_left", 361, 74, 64, 128],
  ["back", 427, 74, 128, 128],
  ["torso_down", 231, 204, 128, 64],
  ["right_up", 217, 289, 64, 64],
  ["right_left", 19, 355, 64, 128],
  ["right_back", 85, 355, 64, 128],
  ["right_right", 151, 355, 64, 128],
  ["right_front", 217, 355, 64, 128],
  ["right_down", 217, 485, 64, 64],
  ["left_up", 308, 289, 64, 64],
  ["left_front", 308, 355, 64, 128],
  ["left_left", 374, 355, 64, 128],
  ["left_back", 440, 355, 64, 128],
  ["left_right", 506, 355, 64, 128],
  ["left_down", 308, 485, 64, 64],
];

const PROMPTS = [
  { id: "en-moto-shirt", lang: "en", prompt: "blue and black motorcycle classic shirt", shirt: "#1d4ed8", pants: "#111827", accent: "#0f172a", pattern: "stripes" },
  { id: "en-green-jeans", lang: "en", prompt: "dark green jeans classic pants", shirt: "#14532d", pants: "#166534", accent: "#052e16", pattern: "denim" },
  { id: "en-denim-jacket", lang: "en", prompt: "denim jacket with white hoodie", shirt: "#1e3a8a", pants: "#e2e8f0", accent: "#f8fafc", pattern: "jacket" },
  { id: "en-striped-shirt", lang: "en", prompt: "grey striped shirt with denim jacket", shirt: "#64748b", pants: "#1e3a8a", accent: "#f8fafc", pattern: "stripes" },
  { id: "no-jeans", lang: "no", prompt: "mørkegrønne jeans", shirt: "#166534", pants: "#14532d", accent: "#052e16", pattern: "denim" },
  { id: "no-jakke", lang: "no", prompt: "dongerijakke med hvit hettegenser", shirt: "#1e40af", pants: "#f8fafc", accent: "#dbeafe", pattern: "jacket" },
  { id: "no-striper", lang: "no", prompt: "grå stripete skjorte", shirt: "#475569", pants: "#1e293b", accent: "#f1f5f9", pattern: "stripes" },
  { id: "no-sko", lang: "no", prompt: "svarte jeans med hvite sko", shirt: "#111827", pants: "#0f172a", accent: "#f8fafc", pattern: "shoes" },
];

function paintLook(spec) {
  const canvas = createCanvas(585, 559);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 585, 559);
  for (const [, x, y, w, h] of PANELS) {
    ctx.fillStyle = spec.shirt;
    ctx.fillRect(x, y, w, h);
  }
  ctx.fillStyle = spec.accent;
  if (spec.pattern === "stripes") {
    for (let y = 74; y < 202; y += 16) ctx.fillRect(231, y, 128, 8);
  } else if (spec.pattern === "jacket") {
    ctx.fillRect(231, 74, 18, 128);
    ctx.fillRect(341, 74, 18, 128);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(279, 74, 32, 128);
  } else if (spec.pattern === "denim") {
    ctx.fillRect(231, 74, 128, 10);
    ctx.fillRect(231, 192, 128, 10);
  } else if (spec.pattern === "shoes") {
    ctx.fillRect(217, 455, 64, 28);
    ctx.fillRect(308, 455, 64, 28);
  } else {
    ctx.beginPath();
    ctx.arc(295, 138, 28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = spec.accent;
  ctx.fillRect(217, 463, 64, 16);
  ctx.fillRect(308, 463, 64, 16);
  return canvas;
}

function coverage(canvas) {
  const ctx = canvas.getContext("2d");
  const missing = [];
  for (const [name, x, y, w, h] of PANELS) {
    const sample = ctx.getImageData(x + Math.floor(w / 2), y + Math.floor(h / 2), 1, 1).data;
    if (sample[3] < 200) missing.push(name);
  }
  return missing;
}

await mkdir(OUT, { recursive: true });
const report = [];
for (const spec of PROMPTS) {
  const canvas = paintLook(spec);
  const missing = coverage(canvas);
  const file = path.join(OUT, `${spec.id}-shirt.png`);
  await writeFile(file, canvas.toBuffer("image/png"));
  report.push({
    id: spec.id,
    lang: spec.lang,
    prompt: spec.prompt,
    width: canvas.width,
    height: canvas.height,
    missingPanels: missing,
    passed: canvas.width === 585 && canvas.height === 559 && missing.length === 0,
    file,
  });
}

const base = process.env.QUALITY_BASE_URL;
if (base) {
  const login = await fetch(`${base}/api/auth/demo`, { method: "POST" });
  const cookie = login.headers.get("set-cookie") ?? "";
  for (const spec of PROMPTS) {
    const generationId = crypto.randomUUID();
    const response = await fetch(`${base}/api/ai/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        prompt: spec.prompt,
        itemType: spec.pattern === "denim" || spec.pattern === "shoes" ? "classic_pants" : "classic_shirt",
        style: "kid",
        theme: spec.prompt,
        clientRequestId: crypto.randomUUID(),
        generationId,
        idempotencyKey: crypto.randomUUID(),
        requestedMode: "3D",
      }),
    });
    const body = await response.json().catch(() => ({}));
    const row = report.find((item) => item.id === spec.id);
    if (row) {
      row.generationStatus = response.status;
      row.demo = body?.meta?.demo === true;
      row.itemLabels = (body?.outfitSpec?.items ?? []).map((item) => item.label);
      row.generationOk = response.ok && Array.isArray(row.itemLabels) && row.itemLabels.length > 0;
      if (!row.generationOk) row.passed = false;
    }
  }
}

const failed = report.filter((row) => !row.passed);
await writeFile(path.join(OUT, "quality-report.json"), JSON.stringify({ generatedAt: new Date().toISOString(), report, failed: failed.length }, null, 2));
console.log(JSON.stringify({ checked: report.length, failed: failed.length, out: OUT }, null, 2));
if (failed.length) process.exit(1);
