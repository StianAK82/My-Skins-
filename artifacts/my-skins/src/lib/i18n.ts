// Simple translation system for the whole page.
// Language is auto-detected from the browser (navigator.language) with a
// manual picker fallback; the choice is remembered in localStorage.
// To add a language: add its code to LANGS and a full Dict below.

export type Lang = "no" | "en";

export const LANGS: Array<{ code: Lang; flag: string; label: string }> = [
  { code: "no", flag: "🇳🇴", label: "Norsk" },
  { code: "en", flag: "🇬🇧", label: "English" },
];

const LANG_KEY = "mySkins.lang";

export function detectLang(): Lang {
  try {
    const stored = window.localStorage.getItem(LANG_KEY);
    if (stored && LANGS.some((l) => l.code === stored)) return stored as Lang;
  } catch {
    /* storage unavailable */
  }
  const nav = (navigator.language || "").toLowerCase();
  if (nav.startsWith("no") || nav.startsWith("nb") || nav.startsWith("nn")) return "no";
  return LANGS.some((l) => nav.startsWith(l.code)) ? (nav.slice(0, 2) as Lang) : "en";
}

export function saveLang(lang: Lang) {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* storage unavailable */
  }
}

export type Dict = {
  tagline: string;
  ideas: Array<{ emoji: string; label: string; prompt: string }>;
  // Kid-friendly names for outfit values (tops, accessories, hair styles …).
  itemNames: Record<string, string>;
  slotNames: Record<string, string>;
  // Labels used in the direct-upload status ("overdelen", "buksa" …).
  garmentLabels: { shirt: string; pants: string; tshirt: string };
  uploadDoneMsg: string;
  directDone: (items: string) => string;
  sentDirectPrefix: (items: string) => string;
  directFailed: (failed: string) => string;
  robloxLoginAborted: string;
  paymentApprovedSending: string;
  paidCreditsPrefix: string;
  paidNoDownloadHint: string;
  paidButConsumeFailed: string;
  paidNoPending: string;
  paymentNotCompleted: string;
  paymentVerifyFailed: string;
  phaseCreating: string;
  phaseDrawing: string;
  phaseRevising: string;
  phaseDrawingNew: string;
  errMotif: string;
  errBusy: string;
  errGeneric: string;
  errTooLong: string;
  errPii: string;
  errBlocked: string;
  errIp: string;
  errReviseTopDraw: string;
  errReviseGeneric: string;
  // Diff / item-list strings.
  fieldTop: string;
  fieldBottom: string;
  fieldShoes: string;
  fieldHair: string;
  newColor: string;
  removed: (x: string) => string;
  added: (x: string) => string;
  itemNewColor: (x: string) => string;
  itemUpdated: (x: string) => string;
  conflict: (kind: string, slot: string) => string;
  changedNow: string;
  goesIntoRoblox: string;
  goesIntoRobloxHint: string;
  previewOnlyTitle: string;
  previewOnlyHint: string;
  headcoverChoiceTitle: string;
  headcoverNone: string;
  unsupportedTitle: string;
  loadingDefault: string;
  loadingWait: string;
  working: string;
  sendToRoblox: string;
  loggedInAsPrefix: string;
  loggedInAsSuffix: string;
  logout: string;
  loginWithRoblox: string;
  creditsLeft: (n: number) => string;
  priceInfo: string;
  redownload: string;
  tapHint: string;
  reviseTitle: string;
  revisePlaceholder: string;
  reviseButton: string;
  undoButton: string;
  customSummary: string;
  customPlaceholder: string;
  createButton: string;
  sendingDirect: string;
  sendingToPayment: string;
  cantStartPayment: string;
  genericFail: string;
  // 2D/3D delivery choice + parent guide for the 3D route.
  glbButton: string;
  glbHint: string;
  glbWorking: string;
  glbFailed: string;
  guideTitle: string;
  guideIntro: string;
  guideSteps: string[];
  guideNote: string;
  guideClose: string;
  guideDownloadAgain: string;
};

const no: Dict = {
  tagline: "Trykk på et bilde – så lager vi skinnet!",
  ideas: [
    { emoji: "🐉", label: "Drage", prompt: "en kul grønn drage som puster oransje ild" },
    { emoji: "🥷", label: "Ninja", prompt: "en tøff svart ninja med rødt pannebånd og sverd" },
    { emoji: "👸", label: "Prinsesse", prompt: "en vakker prinsessekjole i rosa og gull med glitter og krone" },
    { emoji: "🦄", label: "Enhjørning", prompt: "en søt regnbue-enhjørning med stjerner og glitter" },
    { emoji: "⚽", label: "Fotball", prompt: "en kul fotballdrakt med fotball på brystet og striper" },
    { emoji: "🧟", label: "Zombie", prompt: "en skummel grønn zombie med revet t-skjorte" },
    { emoji: "🦸", label: "Superhelt", prompt: "en superheltdrakt i rødt og blått med lyn på brystet" },
    { emoji: "🐱", label: "Kattepus", prompt: "en søt katt med rosa sløyfe og poter" },
    { emoji: "🚀", label: "Astronaut", prompt: "en hvit NASA-astronautdrakt med hjelm, ryggsekk, rakett og stjerner" },
    { emoji: "🦈", label: "Hai", prompt: "en tøff blå hai med skarpe tenner" },
    { emoji: "🌋", label: "Lava", prompt: "svart drakt med glødende oransje lava og flammer" },
    { emoji: "🎮", label: "Gamer", prompt: "en kul gamer-hettegenser med spillkontroll og neonlys" },
  ],
  itemNames: {
    hoodie: "hettegenser", sweater: "genser", tshirt: "t-skjorte", jacket: "jakke", dress: "kjole",
    pants: "bukse", shorts: "shorts", skirt: "skjørt", sneakers: "joggesko", boots: "støvler",
    cap: "caps", beanie: "lue", hat: "hatt", helmet: "hjelm", crown: "krone", glasses: "briller",
    mask: "maske", unicorn_horn: "enhjørning-hette", dragon_hood: "drage-hette",
    wings: "vinger", backpack: "ryggsekk", bag: "veske", necklace: "kjede",
    scarf: "skjerf", horns: "horn", tail: "hale", belt: "belte", gloves: "hansker",
    jetpack: "jetpack", sword: "sverd", shoulder_guards: "skulderplater", shoulder_pet: "skuldervenn",
    aura: "lysring", flame_aura: "ildring", pixel_aura: "pikselgnister", wavy: "bølgete",
    short: "kort", long: "langt", ponytail: "hestehale", twintails: "to haler", spiky: "piggete",
    curly: "krøllete", braids: "fletter", none: "ingen",
  },
  slotNames: { hat: "hode", back: "rygg", neck: "hals", leftShoulder: "venstre skulder", rightShoulder: "høyre skulder", aura: "aura" },
  garmentLabels: { shirt: "overdelen", pants: "buksa", tshirt: "t-skjorta" },
  uploadDoneMsg:
    "Klesfilene er lastet ned: overdel (Shirt), bukse (Pants) og t-skjorte-motiv. Roblox-siden er åpnet for manuell opplasting. Innsending betyr ikke at Roblox har godkjent, publisert eller solgt varen.",
  directDone: (items) => `Klesfilene (${items}) er sendt til Roblox. Dette bekrefter bare innsending – Roblox må fortsatt behandle varen. My Skins kan ikke bekrefte godkjenning, publisering eller salg.`,
  sentDirectPrefix: (items) => `Sendt direkte: ${items}. `,
  directFailed: (failed) => `Direkte opplasting av ${failed} ble ikke bekreftet. Sjekk Roblox-kontoen og Creator Hub for gjeldende krav. `,
  robloxLoginAborted: "Roblox-innloggingen ble avbrutt. Prøv igjen, eller last ned filene manuelt.",
  paymentApprovedSending: "Betaling godkjent! Sender antrekket til Roblox…",
  paidCreditsPrefix: "Betaling godkjent – du har fått 3 opplastinger!",
  paidNoDownloadHint: "Startet ikke nedlastingen? Bruk knappen «Last ned filene på nytt» under.",
  paidButConsumeFailed: "Betaling godkjent, men opplastingen kunne ikke brukes. Trykk «Send til Roblox» igjen.",
  paidNoPending: "Betaling godkjent – du har fått 3 opplastinger! Lag skinnet på nytt og trykk «Send til Roblox».",
  paymentNotCompleted: "Betalingen ble ikke fullført. Prøv igjen.",
  paymentVerifyFailed: "Kunne ikke bekrefte betalingen. Prøv igjen.",
  phaseCreating: "Lager designet…",
  phaseDrawing: "Tegner klærne du beskrev… (kan ta opptil ett minutt)",
  phaseRevising: "Endrer skinnet…",
  phaseDrawingNew: "Tegner de nye klærne… (kan ta opptil ett minutt)",
  errMotif: "Designet er klart, men selve motivet kunne ikke tegnes. Prøv «Lag skin» igjen.",
  errBusy: "AI-en er opptatt eller grensen er nådd. Prøv igjen om litt.",
  errGeneric: "Noe gikk galt med AI-en. Prøv igjen, gjerne med en litt annen beskrivelse.",
  errTooLong: "Oi, teksten ble litt for lang! Prøv å beskrive skinet ditt med færre ord. 😊",
  errPii: "Ikke skriv navn, adresse eller telefonnummer her. Beskriv bare skinet du ønsker deg! 😊",
  errBlocked: "Det der kan vi ikke lage. Prøv en annen idé – kanskje en kul drage eller en romhelt? 🐉",
  errIp: "Vi kan ikke kopiere ekte merker og logoer, men vi kan lage din helt egen kule variant! Prøv å beskrive stilen i stedet.",
  errReviseTopDraw: "Endringen er lagret, men den nye overdelen kunne ikke tegnes. Prøv igjen.",
  errReviseGeneric: "Endringen gikk ikke gjennom. Prøv igjen, gjerne med litt andre ord.",
  fieldTop: "Overdel",
  fieldBottom: "Underdel",
  fieldShoes: "Sko",
  fieldHair: "Hår",
  newColor: "ny farge",
  removed: (x) => `Fjernet: ${x}`,
  added: (x) => `Ny: ${x}`,
  itemNewColor: (x) => `${x}: ny farge`,
  itemUpdated: (x) => `${x}: oppdatert`,
  conflict: (kind, slot) => `${kind} (kun plass til én ting i ${slot}-sporet)`,
  changedNow: "🔁 Endret nå",
  goesIntoRoblox: "Blir med inn i Roblox 🎮",
  goesIntoRobloxHint: "Klær (gensere, bukser, kjoler …) kan lastes opp, det bestemmer Roblox.",
  previewOnlyTitle: "Ser du bare her 👀",
  previewOnlyHint: "Disse 3D-delene er bare forhåndsvisning i My Skins – de er ikke klargjort eller kontrollert for Roblox-opplasting.",
  headcoverChoiceTitle: "Velg hva som vises på hodet 🎩",
  headcoverNone: "Ingen",
  unsupportedTitle: "⚠️ Ikke støttet",
  loadingDefault: "Lager skinnet ditt…",
  loadingWait: "Vent litt – se på figuren! 👀",
  working: "Jobber…",
  sendToRoblox: "Send til Roblox!",
  loggedInAsPrefix: "🎮 Logget inn som",
  loggedInAsSuffix: "– klassiske klesfiler kan sendes til Roblox-kontoen din!",
  logout: "Logg ut",
  loginWithRoblox: "Logg inn med Roblox (send skins rett til kontoen din)",
  creditsLeft: (n) => `⭐ ${n} opplastinger igjen`,
  priceInfo: "10 kr gir 3 opplastinger (en voksen hjelper med betalingen)",
  redownload: "📥 Last ned filene på nytt (gratis – du har allerede betalt)",
  tapHint: "Trykk på et bilde øverst for å lage skinnet ditt!",
  reviseTitle: "🪄 Vil du endre noe? Skriv det her – resten beholdes!",
  revisePlaceholder: "F.eks. «gjør vingene større» eller «bare capsen blå»",
  reviseButton: "Endre",
  undoButton: "↩️ Angre siste endring",
  customSummary: "Skriv ditt eget skin (for store barn og voksne)",
  customPlaceholder: "F.eks. «svart drage-hettegenser med røde flammer»",
  createButton: "Lag skin",
  sendingDirect: "Sender antrekket rett til Roblox-kontoen din…",
  sendingToPayment: "Sender deg til betaling (10 kr for 3 opplastinger)…",
  cantStartPayment: "Kunne ikke starte betaling. Prøv igjen.",
  genericFail: "Noe gikk galt. Prøv igjen.",
  glbButton: "Last ned som 3D-fil (gratis)",
  glbHint: "3D-forhåndsvisning for foreldre med Roblox Studio – ikke kontrollert for Roblox-opplasting ennå",
  glbWorking: "Lager 3D-filen…",
  glbFailed: "Kunne ikke lage 3D-filen. Prøv igjen (3D-visningen må være synlig).",
  guideTitle: "🧊 Slik bruker du 3D-filen (for en voksen)",
  guideIntro: "3D-filen (.glb) er en forhåndsvisning av hele figuren og antrekket. Den er ikke en ferdig Roblox-hatt, et tilbehør eller et plagg som kan brukes eller selges.",
  guideSteps: [
    "Filen viser hele avatarscenen. Den inneholder ikke en isolert, validert hattmodell eller en Roblox-innsendingspakke.",
    "Ikke send denne GLB-filen inn eller markedsfør den som et Roblox-klart produkt.",
    "For å lage en salgbar Roblox-hatt må modellen bygges og valideres mot gjeldende Creator Hub-krav for tilbehør og Marketplace.",
    "Kontoens publiseringsadgang, eventuelle gebyrer, moderering og salgsvilkår må sjekkes i Roblox Creator Hub. My Skins kan ikke bekrefte disse kravene eller publisere og selge 3D-varer.",
  ],
  guideNote: "Klassiske klesfiler har en egen opplastingsflyt. En opplasting er ikke det samme som godkjenning, publisering eller salg.",
  guideClose: "Lukk",
  guideDownloadAgain: "📥 Last ned 3D-filen på nytt",
};

const en: Dict = {
  tagline: "Tap a picture – and we'll make your skin!",
  ideas: [
    { emoji: "🐉", label: "Dragon", prompt: "a cool green dragon breathing orange fire" },
    { emoji: "🥷", label: "Ninja", prompt: "a tough black ninja with a red headband and sword" },
    { emoji: "👸", label: "Princess", prompt: "a beautiful princess dress in pink and gold with glitter and a crown" },
    { emoji: "🦄", label: "Unicorn", prompt: "a cute rainbow unicorn with stars and glitter" },
    { emoji: "⚽", label: "Soccer", prompt: "a cool soccer kit with a football on the chest and stripes" },
    { emoji: "🧟", label: "Zombie", prompt: "a scary green zombie with a torn t-shirt" },
    { emoji: "🦸", label: "Superhero", prompt: "a superhero suit in red and blue with a lightning bolt on the chest" },
    { emoji: "🐱", label: "Kitty", prompt: "a cute cat with a pink bow and paws" },
    { emoji: "🚀", label: "Astronaut", prompt: "a white NASA astronaut suit with helmet, backpack, rocket and stars" },
    { emoji: "🦈", label: "Shark", prompt: "a tough blue shark with sharp teeth" },
    { emoji: "🌋", label: "Lava", prompt: "a black outfit with glowing orange lava and flames" },
    { emoji: "🎮", label: "Gamer", prompt: "a cool gamer hoodie with a game controller and neon lights" },
  ],
  itemNames: {
    hoodie: "hoodie", sweater: "sweater", tshirt: "t-shirt", jacket: "jacket", dress: "dress",
    pants: "pants", shorts: "shorts", skirt: "skirt", sneakers: "sneakers", boots: "boots",
    cap: "cap", beanie: "beanie", hat: "hat", helmet: "helmet", crown: "crown", glasses: "glasses",
    mask: "mask", unicorn_horn: "unicorn hood", dragon_hood: "dragon hood",
    wings: "wings", backpack: "backpack", bag: "bag", necklace: "necklace",
    scarf: "scarf", horns: "horns", tail: "tail", belt: "belt", gloves: "gloves",
    jetpack: "jetpack", sword: "sword", shoulder_guards: "shoulder guards", shoulder_pet: "shoulder buddy",
    aura: "light ring", flame_aura: "flame ring", pixel_aura: "pixel sparks", wavy: "wavy",
    short: "short", long: "long", ponytail: "ponytail", twintails: "twin tails", spiky: "spiky",
    curly: "curly", braids: "braids", none: "none",
  },
  slotNames: { hat: "head", back: "back", neck: "neck", leftShoulder: "left shoulder", rightShoulder: "right shoulder", aura: "aura" },
  garmentLabels: { shirt: "the top", pants: "the pants", tshirt: "the t-shirt" },
  uploadDoneMsg:
    "Your clothing files were downloaded: top (Shirt), pants (Pants) and t-shirt design. The Roblox page is open for manual upload. Submission does not mean Roblox has approved, published or sold the item.",
  directDone: (items) => `Clothing files (${items}) were sent to Roblox. This confirms submission only; Roblox still needs to process the item. My Skins cannot confirm approval, publication or sales.`,
  sentDirectPrefix: (items) => `Sent directly: ${items}. `,
  directFailed: (failed) => `Direct upload of ${failed} was not confirmed. Check your Roblox account and Creator Hub for current requirements. `,
  robloxLoginAborted: "The Roblox login was cancelled. Try again, or download the files manually.",
  paymentApprovedSending: "Payment approved! Sending your outfit to Roblox…",
  paidCreditsPrefix: "Payment approved – you got 3 uploads!",
  paidNoDownloadHint: "Download didn't start? Use the “Download the files again” button below.",
  paidButConsumeFailed: "Payment approved, but the upload couldn't be used. Press “Send to Roblox” again.",
  paidNoPending: "Payment approved – you got 3 uploads! Make your skin again and press “Send to Roblox”.",
  paymentNotCompleted: "The payment wasn't completed. Please try again.",
  paymentVerifyFailed: "Couldn't confirm the payment. Please try again.",
  phaseCreating: "Creating your design…",
  phaseDrawing: "Drawing the clothes you described… (can take up to a minute)",
  phaseRevising: "Changing your skin…",
  phaseDrawingNew: "Drawing the new clothes… (can take up to a minute)",
  errMotif: "The design is ready, but the picture couldn't be drawn. Try “Make skin” again.",
  errBusy: "The AI is busy or the limit was reached. Try again in a bit.",
  errGeneric: "Something went wrong with the AI. Try again, maybe with a slightly different description.",
  errTooLong: "Oops, that text got a bit long! Try describing your skin with fewer words. 😊",
  errPii: "Don't write names, addresses or phone numbers here. Just describe the skin you want! 😊",
  errBlocked: "We can't make that one. Try another idea – maybe a cool dragon or a space hero? 🐉",
  errIp: "We can't copy real brands or logos, but we can make your very own cool version! Try describing the style instead.",
  errReviseTopDraw: "The change was saved, but the new top couldn't be drawn. Try again.",
  errReviseGeneric: "The change didn't go through. Try again, maybe with different words.",
  fieldTop: "Top",
  fieldBottom: "Bottom",
  fieldShoes: "Shoes",
  fieldHair: "Hair",
  newColor: "new color",
  removed: (x) => `Removed: ${x}`,
  added: (x) => `New: ${x}`,
  itemNewColor: (x) => `${x}: new color`,
  itemUpdated: (x) => `${x}: updated`,
  conflict: (kind, slot) => `${kind} (only room for one thing in the ${slot} slot)`,
  changedNow: "🔁 Just changed",
  goesIntoRoblox: "Goes into Roblox 🎮",
  goesIntoRobloxHint: "Clothes (sweaters, pants, dresses …) can be uploaded – Roblox decides that.",
  previewOnlyTitle: "Only visible here 👀",
  previewOnlyHint: "These 3D parts are My Skins previews only – they are not prepared or validated for Roblox upload.",
  headcoverChoiceTitle: "Pick what shows on the head 🎩",
  headcoverNone: "None",
  unsupportedTitle: "⚠️ Not supported",
  loadingDefault: "Making your skin…",
  loadingWait: "Hang on – watch your character! 👀",
  working: "Working…",
  sendToRoblox: "Send to Roblox!",
  loggedInAsPrefix: "🎮 Logged in as",
  loggedInAsSuffix: "– classic clothing files can be sent to your Roblox account!",
  logout: "Log out",
  loginWithRoblox: "Log in with Roblox (send skins straight to your account)",
  creditsLeft: (n) => `⭐ ${n} uploads left`,
  priceInfo: "10 kr gives 3 uploads (ask a grown-up to help with payment)",
  redownload: "📥 Download the files again (free – you already paid)",
  tapHint: "Tap a picture at the top to make your skin!",
  reviseTitle: "🪄 Want to change something? Write it here – the rest stays!",
  revisePlaceholder: "E.g. “make the wings bigger” or “only the cap blue”",
  reviseButton: "Change",
  undoButton: "↩️ Undo last change",
  customSummary: "Write your own skin (for big kids and grown-ups)",
  customPlaceholder: "E.g. “black dragon hoodie with red flames”",
  createButton: "Make skin",
  sendingDirect: "Sending your outfit straight to your Roblox account…",
  sendingToPayment: "Taking you to payment (10 kr for 3 uploads)…",
  glbButton: "Download as 3D file (free)",
  glbHint: "3D preview download for parents with Roblox Studio – not validated for Roblox upload yet",
  glbWorking: "Creating the 3D file…",
  glbFailed: "Couldn't create the 3D file. Try again (the 3D preview must be visible).",
  guideTitle: "🧊 How to use the 3D file (for an adult)",
  guideIntro: "The 3D file (.glb) is a preview of the whole avatar and outfit. It is not a finished Roblox hat, accessory or wearable item for sale.",
  guideSteps: [
    "The file shows the full avatar scene. It does not contain an isolated, validated hat model or a Roblox submission package.",
    "Do not submit this GLB or advertise it as a Roblox-ready product.",
    "A Roblox hat for sale must be built and validated against current Creator Hub accessory and Marketplace requirements.",
    "Check account publishing eligibility, any fees, moderation and sales terms in Roblox Creator Hub. My Skins cannot confirm those requirements or publish and sell 3D items.",
  ],
  guideNote: "Classic clothing files use a separate upload flow. Uploading is not the same as approval, publication or a sale.",
  guideClose: "Close",
  guideDownloadAgain: "📥 Download the 3D file again",
  cantStartPayment: "Couldn't start payment. Please try again.",
  genericFail: "Something went wrong. Please try again.",
};

const DICTS: Record<Lang, Dict> = { no, en };

export function getDict(lang: Lang): Dict {
  return DICTS[lang] ?? DICTS.no;
}
