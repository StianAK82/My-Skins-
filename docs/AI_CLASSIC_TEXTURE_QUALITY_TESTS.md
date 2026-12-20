# Classic texture quality test protocol

## Running the manual suite

The prompts and empty scorecards are in
`artifacts/api-server/quality-tests/classic-texture-suite.json`. Run them only
against a configured database and OpenAI integration. Do not claim a visual
benchmark passed until these real runs and their images have been reviewed.

This workflow creates classic clothing/T-shirt image files. The app's separate
GLB preview export is not a Roblox UGC accessory or layered-clothing submission;
do not describe it as marketplace-ready or promise Roblox approval or resale.

For each case, save the original request, selected AI direction, the generated
image for each required UV zone, the final `585x559` PNG, front/back/side avatar
views, and a result record containing generation time, image-call count, retries,
model metadata, scores, and visible problems. Keep the exact exported PNG as the
source for the preview and upload path; never substitute fabricated output.

Review the same final PNG used by preview, download, and upload. Score realism,
UV placement, front/back consistency, sleeve/leg consistency, fabric detail,
construction, text accuracy (use `null` when not applicable), and overall
usability from 1–5. The average excludes `null`. Record visible problems in
plain language. Confirm that front, back, each sleeve, and each leg are distinct
AI-generated panels where applicable, that no large hero motif has been blindly
stamped across other regions, and that each panel fills its complete UV zone.

Image generation models can misspell or distort even explicitly constrained
text. Text accuracy therefore remains a manual score and a known limitation.

## Visual review and repair

The app submits five current avatar renders to the AI reviewer. When the reviewer
identifies a texture defect and names an existing UV zone, the app requests a new
image for that zone only and reviews the refreshed render once more. Geometry,
clipping, unsupported items, and defects without a precise texture zone are not
silently treated as repaired; they remain visible for manual review. Record both
review decisions and the repaired panel in the benchmark artifacts.

Generating each surface independently increases image-provider calls compared
with reusing one garment image. Track calls and generation time in each real run;
do not lower surface coverage by copying one generated panel to other regions.

