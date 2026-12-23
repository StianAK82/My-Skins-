# Free-text items and honest export routes

The child is not limited to the fixed product cards. The four cards (T-shirt
motif, shirt, pants, accessory) stay as shortcuts. The «Noe annet – skriv
fritt» card lets the child write any piece of clothing or equipment in free
text: armor, wetsuit, chef hat, backpack, shoes, uniform, workwear, hi-vis
vest, sportswear, hats, gloves, belts and so on.

## 1. Code classifies the export route

`artifacts/api-server/src/lib/product-route.ts` (mirrored in
`artifacts/my-skins/src/lib/editor/product-route.ts`) maps the free-text item
to one honest route:

| Route | Meaning | Download |
| --- | --- | --- |
| `classic_shirt` | Upper-body item that can honestly be painted on the official Roblox classic Shirt template (shirt, hoodie, jacket, armor top, hi-vis vest, uniform, work jacket …). | 585×559 PNG, upload as Shirt on create.roblox.com |
| `classic_pants` | Lower-body item that fits the official Roblox classic Pants template (trousers, jeans, cargo, work trousers, joggers …). | 585×559 PNG, upload as Pants |
| `tshirt_motif` | A print / motif / logo for a classic T-shirt front. | 512×512 transparent PNG, upload as T-Shirt |
| `avatar_preview` | The fixed «Tilbehør» shortcut: shown on the avatar, not exportable yet, not a UGC item. | none |
| `design_sheet_3d` | Everything that does not fit a classic template (hat, chef hat, backpack, shoes, gloves, belt, wetsuit, full suit, shorts, skirt, dress, unknown items). | 1024×1024 PNG design sheet (front and back of the item alone) |

Unknown items always fall back to `design_sheet_3d`. The code never forces an
item into a classic template it cannot represent, and never claims a design
sheet is a classic upload or Roblox-approved.

## 2. AI understands the real-world item first

For a free-text item, `/api/ai/generate` runs a real-world blueprint step
before concepts are made (`itemBlueprintSchema` + `buildItemBlueprintPrompt`
in `artifacts/api-server/src/lib/garment-artwork.ts`). It records:

- the real shape and cut (`realWorldForm`),
- real materials,
- construction details (seams, pockets, fasteners, buttons, straps, lacing),
- functional details (for example reflective bands where safety gear has them),
- where each detail really sits (`surfacePlan`),
- what would be wrong for this item (`wrongForThisItem`).

The blueprint is passed to the concept director, the independent jury, the
structured builder and every artwork prompt. Artwork prompts
(`buildGarmentArtworkPrompt`, `buildDesignSheetPrompt`) require the artwork to
look like that specific thing, with real seams, pockets, fasteners, buttons,
reflective bands and logo placement — never a generic hero graphic or a motif
that does not fit the item. For a classic shirt template the sleeves can show
the real base layer under a sleeveless item (for example a work shirt under a
hi-vis vest).

## 3. Pipeline rules stay the same

- AI makes concepts, the jury picks and improves one, makes the images, the
  five-view visual review and the targeted repair rounds.
- Code does the UV mapping, technical validation, compilation and export.
- The visual review has a tenth observation, `realWorldItemCorrect`: the garment
  must look like the named real-world item, or the case is sent to repair or
  manual review and cannot become READY.
- Originality and text rules are unchanged (no protected characters, brands,
  logos or copies of specific creators; no text on the item unless requested).
- After generation the child can ask for a plain-language change. Classic
  template routes use `/api/ai/repair` (only the affected UV zones are
  regenerated, then compile + review again). The design sheet route re-renders
  the single design sheet with the change and keeps it in manual review.
- The child sees the design name, the item, the preview and the export route
  before downloading. Nothing is published automatically.

## 4. What Roblox actually supports

Roblox classic clothing is 2D Shirt, Pants and T-Shirt uploads on the official
templates (see `docs/ROBLOX_TEMPLATES.md`). Hats, backpacks, shoes, gloves,
belts, armor sets, wetsuits and other equipment are 3D items. They need Roblox
Studio or the 3D/UGC route (Roblox's own tools, fees and review rules). The app
says this clearly in the route banner and in the download guide for the design
sheet. It never calls anything «Roblox-godkjent» and never promises sales.
