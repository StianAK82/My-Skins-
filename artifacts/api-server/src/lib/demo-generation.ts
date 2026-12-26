import { normalizeDesignPayload } from "./ai-normalize";
import { legacyToUniversalOutfitSpec, type LegacyOutfitPlan } from "./universal-outfit";

function outfitFromPrompt(prompt: string): LegacyOutfitPlan {
  const text = prompt.toLowerCase();
  const accessories: LegacyOutfitPlan["accessories"] = [];
  if (/\b(wings?|vinger)\b/.test(text)) accessories.push({ kind: "wings", color: "#F8FAFC", size: "large" });
  if (/\b(backpack|sekk|bag)\b/.test(text)) accessories.push({ kind: "backpack", color: "#1D4ED8", size: "medium" });
  if (/\b(cape|kappe)\b/.test(text)) accessories.push({ kind: "backpack", color: "#7C3AED", size: "large" });
  if (/\b(beanie|lue)\b/.test(text)) accessories.push({ kind: "cap", color: "#111827", size: "medium" });
  if (/\b(cap|caps|hat|hatt)\b/.test(text)) accessories.push({ kind: "cap", color: "#DC2626", size: "medium" });
  if (/\b(crown|krone)\b/.test(text)) accessories.push({ kind: "crown", color: "#F59E0B", size: "medium" });
  if (accessories.length === 0) accessories.push({ kind: "none", color: "#111827", size: "medium" });

  const hairStyle = /long hair|langt hår|princess|prinsesse/.test(text)
    ? "long"
    : /ponytail|hestehale/.test(text)
      ? "ponytail"
      : "short";

  return {
    top: /dress|kjole/.test(text) ? "dress" : /jacket|jakke|hoodie|hette/.test(text) ? (/hoodie|hette/.test(text) ? "hoodie" : "jacket") : "tshirt",
    bottom: /dress|kjole|skirt|skjørt/.test(text) ? "skirt" : /shorts/.test(text) ? "shorts" : "pants",
    shoes: /boot|støvl/.test(text) ? "boots" : "sneakers",
    hair: { style: /long|langt|wavy|bølget/.test(text) ? "long" : hairStyle, color: /blond/.test(text) ? "#F5D76E" : "#111111" },
    accessories: accessories.filter((item) => item.kind !== "none"),
    unsupported: [],
    reason: "demo",
  };
}

export function buildDemoGeneration(input: {
  prompt: string;
  generationId: string;
  itemType: "classic_shirt" | "classic_pants";
}) {
  const outfit = outfitFromPrompt(input.prompt);
  const text = input.prompt.toLowerCase();
  const colorPalette = /motorcycle|motorsykkel|moto/.test(text)
    ? ["#1D4ED8", "#111827", "#F8FAFC"]
    : /green jeans|grønne jeans|dark green/.test(text)
      ? ["#166534", "#14532D", "#052E16"]
      : /denim|dongeri|jacket|jakke/.test(text)
        ? ["#1E3A8A", "#F8FAFC", "#93C5FD"]
          : /stripe|stripete/.test(text)
            ? ["#64748B", "#F8FAFC", "#1E293B"]
            : /black jeans|svarte jeans/.test(text)
              ? ["#111827", "#F8FAFC", "#334155"]
              : /princess|prinsesse|dress|kjole|crown|krone/.test(text)
                ? ["#DB2777", "#F59E0B", "#FCE7F3"]
                : ["#2563EB", "#F97316", "#F8FAFC"];
  const result = normalizeDesignPayload(
    { prompt: input.prompt, itemType: input.itemType },
    { outfit, title: "Demo look", style: "kid studio", theme: input.prompt, colorPalette },
  ) as { style: string; colorPalette: string[] };
  const outfitSpec = legacyToUniversalOutfitSpec({
    generationId: input.generationId,
    prompt: input.prompt,
    style: result.style,
    palette: result.colorPalette,
    outfit,
  });
  return {
    meta: {
      generationId: input.generationId,
      status: "degraded" as const,
      warnings: [
        "Demo mode: OpenAI is not configured, so this look is sample data.",
        "Five-view browser visual acceptance is required before READY",
      ],
      deprecated: false,
      demo: true,
    },
    result,
    outfitSpec,
    finalSkinStatus: "NEEDS_REPAIR" as const,
    lifecycle: "external_verification_required" as const,
  };
}
