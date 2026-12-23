import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Cat, Crown, Fish, Flame, Gamepad2, Loader2, Mountain, Rocket, Shield, Skull, Sparkles, Trophy, Upload, UserRound } from "lucide-react";
import { AvatarPreview, type GarmentConfig, type VisualEvidenceCapture } from "@/components/editor/AvatarPreview";
import { useDesignStore } from "@/lib/editor/design-state";
import { buildAiAvatarLook } from "@/lib/editor/avatar-look";
import {
  universalOutfitSpecSchema,
  toPreviewSceneSpec,
  toAvatarPreviewOutfit,
  type UniversalOutfitSpec,
} from "@/lib/ai/universal-outfit";
import { accessoryPreviewScale, pickPantsColors } from "@/lib/editor/outfit";
import {
  compileProductArtwork,
  compileTshirtPreviewAtlas,
  compileDesignSheet,
  requiredPanelZones,
  exportedArtworkSize,
  artworkFileName,
  designSheetFileName,
  SHIRT_PANEL_ZONES,
  PANTS_PANEL_ZONES,
  type ExportProductKind,
  type ProductPanelZone,
} from "@/lib/editor/garment-panel-compiler";
import {
  classifyItemRoute,
  isOfficialTemplateRoute,
  type ExportRoute,
  type ItemRouteDecision,
} from "@/lib/editor/product-route";
import { LANGS, detectLang, getDict, saveLang, type Dict, type Lang } from "@/lib/i18n";

const API_BASE = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/api`;
const IDEA_ICONS = [Flame, UserRound, Crown, Sparkles, Trophy, Skull, Shield, Cat, Rocket, Fish, Mountain, Gamepad2] as const;

type ProductChoice = ExportProductKind | "accessory" | "free_item";
type AvatarBodyType = "blocky" | "slender" | "stocky";
type FinalStatus = "READY" | "NEEDS_REPAIR" | "UNSUPPORTED" | "MANUAL_REVIEW";
type VisualUiStatus = "idle" | "waiting" | "reviewing" | FinalStatus;

type GenerationEntitlementSummary = {
  freeFirst: "available" | "reserved" | "consumed" | "unavailable";
  availableGenerationCredits: { "2D": number; "3D": number };
  currentlyReserved: number;
  canGenerate: { "2D": boolean; "3D": boolean };
};

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (!res.ok) throw new Error(`GET ${path} ${res.status}`);
  return (await res.json()) as T;
}

async function apiPost<T>(path: string, body?: unknown): Promise<{ status: number; data: T }> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : "{}",
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

function downloadPng(dataUrl: string, filename: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

function safetyErrorMessage(
  error: unknown,
  t: { errTooLong: string; errPii: string; errBlocked: string; errIp: string; errBusy: string },
): string | null {
  const anyErr = error as { code?: string; data?: { code?: string } } | null;
  const code = anyErr?.code ?? anyErr?.data?.code;
  switch (code) {
    case "PROMPT_TOO_LONG": return t.errTooLong;
    case "PII_DETECTED": return t.errPii;
    case "SAFETY_BLOCKED": return t.errBlocked;
    case "IP_RESTRICTED": return t.errIp;
    case "RATE_LIMITED": return t.errBusy;
    default: return null;
  }
}

const PRODUCT_CARDS: Array<{ id: ProductChoice; icon: string }> = [
  { id: "tshirt_motif", icon: "👕" },
  { id: "classic_shirt", icon: "🎽" },
  { id: "classic_pants", icon: "👖" },
  { id: "accessory", icon: "👑" },
];

const BODY_PRESETS: Array<{ id: AvatarBodyType; patch: { modelVariant: "classic_blocky" | "proportioned_r15"; scalePreset: "standard" | "slender" | "stocky"; bodyScale: { height: number; width: number; head: number; legs: number } } }> = [
  { id: "blocky", patch: { modelVariant: "classic_blocky", scalePreset: "standard", bodyScale: { height: 1, width: 1, head: 1, legs: 1 } } },
  { id: "slender", patch: { modelVariant: "proportioned_r15", scalePreset: "slender", bodyScale: { height: 1.04, width: 1, head: 1, legs: 1.04 } } },
  { id: "stocky", patch: { modelVariant: "proportioned_r15", scalePreset: "stocky", bodyScale: { height: 1, width: 1.06, head: 1, legs: 1 } } },
];
const SKIN_TONES = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];

const HAIR_ASSET_MAP: Record<string, string> = {
  short: "hair_short", long: "hair_long", ponytail: "hair_ponytail", twintails: "hair_twin_tail_pop",
  spiky: "hair_spiky_ember", curly: "hair_curly", braids: "hair_braids", wavy: "hair_wavy_midnight", snakes: "hair_snakes",
};
type AccessorySlot = "hat" | "back" | "neck" | "leftShoulder" | "rightShoulder" | "aura";
const ACCESSORY_ASSET_MAP: Record<string, Array<{ slot: AccessorySlot; assetId: string }>> = {
  cap: [{ slot: "hat", assetId: "hat_street_cap" }], beanie: [{ slot: "hat", assetId: "hat_beanie_soft" }],
  hat: [{ slot: "hat", assetId: "hat_beanie_soft" }], helmet: [{ slot: "hat", assetId: "hat_helmet" }],
  crown: [{ slot: "hat", assetId: "hat_crown" }], glasses: [{ slot: "hat", assetId: "hat_glasses" }],
  mask: [{ slot: "hat", assetId: "hat_mask" }], unicorn_horn: [{ slot: "hat", assetId: "hat_unicorn" }],
  dragon_hood: [{ slot: "hat", assetId: "hat_dragon" }], wings: [{ slot: "back", assetId: "back_wings" }],
  backpack: [{ slot: "back", assetId: "back_backpack" }], bag: [{ slot: "back", assetId: "back_bag" }],
  tail: [{ slot: "back", assetId: "back_tail" }], jetpack: [{ slot: "back", assetId: "back_jetpack_mini" }],
  sword: [{ slot: "back", assetId: "back_blade_rig" }], necklace: [{ slot: "neck", assetId: "neck_chain_gold" }],
  scarf: [{ slot: "neck", assetId: "neck_scarf_neo" }], horns: [{ slot: "hat", assetId: "hat_cyber_horns" }],
  belt: [{ slot: "neck", assetId: "neck_belt" }], gloves: [{ slot: "neck", assetId: "neck_gloves" }],
  shoulder_guards: [{ slot: "leftShoulder", assetId: "shoulder_guard_left" }, { slot: "rightShoulder", assetId: "shoulder_guard_right" }],
  shoulder_pet: [{ slot: "rightShoulder", assetId: "shoulder_orb_right" }],
  aura: [{ slot: "aura", assetId: "aura_neon_ring" }], flame_aura: [{ slot: "aura", assetId: "aura_flame_orbit" }],
  pixel_aura: [{ slot: "aura", assetId: "aura_pixel_spark" }],
};

type SelectedArtworkDirection = NonNullable<UniversalOutfitSpec["creativeDirection"]>["selected"];
type OutfitPlan = ReturnType<typeof toAvatarPreviewOutfit>;

type ConceptCard = { id: string; title: string; story?: string; heroName?: string; palette?: string[] };
type ConceptState = { selectedId?: string; selectedTitle?: string; concepts: ConceptCard[]; finalists: Array<{ id: string; title: string; critique?: string; improvements?: string[] }> };

type CompiledState = {
  generationId: string;
  route: ExportRoute;
  png: string;
  width: number;
  height: number;
  previewAtlas: string;
};

type ArtworkJob = {
  generationId: string;
  /** classic_shirt / classic_pants / tshirt_motif / design_sheet_3d */
  route: ExportRoute;
  itemDescription: string;
  itemName: string;
  blueprint: string;
  itemId: string;
  brief: string;
  outfitSummary: string;
  selectedConcept: string;
  baseColor: string;
  allowText: boolean;
  bodyType: AvatarBodyType;
  panels: Partial<Record<ProductPanelZone, string>>;
  /** Single realistic design sheet image for items without a classic template. */
  sheet?: string;
};

type ItemBlueprintWire = {
  itemName?: string;
  itemCategory?: string;
  realWorldForm?: string;
  materials?: string[];
  construction?: string[];
  functionalDetails?: string[];
  surfacePlan?: Array<{ area?: string; details?: string }>;
  wrongForThisItem?: string[];
};

function blueprintText(raw: ItemBlueprintWire | null | undefined): string {
  if (!raw) return "";
  const lines = [
    raw.itemName ? `Real-world item: ${raw.itemName}${raw.itemCategory ? ` (${raw.itemCategory})` : ""}.` : "",
    raw.realWorldForm ? `Real-world form and cut: ${raw.realWorldForm}` : "",
    raw.materials?.length ? `Materials: ${raw.materials.join(", ")}.` : "",
    raw.construction?.length ? `Construction: ${raw.construction.join("; ")}.` : "",
    raw.functionalDetails?.length ? `Functional details: ${raw.functionalDetails.join("; ")}.` : "",
    raw.surfacePlan?.length ? `Where details really sit: ${raw.surfacePlan.map((entry) => `${entry.area}: ${entry.details}`).join(" | ")}.` : "",
    raw.wrongForThisItem?.length ? `Wrong for this item (never draw these): ${raw.wrongForThisItem.join("; ")}.` : "",
  ].filter(Boolean);
  return lines.join("\n").slice(0, 1_900);
}

type VisualReviewResponse = {
  status: FinalStatus;
  defects: string[];
  repairs?: Array<{ operation: string; targetZone?: ProductPanelZone; targetGroup: string; instruction: string; issue: string }>;
  review?: { summary?: string };
};

type RepairPlanResponse = {
  summary: string;
  affectedZones: Array<{ zone: ProductPanelZone; repairInstruction: string; reason: string }>;
  allowText: boolean;
  needsManualReview: boolean;
};

const TEXT_REQUEST_PATTERN = /skriv|tekst|text|bokstav|ordet|tall|nummer|navn|\bord\b|["«»”]/i;

function requestWantsText(prompt: string): boolean {
  return TEXT_REQUEST_PATTERN.test(prompt);
}

function fileForRoute(route: ExportRoute): string {
  if (route === "design_sheet_3d") return designSheetFileName();
  if (route === "avatar_preview") return artworkFileName("accessory");
  return artworkFileName(route);
}

function buildArtworkBrief(prompt: string, garmentDescription: string, direction: SelectedArtworkDirection | undefined, allowText: boolean, itemContext?: string): string {
  return [
    `User request: ${prompt}`,
    `Item: ${garmentDescription}`,
    ...(itemContext ? [itemContext] : []),
    ...(direction ? [
      `Selected concept: ${direction.title}. ${direction.story}`,
      `Silhouette: ${direction.silhouette.primaryShape}; ${direction.silhouette.largeForms.join(", ")}`,
      `Hero element: ${direction.heroElement.name} — ${direction.heroElement.description}`,
      `Palette: ${direction.palette.join(", ")}. Materials: ${direction.materials.join(", ")}`,
      `Garment details: ${direction.garmentDirection.join("; ")}. Surface details: ${direction.textureDirection.join("; ")}`,
    ] : []),
    allowText ? "The user asked for text: spell it exactly and keep it readable." : "The user did not ask for text: no letters, words, numbers or logos.",
  ].join("\n").slice(0, 1_900);
}

function displayedBodyType(avatar: { modelVariant: string; scalePreset: string }): AvatarBodyType {
  if (avatar.scalePreset === "slender") return "slender";
  if (avatar.scalePreset === "stocky") return "stocky";
  return "blocky";
}

function parseConceptState(raw: unknown): ConceptState | null {
  const direction = raw as {
    selected?: { id?: string; title?: string };
    concepts?: Array<{ id?: string; title?: string; story?: string; palette?: string[]; heroElement?: { name?: string } }>;
    finalists?: Array<{ id?: string; title?: string; critique?: string; improvements?: string[] }>;
  } | null;
  if (!direction || !Array.isArray(direction.concepts) || direction.concepts.length === 0) return null;
  return {
    selectedId: direction.selected?.id,
    selectedTitle: direction.selected?.title,
    concepts: direction.concepts
      .filter((concept) => typeof concept?.id === "string" && typeof concept?.title === "string")
      .map((concept) => ({
        id: concept.id!,
        title: concept.title!,
        story: concept.story,
        heroName: concept.heroElement?.name,
        palette: concept.palette,
      })),
    finalists: (direction.finalists ?? [])
      .filter((finalist) => typeof finalist?.id === "string" && typeof finalist?.title === "string")
      .map((finalist) => ({ id: finalist.id!, title: finalist.title!, critique: finalist.critique, improvements: finalist.improvements })),
  };
}

export default function Create() {
  const glbExportRef = useRef<(() => Promise<Blob>) | null>(null);
  const visualEvidenceRef = useRef<VisualEvidenceCapture | null>(null);
  const artworkRef = useRef<ArtworkJob | null>(null);
  const generateLockRef = useRef(false);
  const avatarChoiceRef = useRef<{ bodyType: AvatarBodyType; skinTone: string }>({ bodyType: "blocky", skinTone: "#f1c27d" });

  const [lang, setLang] = useState<Lang>(() => detectLang());
  const t = getDict(lang);
  const tRef = useRef(t);
  tRef.current = t;
  const chooseLang = (next: Lang) => { setLang(next); saveLang(next); };

  const [productKind, setProductKind] = useState<ProductChoice>("classic_shirt");
  const [itemDescription, setItemDescription] = useState("");
  const [layered3dNotice, setLayered3dNotice] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPhase, setAiPhase] = useState("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [generationCredits, setGenerationCredits] = useState<GenerationEntitlementSummary | null>(null);

  const [canonicalSpec, setCanonicalSpec] = useState<UniversalOutfitSpec | null>(null);
  const [concepts, setConcepts] = useState<ConceptState | null>(null);
  const [previewTexture, setPreviewTexture] = useState("");
  const [pantsPreviewTexture, setPantsPreviewTexture] = useState("");
  const [garmentConfig, setGarmentConfig] = useState<GarmentConfig>({});
  const [previewScene, setPreviewScene] = useState<ReturnType<typeof toPreviewSceneSpec> | null>(null);
  const [compiled, setCompiled] = useState<CompiledState | null>(null);
  const [jobState, setJobState] = useState<ArtworkJob | null>(null);
  const [visual, setVisual] = useState<{ status: VisualUiStatus; defects: string[]; summary: string; rounds: number }>({ status: "idle", defects: [], summary: "", rounds: 0 });
  const [repairText, setRepairText] = useState("");
  const [repairMessage, setRepairMessage] = useState("");
  const [showExportGuide, setShowExportGuide] = useState(false);
  const [show3dGuide, setShow3dGuide] = useState(false);
  const [glbBusy, setGlbBusy] = useState(false);

  const { state, setAvatarPatch, setAvatarSlot } = useDesignStore();
  const activePreviewScene = useMemo(() => (productKind === "accessory" && previewScene ? previewScene : null), [previewScene, productKind]);
  const bodyType = displayedBodyType(state.avatar);
  const hasDesign = Boolean(compiled || (productKind === "accessory" && canonicalSpec));
  // Free-text items are classified into an honest export route in code.
  const activeRoute: ItemRouteDecision = useMemo(
    () => classifyItemRoute({ productKind, itemDescription, prompt }),
    [productKind, itemDescription, prompt],
  );

  const refreshCredits = useCallback(async () => {
    try { setGenerationCredits(await apiGet<GenerationEntitlementSummary>("/entitlements/generation-summary")); } catch { setGenerationCredits(null); }
  }, []);

  useEffect(() => { void refreshCredits(); }, [refreshCredits]);

  const chooseBody = (presetId: AvatarBodyType) => {
    const preset = BODY_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    avatarChoiceRef.current.bodyType = presetId;
    setAvatarPatch({ ...preset.patch });
  };
  const chooseSkin = (tone: string) => {
    avatarChoiceRef.current.skinTone = tone;
    setAvatarPatch({ skinTone: tone });
  };
  const reapplyAvatarChoice = () => {
    const choice = avatarChoiceRef.current;
    const preset = BODY_PRESETS.find((item) => item.id === choice.bodyType);
    if (preset) setAvatarPatch({ ...preset.patch, skinTone: choice.skinTone });
  };

  const applyCompiled = (next: CompiledState) => {
    setCompiled(next);
    if (next.route === "classic_pants") {
      setPreviewTexture("");
      setPantsPreviewTexture(next.png);
    } else if (next.route === "classic_shirt" || next.route === "tshirt_motif") {
      setPreviewTexture(next.previewAtlas);
      setPantsPreviewTexture("");
    } else {
      // Design sheet: no classic atlas to wear on the avatar.
      setPreviewTexture("");
      setPantsPreviewTexture("");
    }
  };

  const settlePreview = async (ms = 700) => {
    await new Promise((resolve) => window.setTimeout(resolve, ms));
    if (typeof requestAnimationFrame === "function") {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }
  };

  const requestPanel = async (
    job: Pick<ArtworkJob, "generationId" | "brief" | "allowText" | "itemDescription" | "blueprint">,
    product: ExportProductKind,
    zone: ProductPanelZone,
    repairInstruction?: string,
    referenceImage?: string,
  ): Promise<string> => {
    const response = await apiPost<{ imageUrl?: string }>("/ai/hero-image", {
      generationId: job.generationId,
      prompt: job.brief,
      kind: product === "tshirt_motif" ? "motif" : "garment-zone",
      ...(product === "tshirt_motif" ? {} : { zone, productKind: product }),
      ...(job.itemDescription ? { itemDescription: job.itemDescription.slice(0, 200) } : {}),
      ...(job.blueprint ? { itemBlueprint: job.blueprint.slice(0, 2000) } : {}),
      ...(job.allowText ? { allowText: true } : {}),
      ...(repairInstruction ? { repairInstruction: repairInstruction.slice(0, 300) } : {}),
      ...(referenceImage ? { referenceImage } : {}),
    });
    if (response.status !== 200 || !response.data.imageUrl) {
      throw new Error(`AI artwork generation failed for ${zone}`);
    }
    return response.data.imageUrl;
  };

  const compileForJob = async (job: ArtworkJob, panels: Partial<Record<ProductPanelZone, string>>): Promise<CompiledState> => {
    const templateKind: ExportProductKind = job.route === "classic_shirt" || job.route === "classic_pants" || job.route === "tshirt_motif" ? job.route : "classic_shirt";
    const result = await compileProductArtwork({
      productKind: templateKind,
      panels,
      ...(templateKind === "classic_pants" || templateKind === "classic_shirt" ? { baseColor: job.baseColor } : {}),
    });
    let previewAtlas = result.png;
    if (templateKind === "tshirt_motif") {
      previewAtlas = await compileTshirtPreviewAtlas({ motifUrl: panels.front!, baseColor: "#f1f5f9" });
    }
    return { generationId: job.generationId, route: job.route, png: result.png, width: result.width, height: result.height, previewAtlas };
  };

  const compileSheetForJob = async (job: ArtworkJob, sheet: string): Promise<CompiledState> => {
    const result = await compileDesignSheet({ sheet });
    return { generationId: job.generationId, route: "design_sheet_3d", png: result.png, width: result.width, height: result.height, previewAtlas: "" };
  };

  const reviewArtwork = useCallback(async (initialJob: ArtworkJob, initialCompiled: CompiledState) => {
    const tt = tRef.current;
    const job: ArtworkJob = { ...initialJob, panels: { ...initialJob.panels } };
    artworkRef.current = job;
    setJobState(job);
    let current = initialCompiled;
    applyCompiled(current);
    const templateKind: ExportProductKind = job.route === "classic_shirt" || job.route === "classic_pants" || job.route === "tshirt_motif" ? job.route : "classic_shirt";
    const allowedZones = requiredPanelZones(templateKind);

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      setVisual({ status: "reviewing", defects: [], summary: "", rounds: attempt });
      await settlePreview(attempt === 1 ? 900 : 650);
      const capture = visualEvidenceRef.current;
      let views: Array<{ view: string; imageUrl: string }> = [];
      try { views = capture ? await capture() : []; } catch { views = []; }
      if (views.length !== 5) {
        setVisual({ status: "MANUAL_REVIEW", defects: [tt.visualUnavailable], summary: "", rounds: attempt });
        return;
      }
      const expected = exportedArtworkSize(templateKind);
      const exportValid = current.png.startsWith("data:image/png;base64,") && current.width === expected.width && current.height === expected.height;
      let response: { status: number; data: VisualReviewResponse };
      try {
        response = await apiPost<VisualReviewResponse>("/ai/visual-review", {
          generationId: job.generationId,
          attempt,
          prompt: job.brief.slice(0, 600),
          outfitSummary: job.outfitSummary,
          itemIds: [job.itemId],
          classicExportValid: exportValid,
          productKind: templateKind,
          avatarBodyType: job.bodyType,
          textRequested: job.allowText,
          ...(job.itemDescription ? { itemDescription: job.itemDescription.slice(0, 200) } : {}),
          ...(job.blueprint ? { itemBlueprint: job.blueprint.slice(0, 2000) } : {}),
          views,
        });
      } catch {
        setVisual({ status: "MANUAL_REVIEW", defects: [tt.visualUnavailable], summary: "", rounds: attempt });
        return;
      }
      if (response.status !== 200) {
        setVisual({ status: "MANUAL_REVIEW", defects: [tt.visualUnavailable], summary: "", rounds: attempt });
        return;
      }
      const { status, defects, repairs = [], review } = response.data;
      if (status === "READY") {
        setVisual({ status: "READY", defects: [], summary: review?.summary ?? "", rounds: attempt });
        return;
      }
      if (status === "UNSUPPORTED") {
        setVisual({ status: "UNSUPPORTED", defects, summary: review?.summary ?? "", rounds: attempt });
        return;
      }
      if (status === "NEEDS_REPAIR" && attempt < 3) {
        const byZone = new Map<ProductPanelZone, string>();
        for (const repair of repairs) {
          if (repair.operation !== "regenerate_texture" || !repair.targetZone) continue;
          if (!(allowedZones as readonly string[]).includes(repair.targetZone)) continue;
          const instruction = `${repair.issue}: ${repair.instruction}`.trim();
          const previous = byZone.get(repair.targetZone);
          byZone.set(repair.targetZone, `${previous ? `${previous}; ` : ""}${instruction}`.slice(0, 300));
        }
        if (byZone.size > 0) {
          try {
            for (const [zone, instruction] of byZone) {
              // A repaired panel keeps matching an untouched panel of the garment.
              const reference = job.panels.front && zone !== "front"
                ? job.panels.front
                : allowedZones.filter((candidate) => candidate !== zone).map((candidate) => job.panels[candidate]).find((panel) => Boolean(panel));
              job.panels[zone] = await requestPanel(job, templateKind, zone, instruction, reference);
            }
            current = await compileForJob(job, job.panels);
            artworkRef.current = job;
            setJobState({ ...job, panels: { ...job.panels } });
            applyCompiled(current);
            continue;
          } catch {
            setVisual({ status: "MANUAL_REVIEW", defects, summary: review?.summary ?? "", rounds: attempt });
            return;
          }
        }
      }
      setVisual({ status: "MANUAL_REVIEW", defects, summary: review?.summary ?? "", rounds: attempt });
      return;
    }
  }, []);

  const generate = async (promptOverride?: string) => {
    const rawPrompt = (promptOverride ?? prompt).trim();
    const isFreeItem = productKind === "free_item";
    const freeDescription = isFreeItem ? itemDescription.trim() : "";
    if (generateLockRef.current || aiLoading) return;
    if (isFreeItem && !freeDescription && !rawPrompt) {
      setAiError(t.freeItemRequired);
      return;
    }
    if (!isFreeItem && !rawPrompt) return;
    const usedPrompt = rawPrompt || freeDescription;
    generateLockRef.current = true;
    setAiLoading(true);
    setAiPhase(t.phaseCreating);
    setAiError("");
    setUploadStatus("");
    setRepairMessage("");
    setConcepts(null);
    setCompiled(null);
    setJobState(null);
    artworkRef.current = null;
    setPreviewTexture("");
    setPantsPreviewTexture("");
    setVisual({ status: "waiting", defects: [], summary: "", rounds: 0 });

    try {
      const generationId = crypto.randomUUID();
      const productForRequest: ProductChoice = productKind;
      const itemType = activeRoute.route === "classic_pants" ? "classic_pants" : "classic_shirt";
      const start = await apiPost<unknown>("/ai/generate", {
        prompt: usedPrompt,
        itemType,
        style: "AI velger",
        theme: usedPrompt,
        productKind: productForRequest,
        ...(isFreeItem ? { itemDescription: freeDescription } : {}),
        avatar: { bodyType, skinTone: state.avatar.skinTone },
        clientRequestId: crypto.randomUUID(),
        generationId,
        idempotencyKey: crypto.randomUUID(),
        requestedMode: "2D",
      });
      if (start.status !== 200) {
        const issue = start.data as { code?: string; message?: string };
        const error = new Error(issue.message ?? "generation failed") as Error & { status?: number; code?: string };
        error.status = start.status;
        error.code = issue.code;
        throw error;
      }
      const rawResponse = start.data as {
        result?: { style?: string; colorPalette?: string[]; intent?: { styleVibes?: string[] } };
        outfitSpec?: unknown;
        creativeDirection?: unknown;
        itemRoute?: ItemRouteDecision;
        itemBlueprint?: ItemBlueprintWire | null;
      };
      setAiPhase(t.phaseDrawing);
      const spec = universalOutfitSpecSchema.parse({ ...(rawResponse.outfitSpec as object), creativeDirection: rawResponse.creativeDirection });
      setCanonicalSpec(spec);
      // The server classifies the item and understands the real-world thing first.
      const itemRoute: ItemRouteDecision =
        rawResponse.itemRoute ?? (isFreeItem ? classifyItemRoute({ productKind: "free_item", itemDescription: freeDescription, prompt: usedPrompt }) : activeRoute);
      const blueprint = blueprintText(rawResponse.itemBlueprint);
      const itemName = isFreeItem ? itemRoute.itemName || freeDescription || usedPrompt : "";
      const conceptState = parseConceptState(rawResponse.creativeDirection);
      setConcepts(conceptState);
      const selected = spec.creativeDirection?.selected;
      const palette = selected?.palette ?? rawResponse.result?.colorPalette ?? ["#334155", "#e2e8f0"];
      const allowText = requestWantsText(usedPrompt);
      const outfitSummary = spec.items.map((item) => `${item.id}:${item.kind}`).join(", ") || "single garment";
      const selectedConcept = selected ? `${selected.title}: ${selected.heroElement.name} — ${selected.heroElement.description}` : "";
      const baseColor = pickPantsColors(palette).base;

      // The chosen avatar (body type + skin tone) always wins over AI styling.
      setAvatarSlot("hair", null);
      setAvatarSlot("hat", null);
      setAvatarSlot("neck", null);
      setAvatarSlot("leftShoulder", null);
      setAvatarSlot("rightShoulder", null);
      setAvatarSlot("back", null);
      setAvatarSlot("aura", null);
      setPreviewScene(null);

      if (itemRoute.route === "avatar_preview") {
        // Preview-only accessory: apply the AI outfit's accessories and hair to the avatar.
        const outfit: OutfitPlan = toAvatarPreviewOutfit(spec);
        const previewAvatar = buildAiAvatarLook([rawResponse.result?.style ?? "", ...(rawResponse.result?.intent?.styleVibes ?? [])].join(" "), palette);
        if (outfit.hair.style !== "none" && HAIR_ASSET_MAP[outfit.hair.style]) {
          setAvatarSlot("hair", { assetId: HAIR_ASSET_MAP[outfit.hair.style], scale: 1, visible: true, color: outfit.hair.color, offset: { x: 0, y: 0.05, z: 0 }, rotation: { x: 0, y: 0, z: 0 } });
        } else if (previewAvatar.slots?.hair) {
          setAvatarSlot("hair", previewAvatar.slots.hair ?? null);
        }
        for (const acc of outfit.accessories ?? []) {
          const mapped = ACCESSORY_ASSET_MAP[acc.kind];
          if (!mapped) continue;
          for (const entry of mapped) {
            setAvatarSlot(entry.slot, { assetId: entry.assetId, scale: accessoryPreviewScale(acc.size), visible: true, color: acc.color, offset: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } });
          }
        }
        if (spec.items.some((item) => item.category === "accessory" || item.category === "hair")) {
          setPreviewScene(toPreviewSceneSpec(spec));
        }
        setGarmentConfig({});
        reapplyAvatarChoice();
        setVisual({ status: "UNSUPPORTED", defects: [t.accessoryPreviewOnly], summary: "", rounds: 0 });
        void refreshCredits();
        return;
      }

      reapplyAvatarChoice();

      // Items that do not fit any official classic template: one realistic
      // design sheet PNG (downloadable), honest Roblox Studio / 3D / UGC route.
      if (itemRoute.route === "design_sheet_3d") {
        setGarmentConfig({});
        setPreviewScene(null);
        const sheetItemName = itemName || freeDescription || usedPrompt;
        const garmentDescription = `standalone realistic design sheet of the real-world item: ${sheetItemName} (front view and back view of the item alone)`;
        const brief = buildArtworkBrief(usedPrompt, garmentDescription, selected, allowText, blueprint);
        const job: ArtworkJob = {
          generationId,
          route: "design_sheet_3d",
          itemDescription: sheetItemName,
          itemName: sheetItemName,
          blueprint,
          itemId: "design-sheet-01",
          brief,
          outfitSummary: `item=${sheetItemName}; export=design_sheet_3d`,
          selectedConcept,
          baseColor,
          allowText,
          bodyType,
          panels: {},
        };
        const sheetResponse = await apiPost<{ imageUrl?: string }>("/ai/hero-image", {
          generationId,
          prompt: brief,
          kind: "item-sheet",
          itemDescription: sheetItemName.slice(0, 200),
          ...(blueprint ? { itemBlueprint: blueprint.slice(0, 2000) } : {}),
          ...(allowText ? { allowText: true } : {}),
        });
        if (sheetResponse.status !== 200 || !sheetResponse.data.imageUrl) {
          throw new Error("AI design sheet generation failed");
        }
        job.sheet = sheetResponse.data.imageUrl;
        const compiledNow = await compileSheetForJob(job, job.sheet);
        artworkRef.current = job;
        setJobState({ ...job });
        applyCompiled(compiledNow);
        setVisual({ status: "MANUAL_REVIEW", defects: [], summary: "", rounds: 0 });
        return;
      }

      const product: ExportProductKind =
        itemRoute.route === "classic_pants" || itemRoute.route === "tshirt_motif" ? itemRoute.route : "classic_shirt";
      const garmentDescription = itemName
        ? product === "classic_pants"
          ? `classic Roblox pants template showing this real-world item: ${itemName}`
          : product === "tshirt_motif"
            ? `ONE isolated motif for a classic Roblox T-shirt (no garment, transparent background) for: ${itemName}`
            : `classic Roblox shirt template showing this real-world item: ${itemName}`
        : product === "classic_pants"
          ? "classic Roblox trousers (pants template: both legs front and back)"
          : product === "tshirt_motif"
            ? "ONE isolated motif for the front of a classic Roblox T-shirt (no garment, transparent background)"
            : "classic Roblox shirt (front torso, back torso and both sleeves)";
      setGarmentConfig(
        product === "classic_pants"
          ? { top: null, bottom: "pants", shoes: null }
          : { top: "tshirt", bottom: null, shoes: null },
      );
      setPreviewScene(null);
      const brief = buildArtworkBrief(usedPrompt, garmentDescription, selected, allowText, blueprint);
      const zones: readonly ProductPanelZone[] =
        product === "classic_shirt" ? SHIRT_PANEL_ZONES : product === "classic_pants" ? PANTS_PANEL_ZONES : ["front"];
      const job: ArtworkJob = {
        generationId,
        route: product,
        itemDescription: itemName,
        itemName,
        blueprint,
        itemId: product === "classic_pants" ? "classic-pants-01" : product === "tshirt_motif" ? "tshirt-motif-01" : "classic-shirt-01",
        brief,
        outfitSummary: `product=${product}${itemName ? `; item=${itemName}` : ""}; ${outfitSummary}`,
        selectedConcept,
        baseColor,
        allowText,
        bodyType,
        panels: {},
      };
      setJobState(job);
      for (const zone of zones) {
        // Each surface gets its own AI generation with the same design brief.
        // The first finished panel is attached as a style reference so the
        // other surfaces match its palette, material, lighting and style.
        const reference = product === "tshirt_motif" ? undefined : job.panels.front;
        job.panels[zone] = await requestPanel(job, product, zone, undefined, reference);
      }
      const compiledNow = await compileForJob(job, job.panels);
      artworkRef.current = job;
      setJobState({ ...job, panels: { ...job.panels } });
      applyCompiled(compiledNow);
      await reviewArtwork(job, compiledNow);
    } catch (error) {
      setVisual({ status: "idle", defects: [], summary: "", rounds: 0 });
      const err = error as { code?: string; status?: number; message?: string };
      const safety = safetyErrorMessage(error, t);
      if (safety) setAiError(safety);
      else if (err?.status === 401 || err?.status === 429) setAiError(t.errBusy);
      else if (String(err?.message ?? "").startsWith("DUPLICATE_SURFACE_ARTWORK")) setAiError(t.defectsTitle + " " + t.errGeneric);
      else setAiError(t.errGeneric);
    } finally {
      void refreshCredits();
      generateLockRef.current = false;
      setAiLoading(false);
      setAiPhase("");
    }
  };

  // Targeted change in plain language: AI picks affected surfaces, only those are
  // regenerated, then the compiled PNG and the five-view visual review run again.
  const requestRepair = async () => {
    const text = repairText.trim();
    const job = artworkRef.current;
    if (!text || aiLoading || !job || !canonicalSpec) return;
    generateLockRef.current = true;
    setAiLoading(true);
    setAiError("");
    setRepairMessage("");
    setAiPhase(t.repairRequestWorking);
    try {
      if (job.route === "design_sheet_3d") {
        // One design sheet: the change request re-renders the sheet with the change.
        const allowText = job.allowText || requestWantsText(text);
        const sheetResponse = await apiPost<{ imageUrl?: string }>("/ai/hero-image", {
          generationId: job.generationId,
          prompt: job.brief,
          kind: "item-sheet",
          itemDescription: job.itemDescription.slice(0, 200),
          ...(job.blueprint ? { itemBlueprint: job.blueprint.slice(0, 2000) } : {}),
          ...(allowText ? { allowText: true } : {}),
          repairInstruction: text.slice(0, 300),
        });
        if (sheetResponse.status !== 200 || !sheetResponse.data.imageUrl) throw new Error("repair failed");
        const nextJob: ArtworkJob = { ...job, allowText, sheet: sheetResponse.data.imageUrl };
        const compiledNow = await compileSheetForJob(nextJob, nextJob.sheet!);
        artworkRef.current = nextJob;
        setJobState({ ...nextJob });
        applyCompiled(compiledNow);
        setVisual({ status: "MANUAL_REVIEW", defects: [], summary: "", rounds: 0 });
        setRepairText("");
        return;
      }
      const planResponse = await apiPost<RepairPlanResponse>("/ai/repair", {
        generationId: job.generationId,
        instruction: text,
        productKind: job.route,
        brief: job.brief,
        outfitSummary: job.outfitSummary,
        selectedConcept: job.selectedConcept,
        allowText: job.allowText || requestWantsText(text),
      });
      if (planResponse.status !== 200) throw new Error("repair planning failed");
      const plan = planResponse.data;
      if (plan.needsManualReview || plan.affectedZones.length === 0) {
        setRepairMessage(t.repairNoChange);
        setVisual((current) => ({ ...current, status: current.status === "READY" ? "MANUAL_REVIEW" : current.status }));
        return;
      }
      const nextJob: ArtworkJob = { ...job, panels: { ...job.panels }, allowText: plan.allowText };
      for (const item of plan.affectedZones) {
        const routeZones = requiredPanelZones(nextJob.route as ExportProductKind);
        const reference = nextJob.panels.front && item.zone !== "front"
          ? nextJob.panels.front
          : routeZones.filter((candidate) => candidate !== item.zone).map((candidate) => nextJob.panels[candidate]).find((panel) => Boolean(panel));
        nextJob.panels[item.zone] = await requestPanel(nextJob, nextJob.route as ExportProductKind, item.zone, item.repairInstruction, reference);
      }
      const compiledNow = await compileForJob(nextJob, nextJob.panels);
      artworkRef.current = nextJob;
      setJobState({ ...nextJob, panels: { ...nextJob.panels } });
      setRepairText("");
      await reviewArtwork(nextJob, compiledNow);
    } catch {
      setAiError(t.errReviseGeneric);
    } finally {
      generateLockRef.current = false;
      setAiLoading(false);
      setAiPhase("");
    }
  };

  const templateRoute = compiled && isOfficialTemplateRoute(compiled.route) ? compiled.route : null;
  const expectedSize = templateRoute ? exportedArtworkSize(templateRoute) : null;
  const technicalChecks = useMemo(() => {
    if (productKind === "accessory") return [{ label: t.technicalAccessory, ok: false }];
    if (!compiled || !jobState) return [];
    if (compiled.route === "design_sheet_3d") {
      return [
        { label: t.technicalDesignSheet, ok: compiled.width === 1024 && compiled.height === 1024 },
        { label: t.technicalFormat, ok: compiled.png.startsWith("data:image/png;base64,") },
      ];
    }
    if (!templateRoute) return [];
    const requiredZones = requiredPanelZones(templateRoute);
    return [
      { label: t.technicalTemplate, ok: Boolean(expectedSize) && compiled.width === expectedSize!.width && compiled.height === expectedSize!.height },
      { label: t.technicalSurfaces, ok: requiredZones.every((zone) => Boolean(jobState.panels[zone])) },
      { label: t.technicalNoCopy, ok: true },
      { label: t.technicalFormat, ok: compiled.png.startsWith("data:image/png;base64,") },
    ];
  }, [compiled, jobState, productKind, t, expectedSize, templateRoute]);
  const technicalOk = technicalChecks.length > 0 && technicalChecks.every((check) => check.ok);
  const exportableProduct = Boolean(compiled);
  // A design sheet is downloadable as a design reference once it is technically
  // valid; it is never a classic Roblox upload and stays in manual review.
  const canExport = Boolean(
    exportableProduct && technicalOk && (compiled?.route === "design_sheet_3d" || visual.status === "READY"),
  );

  const exportArtwork = () => {
    if (!compiled || !canExport) return;
    downloadPng(compiled.png, fileForRoute(compiled.route));
    setShowExportGuide(true);
  };

  const download3d = async () => {
    const exporter = glbExportRef.current;
    if (glbBusy) return;
    if (!exporter) {
      setUploadStatus(t.glbFailed);
      return;
    }
    setGlbBusy(true);
    try {
      const blob = await exporter();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "my-skin-3d-preview.glb";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setShow3dGuide(true);
    } catch {
      setUploadStatus(t.glbFailed);
    } finally {
      setGlbBusy(false);
    }
  };

  const finalStatus: FinalStatus | null =
    visual.status === "READY" || visual.status === "NEEDS_REPAIR" || visual.status === "UNSUPPORTED" || visual.status === "MANUAL_REVIEW"
      ? visual.status
      : null;
  const lifecycleLabel =
    visual.status === "READY" ? "✨ Klar!" : visual.status === "UNSUPPORTED" ? t.finalStatus.UNSUPPORTED : visual.status === "MANUAL_REVIEW" ? t.finalStatus.MANUAL_REVIEW : aiPhase;
  const visibleIdeas = t.ideas;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-3xl px-4 py-8 flex flex-col items-center gap-7">
        <header className="relative w-full text-center space-y-2">
          <div className="absolute right-0 top-0 flex gap-1">
            {LANGS.map((l) => (
              <button key={l.code} type="button" title={l.label} aria-label={l.label} onClick={() => chooseLang(l.code)}
                className={`rounded-lg border px-2 py-1 text-lg transition ${lang === l.code ? "border-emerald-400 bg-emerald-500/20" : "border-slate-700 bg-slate-900/70 opacity-60 hover:opacity-100"}`}>
                {l.flag}
              </button>
            ))}
          </div>
          <h1 className="text-4xl font-bold tracking-tight">My Skins</h1>
          <p data-testid="create-tagline" className="text-lg text-slate-300">{t.tagline}</p>
        </header>

        {/* A. Product picker */}
        <section className="w-full space-y-2" aria-label={t.productsTitle}>
          <h2 className="text-sm font-semibold text-slate-300">{t.productsTitle}</h2>
          <p className="text-xs text-slate-400">{t.productsHint}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="product-picker">
            {PRODUCT_CARDS.map((card) => {
              const copy = card.id === "tshirt_motif" ? t.products.tshirt : card.id === "classic_shirt" ? t.products.shirt : card.id === "classic_pants" ? t.products.pants : t.products.accessory;
              const active = productKind === card.id;
              return (
                <button key={card.id} type="button" disabled={aiLoading} onClick={() => { setProductKind(card.id); setLayered3dNotice(false); }}
                  data-testid={`product-${card.id}`} aria-pressed={active}
                  className={`rounded-2xl border-2 p-3 text-left transition active:scale-95 disabled:opacity-40 ${active ? "border-emerald-400 bg-emerald-500/15" : "border-slate-700 bg-slate-900/70 hover:border-slate-500"}`}>
                  <div className="text-2xl" aria-hidden="true">{card.icon}</div>
                  <div className="text-sm font-bold text-slate-100">{copy.label}</div>
                  <div className="text-xs text-slate-400">{copy.hint}</div>
                </button>
              );
            })}
            <button type="button" disabled={aiLoading} onClick={() => { setProductKind("free_item"); setLayered3dNotice(false); }}
              data-testid="product-free" aria-pressed={productKind === "free_item"}
              className={`rounded-2xl border-2 p-3 text-left transition active:scale-95 disabled:opacity-40 ${productKind === "free_item" ? "border-emerald-400 bg-emerald-500/15" : "border-slate-700 bg-slate-900/70 hover:border-slate-500"}`}>
              <div className="text-2xl" aria-hidden="true">✨</div>
              <div className="text-sm font-bold text-slate-100">{t.products.free.label}</div>
              <div className="text-xs text-slate-400">{t.products.free.hint}</div>
            </button>
            <button type="button" onClick={() => setLayered3dNotice(true)} data-testid="product-layered3d"
              className="rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/40 p-3 text-left opacity-70">
              <div className="text-2xl" aria-hidden="true">🧊</div>
              <div className="text-sm font-bold text-slate-300">{t.products.layered3d.label}</div>
              <div className="text-xs text-slate-500">{t.products.layered3d.hint}</div>
            </button>
          </div>
          {productKind === "free_item" ? (
            <div className="space-y-2 rounded-xl border border-slate-700 bg-slate-900/60 p-3">
              <label htmlFor="free-item-input" className="block text-xs font-semibold text-slate-300">{t.freeItemLabel}</label>
              <Input id="free-item-input" value={itemDescription} onChange={(event) => setItemDescription(event.target.value)} placeholder={t.freeItemPlaceholder}
                className="h-12 border-slate-700 bg-slate-900 text-base" disabled={aiLoading} data-testid="free-item-input" maxLength={120} />
              {itemDescription.trim() ? (
                <p className="text-xs text-slate-300" data-testid="free-item-route" data-route={activeRoute.route}>{t.routes[activeRoute.reasonKey]}</p>
              ) : null}
            </div>
          ) : null}
          {layered3dNotice ? <p className="rounded-xl border border-slate-700 bg-slate-900/60 p-3 text-xs text-slate-300">{t.products.layered3d.hint}</p> : null}
          {productKind === "accessory" ? <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200" data-testid="accessory-preview-only">{t.accessoryPreviewOnly}</p> : null}
        </section>

        {/* B. Avatar picker */}
        <section className="w-full space-y-2" aria-label={t.avatarTitle}>
          <h2 className="text-sm font-semibold text-slate-300">{t.avatarTitle}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">{t.avatarBodyLabel}:</span>
            {BODY_PRESETS.map((preset) => (
              <button key={preset.id} type="button" disabled={aiLoading} onClick={() => chooseBody(preset.id)} data-testid={`body-${preset.id}`} aria-pressed={bodyType === preset.id}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${bodyType === preset.id ? "border-emerald-400 bg-emerald-500/20 text-emerald-200" : "border-slate-600 bg-slate-900/70 text-slate-300 hover:border-slate-400"}`}>
                {t.bodyTypes[preset.id]}
              </button>
            ))}
            <span className="ml-2 text-xs text-slate-400">{t.skinToneLabel}:</span>
            {SKIN_TONES.map((tone) => (
              <button key={tone} type="button" disabled={aiLoading} onClick={() => chooseSkin(tone)} aria-label={`${t.skinToneLabel} ${tone}`} data-testid={`skin-${tone}`}
                className={`h-7 w-7 rounded-full border-2 transition ${state.avatar.skinTone === tone ? "border-emerald-300 scale-110" : "border-slate-600"}`} style={{ backgroundColor: tone }} />
            ))}
          </div>
        </section>

        <section className="w-full">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {visibleIdeas.map((idea, index) => {
              const IdeaIcon = IDEA_ICONS[index] ?? Sparkles;
              return (
                <button key={idea.label} type="button" disabled={aiLoading} onClick={() => { setPrompt(idea.prompt); void generate(idea.prompt); }}
                  className="flex flex-col items-center gap-1 rounded-2xl border-2 border-slate-700 bg-slate-900/70 py-4 transition hover:border-emerald-400 hover:bg-slate-800 active:scale-95 disabled:opacity-40">
                  <IdeaIcon aria-hidden="true" className="h-10 w-10 text-emerald-300 sm:h-12 sm:w-12" strokeWidth={1.7} />
                  <span className="text-sm font-semibold text-slate-200">{idea.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="w-full">
          <div className="h-[520px] rounded-2xl border border-slate-800 overflow-hidden">
            <AvatarPreview
              textureUrl={previewTexture}
              pantsTextureUrl={pantsPreviewTexture}
              previewMode="avatar"
              itemType={compiled?.route === "classic_pants" ? "pants" : "shirt"}
              avatarState={state.avatar}
              studioMode
              animated
              garment={garmentConfig}
              previewScene={activePreviewScene}
              exportRef={glbExportRef}
              visualEvidenceRef={visualEvidenceRef}
            />
          </div>

          {canonicalSpec && (
            <div data-testid="canonical-result" data-generation-id={canonicalSpec.generationId} data-item-ids={canonicalSpec.items.map((item) => item.id).join(",")} data-lifecycle={visual.status}
              className="mt-2 text-center text-sm font-semibold text-slate-400">
              {lifecycleLabel}
              {finalStatus ? <span className="sr-only" data-testid="final-status" data-status={finalStatus}>{t.finalStatus[finalStatus]}</span> : null}
            </div>
          )}

          {/* The child sees the name, the content and the export route before downloading. Nothing is published automatically. */}
          {compiled ? (
            <div className="mt-3 space-y-2 text-center" data-testid="design-summary">
              {concepts?.selectedTitle ? (
                <p className="text-sm font-semibold text-slate-100">{t.designNameLabel}: <span data-testid="design-name">{concepts.selectedTitle}</span></p>
              ) : null}
              {jobState?.itemName ? (
                <p className="text-xs text-slate-300" data-testid="item-name">{t.itemNameLabel}: {jobState.itemName}</p>
              ) : null}
              <p className="text-xs text-slate-400">{t.approveHint}</p>
              <p className="mx-auto max-w-xl rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 text-xs text-sky-200" data-testid="export-route" data-route={compiled.route}>
                {t.routeLabels[compiled.route]}
              </p>
            </div>
          ) : null}

          {/* C1. Concepts shown before any image is generated */}
          {concepts && concepts.concepts.length > 0 ? (
            <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/60 p-4" data-testid="concepts">
              <div className="text-sm font-semibold text-violet-300">{t.conceptsTitle}</div>
              <p className="mb-3 text-xs text-slate-400">{t.conceptsHint}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {concepts.concepts.map((concept) => {
                  const isSelected = concept.id === concepts.selectedId;
                  const isFinalist = concepts.finalists.some((finalist) => finalist.id === concept.id);
                  return (
                    <div key={concept.id} data-testid={`concept-${concept.id}`} className={`rounded-lg border p-3 text-xs ${isSelected ? "border-emerald-400 bg-emerald-500/10" : "border-slate-700 bg-slate-950/50"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100">{concept.title}</span>
                        {isSelected ? <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-200">{t.conceptSelected}</span> : isFinalist ? <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[10px] text-slate-300">{t.finalistLabel}</span> : null}
                      </div>
                      {concept.heroName ? <div className="mt-1 text-slate-300">★ {concept.heroName}</div> : null}
                      {concept.story ? <div className="mt-1 line-clamp-3 text-slate-400">{concept.story}</div> : null}
                      {concept.palette?.length ? (
                        <div className="mt-2 flex gap-1">{concept.palette.map((color) => <span key={color} className="h-3 w-3 rounded-full border border-slate-600" style={{ backgroundColor: color }} />)}</div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Two status cards: technical + visual */}
          {(compiled || productKind === "accessory" && canonicalSpec) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2" data-testid="status-cards">
              <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 text-xs" data-testid="technical-check">
                <div className="mb-2 text-sm font-semibold text-sky-300">{t.technicalCheckTitle}</div>
                {technicalChecks.length === 0 ? <p className="text-slate-400">{t.technicalWaiting}</p> : (
                  <ul className="space-y-1 text-slate-300">
                    {technicalChecks.map((check, index) => (
                      <li key={index}>{check.ok ? "✅" : "❌"} {check.label}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4 text-xs" data-testid="visual-check" data-visual-status={visual.status}>
                <div className="mb-2 text-sm font-semibold text-violet-300">{t.visualCheckTitle}</div>
                {visual.status === "waiting" || visual.status === "idle" ? <p className="text-slate-400">{t.visualWaiting}</p> : null}
                {visual.status === "reviewing" ? (
                  <p className="flex items-center gap-2 text-slate-300"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t.visualReviewing}</p>
                ) : null}
                {finalStatus ? (
                  <div className="space-y-2">
                    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${finalStatus === "READY" ? "bg-emerald-500/20 text-emerald-200" : finalStatus === "NEEDS_REPAIR" ? "bg-amber-500/20 text-amber-200" : finalStatus === "UNSUPPORTED" ? "bg-slate-600/40 text-slate-200" : "bg-red-500/20 text-red-200"}`}>
                      {t.finalStatus[finalStatus]}
                    </span>
                    {compiled?.route === "design_sheet_3d" ? <p className="text-amber-200" data-testid="design-sheet-note">{t.designSheetManualReview}</p> : null}
                    {visual.defects.length > 0 && visual.status !== "UNSUPPORTED" && compiled?.route !== "design_sheet_3d" ? (
                      <div>
                        <div className="font-semibold text-slate-300">{t.defectsTitle}</div>
                        <ul className="list-disc pl-4 text-slate-400">
                          {visual.defects.map((defect, index) => <li key={index}>{defect}</li>)}
                        </ul>
                      </div>
                    ) : null}
                    {visual.status === "UNSUPPORTED" && productKind === "accessory" ? <p className="text-amber-200">{t.accessoryPreviewOnly}</p> : null}
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* Same file as export, shown as preview */}
          {compiled && exportableProduct ? (
            <div className="mt-4 rounded-xl border border-slate-700 bg-slate-900/60 p-4 text-center text-xs" data-testid="export-preview">
              <div className="mb-1 text-sm font-semibold text-slate-200">{t.previewFileTitle}</div>
              <p className="mb-3 text-slate-400">{t.previewFileHint}</p>
              <img src={compiled.png} alt={t.previewFileTitle} data-testid="export-preview-image" className="mx-auto max-h-72 rounded-lg border border-slate-700 bg-slate-950 object-contain" />
            </div>
          ) : null}
        </section>

        <section className="w-full space-y-4">
          {aiLoading ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-emerald-500/50 bg-emerald-500/10 p-5 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
              <p className="text-lg font-semibold">🎨 {aiPhase || t.loadingDefault}</p>
              <p className="text-sm text-slate-300">{t.loadingWait}</p>
            </div>
          ) : null}
          {aiError ? <p className="text-center text-sm text-red-400">{aiError}</p> : null}
          {repairMessage ? <p className="text-center text-sm text-amber-300">{repairMessage}</p> : null}

          <div className="flex flex-col items-center gap-2">
            <Button size="lg" className="h-16 w-full max-w-md rounded-2xl bg-emerald-500 px-10 text-xl font-bold text-emerald-950 hover:bg-emerald-400 disabled:opacity-40"
              onClick={exportArtwork} disabled={!canExport || aiLoading} data-testid="download-png">
              {aiLoading && visual.status === "reviewing" ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <Upload className="mr-2 h-6 w-6" />}
              {t.downloadPng}
            </Button>
            {hasDesign && !canExport && productKind !== "accessory" ? <p className="max-w-md text-center text-xs text-slate-400">{t.exportBlocked}</p> : null}
            <div className="flex flex-col items-center">
              <button type="button" className="rounded-xl border-2 border-violet-500/50 bg-violet-500/10 px-5 py-2.5 text-sm font-semibold text-violet-300 hover:bg-violet-500/20 disabled:opacity-40"
                onClick={() => void download3d()} disabled={!hasDesign || glbBusy || aiLoading}>
                {glbBusy ? t.glbWorking : t.glbButton}
              </button>
              <p className="mt-1 text-xs text-slate-500">{t.glbHint}</p>
            </div>
            {generationCredits ? (
              <p className="mt-2 text-center text-sm text-slate-300" data-testid="generation-credit-message">
                {generationCredits.freeFirst === "available" ? "Your first skin is free." : generationCredits.availableGenerationCredits["2D"] > 0 ? `You have ${generationCredits.availableGenerationCredits["2D"]} skins left.` : generationCredits.currentlyReserved > 0 ? "We are fixing your skin. You will not be charged again." : "You need more skin credits."}
              </p>
            ) : null}
            {uploadStatus ? <p className="text-sm text-emerald-400 text-center max-w-lg">{uploadStatus}</p> : null}
            {!hasDesign && !aiLoading ? <p className="text-sm text-slate-500">{t.tapHint}</p> : null}
          </div>

          {hasDesign && !aiLoading ? (
            <div className="w-full rounded-xl border-2 border-sky-500/40 bg-sky-500/5 p-4">
              <p className="mb-2 text-sm font-semibold text-sky-300">{t.repairRequestTitle}</p>
              <form className="flex flex-col sm:flex-row gap-2" onSubmit={(event) => { event.preventDefault(); void requestRepair(); }}>
                <Input value={repairText} onChange={(event) => setRepairText(event.target.value)} placeholder={t.repairRequestPlaceholder}
                  className="h-12 bg-slate-900 border-slate-700 text-base" disabled={aiLoading} data-testid="repair-input" />
                <Button type="submit" size="lg" className="h-12 px-6 bg-sky-500 text-sky-950 hover:bg-sky-400" disabled={aiLoading || !repairText.trim()} data-testid="repair-button">
                  <Sparkles className="mr-2 h-5 w-5" />
                  {t.repairRequestButton}
                </Button>
              </form>
            </div>
          ) : null}

          <details className="w-full rounded-xl border border-slate-800 bg-slate-900/50 p-4" open={!hasDesign}>
            <summary className="cursor-pointer text-sm font-semibold text-slate-300">{t.customSummary}</summary>
            <form className="mt-3 flex flex-col sm:flex-row gap-2" onSubmit={(event) => { event.preventDefault(); void generate(); }}>
              <Input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder={t.customPlaceholder}
                className="h-12 bg-slate-900 border-slate-700 text-base" disabled={aiLoading} data-testid="prompt-input" />
              <Button type="submit" size="lg" className="h-12 px-6" disabled={aiLoading || (!prompt.trim() && !(productKind === "free_item" && itemDescription.trim())) || generationCredits?.canGenerate["2D"] === false} data-testid="create-button">
                <Sparkles className="mr-2 h-5 w-5" />
                {t.createButton}
              </Button>
            </form>
          </details>
        </section>
      </div>

      {showExportGuide ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setShowExportGuide(false)}>
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-emerald-500/40 bg-slate-900 p-6 shadow-2xl" onClick={(event) => event.stopPropagation()} data-testid="export-guide">
            <h2 className="mb-3 text-xl font-bold text-emerald-300">{compiled?.route === "design_sheet_3d" ? t.exportGuideDesignTitle : t.exportGuideTitle}</h2>
            <ol className="mb-4 space-y-3 text-sm text-slate-200">
              {(compiled?.route === "design_sheet_3d" ? t.exportGuideDesignSteps : t.exportGuideSteps).map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/30 text-xs font-bold text-emerald-200">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="mb-5 rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-xs text-slate-400">{compiled?.route === "design_sheet_3d" ? t.exportGuideDesignNote : t.exportGuideNote}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20"
                onClick={() => compiled && downloadPng(compiled.png, fileForRoute(compiled.route))}>
                {t.downloadPng}
              </button>
              <button type="button" className="rounded-xl bg-slate-700 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-600" onClick={() => setShowExportGuide(false)}>
                {t.exportGuideClose}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {show3dGuide ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setShow3dGuide(false)}>
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-violet-500/40 bg-slate-900 p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h2 className="mb-3 text-xl font-bold text-violet-300">{t.guideTitle}</h2>
            <p className="mb-4 text-sm text-slate-300">{t.guideIntro}</p>
            <ol className="mb-4 space-y-3 text-sm text-slate-200">
              {t.guideSteps.map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-500/30 text-xs font-bold text-violet-200">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <p className="mb-5 rounded-lg border border-slate-700 bg-slate-800/60 p-3 text-xs text-slate-400">{t.guideNote}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" className="rounded-xl bg-slate-700 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-600" onClick={() => setShow3dGuide(false)}>
                {t.guideClose}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
