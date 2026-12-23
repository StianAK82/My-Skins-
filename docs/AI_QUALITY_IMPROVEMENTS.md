# AI quality improvements (compared with customuse.com)

Last updated: 2026-12-22.

## What customuse.com does well

From their public pages (December 2026):

- They pick the Roblox asset category first (classic clothing, layered clothing,
  rigid accessory, world asset), then generate inside those limits.
- They show several candidates and let the creator adjust fit and style before
  export.
- Their pipeline is Roblox-aware: category, scale and file packaging are part
  of the output.
- Roblox acquired Customuse in December 2026, so their Studio workflow will get
  stronger. We should not try to copy their 3D pipeline. We compete on classic
  clothing quality, real-world items, honesty and child-friendly approval.

Source: https://customuse.com/use-cases/roblox-developers ,
https://customuse.com/learn/make-roblox-3d-clothing-with-ai ,
https://about.roblox.com/newsroom/2026/12/roblox-expands-ai-capabilities-through-acquisition-of-customuse-and-flowstate

## Gaps in My Skins before this round

1. Every UV panel (front, back, sleeves, legs) was generated from text alone.
   The panels could get different palettes, fabrics, lighting or art styles.
2. The artwork prompt had no explicit quality bar for shading and thumbnail
   readability.
3. The design-sheet prompt had no quality bar either.
4. No fixed check existed that a panel without a reference image does not
   talk about one.

## Changes in this round

### 1. Reference panel for style consistency

- The first finished panel (front) is sent as `referenceImage` with each later
  `garment-zone` request.
- Server (`POST /ai/hero-image`, `kind: "garment-zone"`): when a PNG data URL
  `referenceImage` arrives, the image is generated with `gpt-image-1` image
  edit (`input_fidelity: "high"`) through the new helper
  `editArtworkWithReference` in `@workspace/integrations-openai-ai-server`.
  Without a reference, the route keeps using `images.generate`.
- The artwork prompt (`buildGarmentArtworkPrompt`, `referenceImage: true`) tells
  the model to match the reference panel's palette, material, light direction,
  line weight and style, to draw only the new region, and not to copy the
  reference composition.
- Repair paths also pass an untouched panel as reference, so a repaired panel
  matches the established design.
- The quality runner (`run-quality-suite.ts`) uses `/images/edits` with the
  front panel as reference for the remaining panels.

### 2. Quality bar in prompts

- Artwork prompt: layered shading, clear value range, crisp readable shapes at
  avatar thumbnail size, clean fabric edges. No flat clip-art, muddy colors or
  plastic look.
- Design sheet prompt: layered shading, clear value range, crisp readable
  shapes. No flat clip-art or muddy colors.

### 3. Tests

- `garment-artwork.test.ts`: prompt with a reference panel asks for matching
  style and forbids copying the composition; a prompt without a reference does
  not mention a reference image.

## What is still untested

`OPENAI_API_KEY` is not set in this environment, so no real AI call was made.
Only the dry run of the quality suite was executed (16 cases, valid routes).
To verify the real effect:

1. Set `OPENAI_API_KEY` (and the database) where the app runs.
2. Run `pnpm --filter @workspace/api-server run test:quality` and compare
   `shirt-01`..`shirt-05`, `pants-01`..`pants-03` and `free-01`, `free-04`
   before and after this change. Look at palette, fabric and lighting match
   between front, back and sleeves/legs.
3. In the app, generate one shirt and one pair of trousers and read the
   five-view review result.
4. Score the results with the rubric in
   `docs/AI_CLASSIC_TEXTURE_QUALITY_TESTS.md`.

## Suggested next improvements (not done in this round)

1. Add a visual self-check of the compiled atlas before the five-view review:
   compare average colors per panel and send a mismatch to targeted repair.
2. Let the child pick a style preset (for example flat cartoon, painted,
   semi-realistic) as an explicit category choice, like Customuse's style
   options. Store it in the brief and in the review prompt.
3. Generate two front candidates for open-ended prompts and let the jury rank
   the rendered pixels, not only the text concepts.
4. Add a 3D/layered clothing path later, since Customuse already covers it.
