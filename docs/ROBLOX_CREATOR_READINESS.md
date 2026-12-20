# Roblox creator readiness

## Research sources and limitation

This assessment was checked on 2026-12-20 against the official
[`Roblox/creator-docs`](https://github.com/Roblox/creator-docs) repository.
The Creator Hub and catalog websites themselves could not be opened because
their domains failed DNS resolution, so current live catalog products, prices,
and in-account screens were not inspected.

The official documentation sources checked were:

- [Classic clothing](https://github.com/Roblox/creator-docs/blob/main/content/en-us/avatar/classic-clothing.md)
- [Marketplace categories](https://github.com/Roblox/creator-docs/blob/main/content/en-us/marketplace/categories.md)
- [Marketplace policy](https://github.com/Roblox/creator-docs/blob/main/content/en-us/marketplace/marketplace-policy.md)
- [Marketplace fees and commissions](https://github.com/Roblox/creator-docs/blob/main/content/en-us/marketplace/marketplace-fees-and-commissions.md)
- [Publish to Marketplace](https://github.com/Roblox/creator-docs/blob/main/content/en-us/marketplace/publish-to-marketplace.md)
- [Rigid accessory specifications](https://github.com/Roblox/creator-docs/blob/main/content/en-us/avatar/rigid-accessories/specifications.md)
- [Layered accessory specifications](https://github.com/Roblox/creator-docs/blob/main/content/en-us/avatar/layered-accessories/specifications.md)

The checked Marketplace fees page was updated 2026-12-19, and the policy page
2026-12-09. Fees and eligibility may change; verify them in Creator Hub before
charging users or submitting items.

## What Roblox confirms about classic clothing

- Roblox defines classic clothing as **2D image assets** applied to a classic
  character's body surface. Classic T-shirts are a square image (for example
  512×512) applied to the front torso; classic Shirts cover the upper body and
  arms; classic Pants cover the lower body and legs.
- Roblox's linked official shirt/pants template ZIP contains both
  `Template-Shirts-R15.png` and `Template-Pants-R15.png` at **585×559 pixels**.
  That matches My Skins' compiled classic clothing dimensions.
- Roblox says these items can be worn on classic characters, but warns that
  **many user-generated avatars do not support 2D classic clothing**. It
  recommends testing the actual item in Studio before upload or sale.
- Roblox documents uploading through Creator Dashboard (Avatar Items → Classics)
  after testing. The classic-clothing page currently lists an **80 Robux upload
  fee per submission**. The wider Marketplace policy has additional account
  requirements; publication and sale are distinct from file upload.
- The Marketplace policy currently lists government-ID verification or a
  linked parent account with verification for upload/publication; publication
  also lists 2-step verification, a publishing advance, and Roblox Plus or
  Premium 1000/2200. The fee page says the exact applicable fees depend on asset
  type and directs creators to the live pricing calculator.

Therefore the earlier explanation was **correct for the file format and
wearability, but too broad**: it is wearable classic clothing, not a 3D garment,
and it will not work on every Marketplace avatar or in every experience.

## What My Skins can currently produce

- **Classic clothing:** the AI workflow creates zone-specific art and compiles
  classic shirt/pants PNG files at Roblox's 585×559 shirt/pants template size.
  The project-backed upload route explicitly accepts only classic shirts and
  pants. Tests cover generated-panel placement, compilation, and validation;
  they do not prove live Roblox acceptance.
- **Roblox upload:** an HTTP success means the upload endpoint accepted a
  request. It is not evidence that Roblox approved, published, or sold the
  item. The app's direct path calls an `itemconfiguration.roblox.com` endpoint
  not documented by the official Creator Docs pages reviewed here; its real
  behavior with the current OAuth flow is untested. The documented manual
  Creator Dashboard upload path is the reliable route to test first. The app
  has no Roblox publication or sales-status integration.
- **3D avatar export:** the GLB contains the rendered avatar scene and outfit.
  It is a preview/reference, not an isolated hat, a production accessory mesh,
  layered clothing, or a Roblox submission package.
- **Hats and other accessories:** currently preview-only. There is no
  Roblox-specific hat modeling, attachment/fit validation, submission, or
  moderation-status workflow.

## Verification performed

- Frontend tests: 68 passed; frontend typecheck passed; production build
  completed.
- API tests: 178 passed, including classic artifact compilation and upload
  capability checks.
- Live AI generation and Roblox upload were not run: `OPENAI_API_KEY`,
  `DATABASE_URL`, and Roblox OAuth configuration were absent, and Roblox
  domains did not resolve from this environment. No live quality score,
  moderation result, or sale result is available.

## Scope for a future original hat workflow

Treat hats as the first separate 3D product lane. Before enabling export or
submission, verify current Roblox accessory requirements from Creator Hub, then
implement and test each gate against those specifications:

1. Generate an original hat concept and a standalone asset, not a screenshot or
   an avatar-scene export.
2. Validate the required model structure, scale, attachment/fit, materials,
   resource budgets, and file format against the current official requirements.
3. Preview the actual standalone asset on supported avatar bodies and reject
   clipping, missing geometry, unsafe content, and unlicensed/copycat designs.
4. Add a separate authenticated submission flow and retain Roblox's returned
   asset identity and lifecycle status.
5. Show submission, moderation, publication, and sale as distinct states.
   Never infer approval or a sale from a successful upload request.
6. Verify account eligibility, fees, content policy, IP rights, and sale terms
   with live official documentation and a real eligible creator account before
   launch. Do not hard-code unverified fees or membership requirements.

No hat submission implementation is enabled by this assessment. The official
specifications are now available through GitHub, but a configured eligible
creator account and a Roblox Studio validation run are still missing. Keeping
the current hat preview-only is intentional until those gates can be tested.
