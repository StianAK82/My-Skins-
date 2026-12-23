# Roblox classic clothing templates

## Source of the template files

The official Roblox Classic Clothing Templates were downloaded on 2026-12-21 from:

`https://prod.docsiteassets.roblox.com/assets/accessories/classic-clothing/Classic-Clothing-Templates.zip`

That page is linked from Roblox's official documentation
`https://create.roblox.com/docs/avatar/classic-clothing`.

The zip (sha256 `678ddad004667f74dce223c7d1259e9dd437153c763639d7e668f3b532487c5d`)
contains two files, now stored unchanged in `artifacts/my-skins/public/templates/`:

| File | Size | sha256 |
| --- | --- | --- |
| `Template-Shirts-R15.png` | 585×559 | `c87e4dfbc6cbee15e7f7283a74983f3762b715b1b366c0514754316474697d8c` |
| `Template-Pants-R15.png` | 585×559 | `c57244d5bb9605f1e3b7de245c201666741b0fb147905703f3371c0aef17c73b` |

## What changed in the repo

Before this change the repo had **no template image file**. It only had zone
coordinates in code (`artifacts/my-skins/src/lib/editor/templates.ts` and
`artifacts/api-server/src/lib/clothing-templates.ts`). Those coordinates did
**not** match the official R15 layout in the zip (for example the front torso
was placed at `196,118` instead of the official `231,74`).

The zone geometry in both files is now taken from the official PNGs:

- Shirt/pants torso: UP `231,8 128×64`, FRONT `231,74 128×128`,
  L side `361,74 64×128`, BACK `427,74 128×128`, R side `165,74 64×128`,
  DOWN `231,204 128×64`.
- Right arm / right leg column (`19..280`): faces L `19,355`, B `85,355`,
  R `151,355`, F `217,355` (each `64×128`), ends U `217,289` and D `217,485`
  (`64×64`).
- Left arm / left leg column (`308..571`): faces F `308,355`, L `374,355`,
  B `440,355`, R `506,355` (each `64×128`), ends U `308,289` and D `308,485`
  (`64×64`).
- Torso side bands: R `165,74 64×128`, L `361,74 64×128`.

The server test `artifacts/api-server/src/lib/clothing-templates.test.ts`
decodes the two official PNGs and verifies that every zone in code lands on
the matching colour block in the official template.

## Export facts checked (December 2026)

- Classic shirt/pants: 585×559 px PNG (or JPG), uploaded on
  `create.roblox.com` under Avatar Items → Classics. Roblox charges an upload
  fee (around 80 Robux at the time of writing) and reviews every item. We do
  not promise approval or sales.
- Classic T-shirt: one square image (we export 512×512 PNG) that Roblox places
  on the front torso of a blocky avatar.
- Layered clothing / rigid accessories (3D/UGC) need validated FBX/GLTF meshes;
  My Skins does not produce or publish those yet. The 3D card in the app is
  labelled «kommer senere» and the GLB download is preview-only.
