# Classic texture quality test protocol

## Running the fixed suite

The prompts and empty scorecards are in
`artifacts/api-server/quality-tests/classic-texture-suite.json` (version 3).
The suite covers classic shirt (hoodie, denim jacket, knitted sweater, football
kit with text, leather jacket, fantasy ranger tunic), classic pants (cargo,
jeans, tracksuit), classic T-shirt motifs (one without text, one with text), a
preview-only accessory, and free-text items outside the five fixed choices:

- `free-01` «refleksvest» → `classic_shirt` (reflective bands, front zipper, ID
  pocket, dark work shirt underneath),
- `free-02` «ryggsekk» → `design_sheet_3d` (padded back panel, shoulder straps,
  zip compartments, reflective strip, side bottle pocket),
- `free-03` «kokkehatt» → `design_sheet_3d` (tall pleated toque, band, trim),
- `free-04` «arbeidsbukse» → `classic_pants` (knee panels, thigh pockets,
  hammer loop, reflective piping).

All cases cover at least two avatar body types (blocky, slender, stocky).

Run the validation / dry run (works without any key):

```bash
pnpm --filter @workspace/api-server run test:quality -- --dry-run
```

Run real generations when a key is available (read from the environment only):

```bash
OPENAI_API_KEY=... pnpm --filter @workspace/api-server run test:quality
# optional: --case=shirt-01 and OPENAI_BASE_URL / QUALITY_CHAT_MODEL / QUALITY_IMAGE_MODEL
```

Without `OPENAI_API_KEY` the script runs the same validation and exits 0; it
does not block the package and it never writes fake results. With a key it:

1. validates that every free-text case is classified by code into the expected
   honest export route (classic template or design sheet);
2. asks the AI for a real-world item blueprint for each free-text item;
3. asks the AI for several concepts first, has the jury pick and improve one;
4. generates one separate image per UV surface for classic template routes, or
   one realistic front/back design sheet for `design_sheet_3d`;
5. compiles the final PNG with the same deterministic compiler the app uses.

Every artifact is saved under `artifacts/api-server/quality-tests/results/<caseId>/`:
`request.json`, `item-blueprint.json` (free-text cases), `concept.json`,
`panels/<zone>.png` or `panels/design-sheet.png`, `final.png` (classic routes)
or `design-sheet.png` (design sheet route), and `result.json` (plus
`summary.json` for the whole run). `result.json` records `exportRoute` and
`exportPathNote` so every case states its honest export path.

The script does not have a signed-in browser, so it records the five avatar
views (front, side, back, front 45°, back 45°) and the visual review as pending
and keeps `exportAllowed: false`. Design sheet cases end in `MANUAL_REVIEW`
with `exportAllowed: false` because they are not classic Roblox uploads. Capture
the views and the manual scores in the running app or with Playwright before
calling a case passed.

## What each real run must prove

- Every explicit user demand is present, including requested text (spelling is
  checked manually and by the AI reviewer; image models can still misspell, so
  `textAccuracy` stays a manual score and text on the garment is only allowed
  when the user asked for it).
- The design looks like the specific real-world item the child named: correct
  shape and cut, materials, seams, pockets, fasteners, buttons, reflective
  bands and logo placement where they really sit. A generic motif that does not
  suit the item fails.
- All required UV surfaces were filled by their own AI generation; no surface
  is a copy of another (the compiler rejects duplicates and missing surfaces).
- The compiled file uses the official Roblox template geometry from
  `docs/ROBLOX_TEMPLATES.md` (585×559 for shirt/pants, 512×512 transparent PNG
  for a T-shirt motif), or a 1024×1024 transparent design sheet PNG for items
  that do not fit any classic template.
- Unresolved critical defects block «Klar til eksport» and end as «Manuell
  kontroll nødvendig».

## Visual review and repair loop

The app compiles the texture, shows it on the chosen avatar (body type and skin
tone stay the same in all five views), and sends the five renders to the AI
reviewer together with the product kind, the avatar body type, whether the
user asked for text, the free-text item name and its blueprint. The reviewer
must check prompt match, hero visibility, coherence across surfaces, fit on the
chosen body type, seams/readability, originality (no protected characters,
logos or copies of specific creators), text spelling, classic export validity,
and real-world item correctness (shape, materials, seams, pockets, fasteners,
buttons, reflective bands, logo placement).

When the reviewer returns `NEEDS_REPAIR` with a `regenerate_texture` repair that
names one UV zone, only that zone is regenerated with the repair instruction,
the PNG is recompiled and the five views are reviewed again. The loop stops
after three attempts; any remaining defect ends in `MANUAL_REVIEW` and blocks
export. Defects without an exact texture zone (fit, clipping, construction) are
never silently treated as fixed.

After the skin is finished, the child can write a change in plain language
(«gjør hetten grønn»). For classic template routes `/api/ai/repair` asks the AI
which surfaces must change, only those panels are regenerated, and the normal
compile + review loop runs again. For the design sheet route the single sheet
is re-rendered with the change and stays in manual review. The old
`/api/ai/improve` and `/api/ai/remix` endpoints stay disabled.

## Evaluator benchmark

`artifacts/api-server/src/lib/visual-review-benchmark.test.ts` is a fixed
benchmark for the evaluator gate: it proves that each of the ten observation
types (including `realWorldItemCorrect`) is detected, that READY is rejected
while any defect exists, that repairable texture defects are sent to targeted
repair within the fixed round limit, and that unrepairable defects end in
MANUAL_REVIEW or UNSUPPORTED. The reviewer prompt is also checked to include
the named real-world item and its blueprint.

## Product scope and honest export routes

Free-text items are classified by code into an honest route (see
`docs/FREE_TEXT_ITEMS_AND_EXPORT_ROUTES.md`):

- classic T-shirt motif, shirt and pants are real 2D Roblox products and are
  compiled into the official templates;
- accessories (the «Tilbehør» shortcut) are shown on the avatar for preview only
  and are labelled «Ikke støttet» for export; they are not UGC items;
- any item that does not fit a classic template (hats, backpacks, shoes,
  gloves, belts, wetsuits, full suits …) gets a downloadable 1024×1024
  realistic design sheet and a clear note that it needs Roblox Studio or the
  3D/UGC route. It is never called a classic upload or Roblox-approved;
- 3D/UGC clothing stays a separate later project (the «3D-plagg (kommer
  senere)» card and the preview-only `.glb` download).
