// Deterministic export-route classifier for free-text items.
// Mirrors artifacts/my-skins/src/lib/editor/product-route.ts.
//
// The child can write ANY piece of clothing or equipment in free text.
// Classic shirt/pants/T-shirt templates are used only when the item can
// honestly be drawn on one. Everything else gets a downloadable realistic
// design sheet plus an honest note that Roblox classic templates do not cover
// it and that it needs Roblox Studio or 3D/UGC.

export type ExportRoute =
  | "classic_shirt"
  | "classic_pants"
  | "tshirt_motif"
  | "avatar_preview"
  | "design_sheet_3d";

export type ItemCategory =
  | "upper_body"
  | "lower_body"
  | "full_body"
  | "headwear"
  | "footwear"
  | "handwear"
  | "backwear"
  | "accessory"
  | "print"
  | "unknown";

export type RouteReasonKey =
  | "template_upper"
  | "template_lower"
  | "template_tshirt"
  | "preview_accessory"
  | "design_sheet";

export type TemplateProductKind = "classic_shirt" | "classic_pants" | "tshirt_motif";

export type ItemRouteDecision = {
  route: ExportRoute;
  itemName: string;
  itemCategory: ItemCategory;
  /** Template the artwork is compiled into; null when no classic template fits. */
  templateKind: TemplateProductKind | null;
  /** True only when the PNG is an official Roblox classic template upload. */
  officialTemplate: boolean;
  reasonKey: RouteReasonKey;
};

const PRINT_RE =
  /\b(motiv|motivet|trykk|print|logo|emblem|merke|grafikk|graphic|illustrasjon|klistremerke|sticker|bilde på t-?skjorte)\b/;
const HEADWEAR_RE =
  /\b(hatt|hatter|hat|hats|caps?|kaps?|kasket|skyggelue|lue|luve|beanie|hjelm|helmet|krone|crown|tiara|diadem|maske|mask|briller|glasses|goggles|solverbriller|kokkehatt|kokkelue|chef ?hat|bøttehatt|bucket ?hat|flosshatt|top ?hat|cylinderhatt|pannebånd|hårbånd|bandana|øreklokker|headset|headphones|hodeplagg|hijab|turban)\b/;
const FOOTWEAR_RE =
  /\b(sko|skoene|sneakers?|snikkers?|snikers?|joggesko|treningssko|støvler?|boots?|sandaler?|slippers?|tøfler?|klogger?|clogs?|skøyter?|rulleskøyter?|fjellsko|arbeidsstøvler?|vernestøvler?|badesko|fotballsko|sokker?|socks?)\b/;
const HANDWEAR_RE =
  /\b(hansker?|gloves?|votter?|mittens?|håndbeskytter|håndleddsbeskytter|vambrace|armbeskytter|fingerbøll)\b/;
const BACKWEAR_RE =
  /\b(ryggsekk|backpack|sekk|veske|bag|skulderveske|bagasje|koffert|kiste|quiver|kogger|kappe|cape|kåpe|mantel|skjold|shield|sverd|sword|våpen|weapon|vinger|wings|hale|tail|fane|banner|parasoll|paraply)\b/;
const ACCESSORY_RE =
  /\b(belte|belt|halskjede|necklace|kjede|skjerf|scarf|sjal|klokke|watch|armbånd|bracelet|smykke|ring|brystnål|nål|pin|medalje|medal)\b/;
const FULL_BODY_SPECIFIC_RE =
  /\b(wetsuit|våtdrakt|vaatdragt|overall|kjeledress|heldress|vinterdress|parkdress|jumpsuit|onepiece|one-piece|badedrakt|swimsuit|superheltdrakt|spacedrakt|romdrakt|astronautdrakt|rustningssett|full rustning|hel rustning|kroppsrustning|chainmail|ringbrynje|panserdrakt|munkedrakt|kostyme|habitt)\b/;
const UPPER_BODY_RE =
  /\b(skjorte|skjorter|shirt|shirts|bluse|blouse|t-?skjorte|t-?shirt|tshirt|tee|genser|sweater|jumper|hettegenser|hoodie|jakke|jakker|jacket|jackets|frakk|coat|blazer|blazerjakke|vest|vester|ve?st|refleksvest|hi-?vis|uniform|uniformsjakke|arbeidsjakke|sportstopp|sportsbh|treningsoverdel|fotballdrakt|fotballtrøye|jersey|trøye|kokkejakke|chef ?jacket|brystplate|breastplate|rustning|armor|armour|panser|fleece|ullgenser|cardigan|poncho|vinterjakke|boblejakke|dunjakke|regnjakke|vindjakke|treningsjakke|joggejakke|skjort)\b/;
const LOWER_BODY_RE =
  /\b(bukse|bukser|pants|trousers|jeans|olabukse|joggebukse|joggers|cargobukse|arbeidsbukse|arbeidsbukser|skibukse|varmebukse|tights|leggings|strømpebukse|underbukse|truse|boksershorts|boxer|kortbukse)\b/;
const FULL_BODY_GENERIC_RE =
  /\b(kjole|kjoler|dress|gown|ballkjole|brudekjole|skjørt|skjørt|skirt|shorts)\b/;

function normalise(text: string): string {
  return text.normalize("NFKC").toLowerCase();
}

export function cleanItemName(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, 80);
}

function templateDecision(
  route: TemplateProductKind,
  reasonKey: RouteReasonKey,
  itemCategory: ItemCategory,
  itemName: string,
): ItemRouteDecision {
  return {
    route,
    itemName,
    itemCategory,
    templateKind: route,
    officialTemplate: true,
    reasonKey,
  };
}

export function classifyItemRoute(input: {
  productKind?: string;
  itemDescription?: string;
  prompt?: string;
}): ItemRouteDecision {
  const productKind = input.productKind;
  const itemName = cleanItemName(input.itemDescription ?? "");

  // Fixed shortcut cards stay shortcuts, not limits.
  if (productKind === "classic_shirt") {
    return templateDecision("classic_shirt", "template_upper", "upper_body", itemName);
  }
  if (productKind === "classic_pants") {
    return templateDecision("classic_pants", "template_lower", "lower_body", itemName);
  }
  if (productKind === "tshirt_motif") {
    return templateDecision("tshirt_motif", "template_tshirt", "print", itemName);
  }
  if (productKind === "accessory") {
    return {
      route: "avatar_preview",
      itemName,
      itemCategory: "accessory",
      templateKind: null,
      officialTemplate: false,
      reasonKey: "preview_accessory",
    };
  }

  // The item description alone decides the route. Wishes in the prompt
  // (colors, details, other gear mentioned) must never change the route.
  // The prompt is only a fallback when no description was written.
  const description = normalise(input.itemDescription ?? "").trim();
  const text = description || normalise(input.prompt ?? "").trim();
  const designSheet = (itemCategory: ItemCategory): ItemRouteDecision => ({
    route: "design_sheet_3d",
    itemName,
    itemCategory,
    templateKind: null,
    officialTemplate: false,
    reasonKey: "design_sheet",
  });

  if (!text) return designSheet("unknown");
  if (PRINT_RE.test(text)) {
    return templateDecision("tshirt_motif", "template_tshirt", "print", itemName);
  }
  if (HEADWEAR_RE.test(text)) return designSheet("headwear");
  if (FOOTWEAR_RE.test(text)) return designSheet("footwear");
  if (HANDWEAR_RE.test(text)) return designSheet("handwear");
  if (BACKWEAR_RE.test(text)) return designSheet("backwear");
  if (ACCESSORY_RE.test(text)) return designSheet("accessory");
  if (FULL_BODY_SPECIFIC_RE.test(text)) return designSheet("full_body");
  if (UPPER_BODY_RE.test(text)) {
    return templateDecision("classic_shirt", "template_upper", "upper_body", itemName);
  }
  if (LOWER_BODY_RE.test(text)) {
    return templateDecision("classic_pants", "template_lower", "lower_body", itemName);
  }
  if (FULL_BODY_GENERIC_RE.test(text)) return designSheet("full_body");
  // Unknown item: never pretend a classic template fits it.
  return designSheet("unknown");
}

export function isOfficialTemplateRoute(route: ExportRoute): route is TemplateProductKind {
  return route === "classic_shirt" || route === "classic_pants" || route === "tshirt_motif";
}
