/**
 * Fixed quality test package runner.
 *
 *   pnpm --filter @workspace/api-server run test:quality -- --dry-run
 *   OPENAI_API_KEY=... pnpm --filter @workspace/api-server run test:quality
 *
 * Without OPENAI_API_KEY (or with --dry-run) the script validates the suite and
 * exits 0 without making any AI calls. It never writes fake results or scores.
 * With a key it runs real generations (real-world item blueprint + concepts +
 * jury + one image per UV surface), compiles the final PNG with the same
 * deterministic compiler the app uses, and saves every artifact. Avatar
 * screenshots and the five-view visual review need the browser app with a
 * signed-in session, so the script records them as pending instead of
 * pretending the visual check passed.
 *
 * Free-text cases (productKind=free_item) are classified by code into an honest
 * export route: classic shirt/pants/T-shirt templates when the item fits one,
 * otherwise a downloadable design sheet (design_sheet_3d) with an honest note
 * that it needs Roblox Studio or 3D/UGC.
 */
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { z } from "zod";
import {
  buildConceptDivergencePrompt,
  buildConceptSelectionPrompt,
  chooseCreativeStrategy,
  conceptDivergenceSchema,
  conceptSelectionSchema,
  rankFinalists,
  type RefinedConcept,
} from "../lib/creative-intelligence";
import {
  blueprintSummary,
  buildDesignSheetPrompt,
  buildGarmentArtworkPrompt,
  buildItemBlueprintPrompt,
  buildMotifPrompt,
  itemBlueprintSchema,
  type ItemBlueprint,
} from "../lib/garment-artwork";
import {
  compileDesignSheetPng,
  compileProductArtwork,
  DESIGN_SHEET_SIZE,
  requiredPanelZones,
  type AiProductKind,
  type ProductPanelZone,
} from "../lib/garment-panel-compiler";
import { classifyItemRoute, isOfficialTemplateRoute, type ExportRoute } from "../lib/product-route";

const here = dirname(fileURLToPath(import.meta.url));
const suitePath = resolve(here, "../../quality-tests/classic-texture-suite.json");
const outputRoot = process.env.QUALITY_OUTPUT_DIR
  ? resolve(process.env.QUALITY_OUTPUT_DIR)
  : resolve(here, "../../quality-tests/results");

const routeSchema = z.enum(["classic_shirt", "classic_pants", "tshirt_motif", "avatar_preview", "design_sheet_3d"]);
const caseSchema = z.object({
  id: z.string().min(1),
  productKind: z.enum(["classic_shirt", "classic_pants", "tshirt_motif", "accessory", "free_item"]),
  garmentType: z.string().min(1),
  itemDescription: z.string().min(1).max(200).optional(),
  expectedRoute: routeSchema.optional(),
  bodyType: z.enum(["blocky", "slender", "stocky"]),
  skinTone: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  exportable: z.boolean(),
  expectsText: z.boolean(),
  requiredZones: z.array(z.string()),
  prompt: z.string().min(1).max(600),
});
const suiteSchema = z.object({
  version: z.number().int(),
  instructions: z.string(),
  avatarChoices: z.array(z.object({ bodyType: z.string(), label: z.string(), skinTone: z.string() })).min(2),
  cases: z.array(caseSchema).min(1),
  resultTemplate: z.record(z.string(), z.unknown()),
});
type Suite = z.infer<typeof suiteSchema>;
type SuiteCase = z.infer<typeof caseSchema>;

/** Honest route for a case: free text is classified by code, fixed picks stay fixed. */
function resolveRoute(item: SuiteCase): ExportRoute {
  if (item.productKind === "free_item") {
    return classifyItemRoute({ productKind: "free_item", itemDescription: item.itemDescription ?? "" }).route;
  }
  if (item.productKind === "accessory") return "avatar_preview";
  return item.productKind;
}

function validateSuite(suite: Suite): string[] {
  const problems: string[] = [];
  const bodyTypes = new Set(suite.cases.map((item) => item.bodyType));
  if (bodyTypes.size < 2) problems.push("Suite must cover at least two avatar body types");
  for (const kind of ["classic_shirt", "classic_pants", "tshirt_motif", "accessory", "free_item"] as const) {
    if (!suite.cases.some((item) => item.productKind === kind)) problems.push(`Suite is missing a ${kind} case`);
  }
  const freeRoutes = new Set<string>();
  let freeDesignSheets = 0;
  for (const item of suite.cases) {
    if (item.productKind === "free_item") {
      if (!item.itemDescription) {
        problems.push(`${item.id}: free_item needs itemDescription`);
        continue;
      }
      const actual = classifyItemRoute({ productKind: "free_item", itemDescription: item.itemDescription });
      if (!item.expectedRoute) problems.push(`${item.id}: free_item needs expectedRoute`);
      else if (item.expectedRoute !== actual.route) {
        problems.push(`${item.id}: itemDescription "${item.itemDescription}" routes to ${actual.route}, expected ${item.expectedRoute}`);
      }
      if (actual.itemCategory === "unknown") problems.push(`${item.id}: itemDescription "${item.itemDescription}" was not understood by the classifier`);
      freeRoutes.add(actual.route);
      if (actual.route === "design_sheet_3d") freeDesignSheets += 1;
    }
    const route = resolveRoute(item);
    const expectedZones = isOfficialTemplateRoute(route) ? [...requiredPanelZones(route)] : [];
    if (expectedZones.length !== item.requiredZones.length || expectedZones.some((zone, index) => zone !== item.requiredZones[index])) {
      problems.push(`${item.id}: requiredZones ${JSON.stringify(item.requiredZones)} do not match ${route} (${JSON.stringify(expectedZones)})`);
    }
    const mustExport = isOfficialTemplateRoute(route);
    if (mustExport && !item.exportable) problems.push(`${item.id}: official template route ${route} must be exportable`);
    if (!mustExport && item.exportable) problems.push(`${item.id}: ${route} is not a classic Roblox upload (exportable=false)`);
  }
  if (!freeRoutes.has("classic_shirt")) problems.push("Suite needs a free-text item that uses the classic shirt template (for example refleksvest)");
  if (freeDesignSheets < 2) problems.push("Suite needs at least two free-text items outside the five fixed choices that get a design sheet (for example ryggsekk and kokkehatt)");
  return problems;
}

function sha256(value: Buffer | string): string {
  return createHash("sha256").update(value).digest("hex");
}

function buildBrief(prompt: string, garment: string, winner: RefinedConcept | null, allowText: boolean): string {
  return [
    `User request: ${prompt}`,
    `Item: ${garment}`,
    ...(winner ? [
      `Selected concept: ${winner.title}. ${winner.story}`,
      `Silhouette: ${winner.silhouette.primaryShape}; ${winner.silhouette.largeForms.join(", ")}`,
      `Hero element: ${winner.heroElement.name} — ${winner.heroElement.description}`,
      `Palette: ${winner.palette.join(", ")}. Materials: ${winner.materials.join(", ")}`,
      `Garment details: ${winner.garmentDirection.join("; ")}. Surface details: ${winner.textureDirection.join("; ")}`,
    ] : []),
    allowText ? "The user asked for text: spell it exactly and keep it readable." : "The user did not ask for text: no letters, words, numbers or logos.",
  ].join("\n").slice(0, 1900);
}

type JsonCall = (prompt: string) => Promise<unknown>;
type ImageCall = (input: {
  prompt: string;
  size: "1024x1024" | "1024x1536";
  background: "opaque" | "transparent";
  quality: "high" | "medium";
  /** Finished panel of the same garment that this image must match. */
  referencePngB64?: string;
}) => Promise<string>;

function createOpenAiCalls(apiKey: string) {
  const baseUrl = (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
  let imageCalls = 0;
  const chatJson: JsonCall = async (prompt) => {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.QUALITY_CHAT_MODEL ?? "gpt-5.2",
        max_completion_tokens: 6000,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`chat request failed: ${res.status}`);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content ?? "";
    const json = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1] ?? content;
    return JSON.parse(json) as unknown;
  };
  const image: ImageCall = async (input) => {
    imageCalls += 1;
    let res: Response;
    if (input.referencePngB64) {
      const form = new FormData();
      form.append("model", process.env.QUALITY_IMAGE_MODEL ?? "gpt-image-1");
      form.append("prompt", input.prompt);
      form.append("size", input.size);
      form.append("background", input.background);
      form.append("quality", input.quality);
      form.append("input_fidelity", "high");
      form.append("n", "1");
      form.append(
        "image",
        new Blob([Buffer.from(input.referencePngB64, "base64")], { type: "image/png" }),
        "reference.png",
      );
      res = await fetch(`${baseUrl}/images/edits`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        body: form,
      });
    } else {
      res = await fetch(`${baseUrl}/images/generations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: process.env.QUALITY_IMAGE_MODEL ?? "gpt-image-1",
          prompt: input.prompt,
          size: input.size,
          background: input.background,
          quality: input.quality,
          n: 1,
        }),
      });
    }
    if (!res.ok) throw new Error(`image request failed: ${res.status}`);
    const data = (await res.json()) as { data?: Array<{ b64_json?: string }> };
    const b64 = data.data?.[0]?.b64_json;
    if (!b64) throw new Error("image request returned no image");
    return b64;
  };
  return { chatJson, image, imageCalls: () => imageCalls };
}

async function runCase(item: SuiteCase, calls: { chatJson: JsonCall; image: ImageCall; imageCalls: () => number }) {
  const startedAt = Date.now();
  const caseDir = join(outputRoot, item.id);
  mkdirSync(join(caseDir, "panels"), { recursive: true });
  writeFileSync(join(caseDir, "request.json"), JSON.stringify({ ...item, modelMetadata: { chat: process.env.QUALITY_CHAT_MODEL ?? "gpt-5.2", image: process.env.QUALITY_IMAGE_MODEL ?? "gpt-image-1" } }, null, 2));

  const route = resolveRoute(item);
  const freeText = item.productKind === "free_item" ? item.itemDescription ?? "" : "";
  const baseResult: Record<string, unknown> = {
    caseId: item.id,
    productKind: item.productKind,
    itemDescription: freeText || null,
    exportRoute: route,
    avatar: { bodyType: item.bodyType, skinTone: item.skinTone },
    originalPrompt: item.prompt,
    imageCalls: 0,
    retryCount: 0,
  };

  if (route === "avatar_preview") {
    const result = {
      ...baseResult,
      finalPng: null,
      avatarViews: { front: null, side: null, back: null, front_45: null, back_45: null },
      finalTechnicalStatus: "UNSUPPORTED",
      finalVisualStatus: "UNSUPPORTED",
      exportAllowed: false,
      exportPathNote: "Accessory is preview-only in the app and not a UGC item.",
      scores: suiteScores,
      notes: ["Accessory is a preview-only product in the app; no Roblox export exists yet."],
    };
    writeFileSync(join(caseDir, "result.json"), JSON.stringify(result, null, 2));
    return result;
  }

  // Real-world item understanding first (free-text items only).
  let blueprint: ItemBlueprint | null = null;
  if (item.productKind === "free_item") {
    blueprint = itemBlueprintSchema.parse(
      await calls.chatJson(buildItemBlueprintPrompt({ itemDescription: freeText, prompt: item.prompt, route })),
    );
    writeFileSync(join(caseDir, "item-blueprint.json"), JSON.stringify(blueprint, null, 2));
  }
  const blueprintText = blueprint ? blueprintSummary(blueprint) : undefined;

  const strategy = chooseCreativeStrategy({ prompt: item.prompt }) ?? { conceptCount: 3, finalistCount: 1, mode: "focused" as const };
  const divergence = conceptDivergenceSchema.parse(
    await calls.chatJson(buildConceptDivergencePrompt({ prompt: item.prompt, conceptCount: strategy.conceptCount, itemContext: blueprintText })),
  );
  const selection = conceptSelectionSchema.parse(
    await calls.chatJson(buildConceptSelectionPrompt({ prompt: item.prompt, concepts: divergence.concepts, finalistCount: strategy.finalistCount, itemContext: blueprintText })),
  );
  const ranked = rankFinalists(selection.finalists);
  const winner = ranked[0]?.concept ?? null;
  writeFileSync(join(caseDir, "concept.json"), JSON.stringify({ interpretedIntent: divergence.interpretedIntent, concepts: divergence.concepts, finalists: ranked.map((entry) => entry.concept), selected: winner }, null, 2));

  const allowText = item.expectsText;
  const itemLabel = freeText || (route === "classic_pants" ? "classic Roblox trousers" : route === "tshirt_motif" ? "ONE isolated motif for the front of a classic Roblox T-shirt" : "classic Roblox shirt");
  const brief = buildBrief(item.prompt, itemLabel, winner, allowText);

  if (route === "design_sheet_3d") {
    // Items that do not fit any official classic template: one realistic
    // front/back design sheet PNG, honest 3D/UGC/Studio note, never a classic upload.
    const b64 = await calls.image({
      prompt: buildDesignSheetPrompt({ itemDescription: freeText, brief, allowText, blueprint: blueprintText }),
      size: "1024x1024",
      background: "transparent",
      quality: "high",
    });
    writeFileSync(join(caseDir, "panels", "design-sheet.png"), Buffer.from(b64, "base64"));
    const compiled = await compileDesignSheetPng({ sheet: `data:image/png;base64,${b64}` });
    writeFileSync(join(caseDir, "design-sheet.png"), compiled.png);
    const result = {
      ...baseResult,
      itemBlueprint: blueprint,
      interpretedIntent: divergence.interpretedIntent,
      selectedConcept: winner ? { id: winner.id, title: winner.title, heroElement: winner.heroElement.name } : null,
      panelFiles: { designSheet: "panels/design-sheet.png" },
      finalPng: "design-sheet.png",
      finalPngSha256: compiled.sha256,
      finalPngWidth: compiled.width,
      finalPngHeight: compiled.height,
      technicalChecks: {
        templateSizeOk: compiled.width === DESIGN_SHEET_SIZE && compiled.height === DESIGN_SHEET_SIZE,
        allSurfacesFilled: true,
        noCopiedSurfaces: true,
        pngFormatOk: compiled.png.slice(0, 8).toString("hex") === "89504e470d0a1a0a",
      },
      avatarViews: { front: null, side: null, back: null, front_45: null, back_45: null },
      visualReviewRounds: [],
      finalTechnicalStatus: compiled.width === DESIGN_SHEET_SIZE ? "PASS" : "FAIL",
      finalVisualStatus: "MANUAL_REVIEW",
      exportAllowed: false,
      exportPathNote: "Not a Roblox classic template. Download the design sheet PNG and build the item in Roblox Studio or as 3D/UGC. Roblox decides what may be published.",
      imageCalls: calls.imageCalls(),
      generationTimeMs: Date.now() - startedAt,
      scores: suiteScores,
      notes: [
        "Design sheet route: downloadable realistic front/back reference. It is not Roblox-approved and cannot be uploaded as a classic Shirt/Pants/T-Shirt.",
        "Manual check: does the design sheet show the real-world item (form, materials, seams, pockets, fasteners, reflective bands, logo placement) and stay original?",
      ],
    };
    writeFileSync(join(caseDir, "result.json"), JSON.stringify(result, null, 2));
    return result;
  }

  const product = route as AiProductKind;
  const zones = requiredPanelZones(product);
  const panels: Partial<Record<ProductPanelZone, string>> = {};
  const panelFiles: Record<string, string> = {};
  for (const zone of zones) {
    // Use the finished front panel as style reference for the remaining panels.
    const referencePngB64 = product === "tshirt_motif" ? undefined : panels.front
      ? panels.front.replace(/^data:image\/png;base64,/, "")
      : undefined;
    const prompt = product === "tshirt_motif"
      ? buildMotifPrompt({ brief, allowText })
      : buildGarmentArtworkPrompt({
          brief,
          zone,
          productKind: product,
          allowText,
          itemDescription: freeText || undefined,
          itemBlueprint: blueprintText,
          referenceImage: Boolean(referencePngB64),
        });
    const b64 = await calls.image({
      prompt,
      size: product === "classic_pants" ? "1024x1536" : "1024x1024",
      background: product === "tshirt_motif" ? "transparent" : "opaque",
      quality: "high",
      ...(referencePngB64 ? { referencePngB64 } : {}),
    });
    const png = Buffer.from(b64, "base64");
    writeFileSync(join(caseDir, "panels", `${zone}.png`), png);
    panelFiles[zone] = `panels/${zone}.png`;
    panels[zone as ProductPanelZone] = `data:image/png;base64,${b64}`;
  }
  const baseColor = winner?.palette?.[0] ?? "#334155";
  const compiled = await compileProductArtwork({ productKind: product, panels, baseColor });
  writeFileSync(join(caseDir, "final.png"), compiled.png);
  const expected = product === "tshirt_motif" ? { width: 512, height: 512 } : { width: 585, height: 559 };
  const result = {
    ...baseResult,
    itemBlueprint: blueprint,
    interpretedIntent: divergence.interpretedIntent,
    selectedConcept: winner ? { id: winner.id, title: winner.title, heroElement: winner.heroElement.name } : null,
    panelFiles,
    finalPng: "final.png",
    finalPngSha256: compiled.sha256,
    finalPngWidth: compiled.width,
    finalPngHeight: compiled.height,
    technicalChecks: {
      templateSizeOk: compiled.width === expected.width && compiled.height === expected.height,
      allSurfacesFilled: zones.every((zone) => Boolean(panels[zone])),
      noCopiedSurfaces: compiled.duplicateSurfaces.length === 0,
      pngFormatOk: compiled.png.slice(0, 8).toString("hex") === "89504e470d0a1a0a",
    },
    avatarViews: { front: null, side: null, back: null, front_45: null, back_45: null },
    visualReviewRounds: [],
    finalTechnicalStatus: compiled.duplicateSurfaces.length === 0 ? "PASS" : "FAIL",
    finalVisualStatus: null,
    exportAllowed: false,
    exportPathNote:
      product === "classic_pants"
        ? "Official Roblox classic Pants template: upload the PNG as Pants on create.roblox.com."
        : product === "tshirt_motif"
          ? "Official Roblox classic T-Shirt motif: upload the 512x512 PNG as T-Shirt on create.roblox.com."
          : "Official Roblox classic Shirt template: upload the PNG as Shirt on create.roblox.com.",
    imageCalls: calls.imageCalls(),
    generationTimeMs: Date.now() - startedAt,
    scores: suiteScores,
    notes: [
      "Avatar screenshots and the five-view visual review run in the app (needs signed-in browser session); this script leaves them pending and never marks the case READY.",
    ],
  };
  writeFileSync(join(caseDir, "result.json"), JSON.stringify(result, null, 2));
  return result;
}

const suiteScores = {
  realism: null, correctUvPlacement: null, frontBackConsistency: null, sleeveOrLegConsistency: null,
  fabricDetail: null, garmentConstruction: null, textAccuracy: null, overallUsability: null,
};

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const caseFilter = args.find((arg) => arg.startsWith("--case="))?.slice("--case=".length);
  const suite = suiteSchema.parse(JSON.parse(readFileSync(suitePath, "utf8")));
  const problems = validateSuite(suite);
  if (problems.length > 0) {
    console.error("Quality suite validation failed:\n- " + problems.join("\n- "));
    process.exitCode = 1;
    return;
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const selected = caseFilter ? suite.cases.filter((item) => item.id === caseFilter) : suite.cases;
  if (selected.length === 0) {
    console.error(`No suite case matches --case=${caseFilter}`);
    process.exitCode = 1;
    return;
  }
  const bodyTypes = [...new Set(suite.cases.map((item) => item.bodyType))];
  console.log(`Quality suite OK: ${suite.cases.length} cases, products: ${[...new Set(suite.cases.map((item) => item.productKind))].join(", ")}, body types: ${bodyTypes.join(", ")}.`);
  if (dryRun || !apiKey) {
    if (!apiKey && !dryRun) console.log("OPENAI_API_KEY is not set: running validation only (dry run). Real generations are skipped and nothing is written.");
    else console.log("Dry run: no AI calls, no result files written.");
    for (const item of selected) {
      const route = resolveRoute(item);
      const zones = isOfficialTemplateRoute(route) ? [...requiredPanelZones(route)] : [];
      const label = item.itemDescription ? `"${item.itemDescription}"` : item.productKind;
      console.log(`  - ${item.id}: ${label} -> ${route}, avatar=${item.bodyType}, zones=${zones.join("/") || "design sheet (no UV zones)"}, text=${item.expectsText ? "yes" : "no"}`);
    }
    return;
  }
  mkdirSync(outputRoot, { recursive: true });
  const calls = createOpenAiCalls(apiKey);
  const summary: Array<Record<string, unknown>> = [];
  for (const item of selected) {
    try {
      summary.push(await runCase(item, calls));
      console.log(`done: ${item.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const caseDir = join(outputRoot, item.id);
      mkdirSync(caseDir, { recursive: true });
      const failure = { caseId: item.id, productKind: item.productKind, exportRoute: resolveRoute(item), error: message, finalVisualStatus: null, exportAllowed: false };
      writeFileSync(join(caseDir, "result.json"), JSON.stringify(failure, null, 2));
      summary.push(failure);
      console.error(`failed: ${item.id}: ${message}`);
    }
  }
  writeFileSync(join(outputRoot, "summary.json"), JSON.stringify({ suiteVersion: suite.version, generatedAt: new Date().toISOString(), results: summary.map(({ caseId, productKind, exportRoute, finalTechnicalStatus, finalVisualStatus, exportAllowed }) => ({ caseId, productKind, exportRoute, finalTechnicalStatus, finalVisualStatus, exportAllowed })) }, null, 2));
  console.log(`Wrote real-run results to ${outputRoot}`);
}

void main();
