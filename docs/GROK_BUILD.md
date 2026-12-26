# My Skins on Grok Build

My Skins is a kid-friendly Roblox clothing studio. A child types what they want, the AI makes a look, and a parent handles payment. The advanced editor is an optional “Edit more” step.

## Architecture

- `artifacts/my-skins`: React + Vite studio, landing, pricing, account, terms, and privacy pages. Languages: English, Norwegian, Spanish.
- `artifacts/api-server`: Express API for auth, projects, AI generation, billing, and Roblox upload.
- `lib/db`: Drizzle schema. Production uses `DATABASE_URL`. Local and demo runs use PGlite when `DATABASE_URL` is unset.
- `migrations/`: additive SQL applied at build (`scripts/migrate.mjs`) and at local startup.

Sign-in is Roblox OAuth 2.0 / OpenID Connect with PKCE. The app session is an HTTP-only cookie. Roblox access and refresh tokens are encrypted at rest.

Payments use Stripe Checkout for a monthly Premium subscription in NOK, the Customer Portal, and signed webhooks. Subscription state lives in Postgres. Free and Premium limits are enforced on the server. The billing module is provider-shaped so Vipps can be added later.

Roblox upload uses the Open Cloud Assets API (`POST https://apis.roblox.com/assets/v1/assets`) with the signed-in user's OAuth token. As of the current Roblox docs, Create Asset accepts Image, Decal, Audio, Animation, Mesh, Model, and Video. Classic Shirt and Pants are not Open Cloud upload types. My Skins therefore uploads the validated template as an Image on the customer's account and tells them to submit the wearable classic item in Creator Dashboard.

## What Roblox lets us create and upload

| Item | In My Skins | Direct upload | Notes |
| --- | --- | --- | --- |
| Classic shirt / pants / t-shirt | Yes, 585×559 template | Image via Open Cloud; wearable classic item via Creator Dashboard | Open Cloud Create Asset does not accept Classic Shirt/Pants types |
| Hair | Preview on the avatar | Export / Studio | Needs a Roblox hair accessory mesh, rig, and attachment |
| Rigid accessories (hat, wings, backpack) | Preview on the avatar | Export / Studio | Needs mesh, attachment, triangle budget, then Studio or a validated FBX path |
| Layered clothing | Preview | Export / Studio | Needs single mesh, R15 weights, inner and outer cages, then Accessory Fitting Tool |
| Full avatar look | Preview composition | Mixed | Classic pieces can go further; 3D parts stay preview/export until validated |

## Selling on the Roblox Marketplace

The core journey is create → send to the user’s Roblox account → parent publishes and can earn from sales. Open Cloud can upload as the signed-in user. Publishing uses `POST https://itemconfiguration.roblox.com/v1/collectibles` when Roblox accepts the asset and the OAuth app has `marketplace.item:publish`. Classic Shirt and Pants still need the Creator Hub Classics hand-off because Open Cloud Create Asset does not accept those wearable types. Publishing can spend Robux, so My Skins asks a parent to confirm and otherwise opens Creator Hub.

Current selling rules shown to families:

- Upload: ID verification or a linked parent account, and 80 Robux per avatar item.
- Publish: the same verification, 2-step verification, a publishing advance (10 Robux for classic 2D items), and Roblox Plus or Premium 1000/2200 to put and keep the item on sale.
- ID verification itself requires the person to be at least 13.
- Moderation can reject an item. Upload fees are generally not refunded.
- Third-party tools may upload supported Open Cloud asset types. Hair, rigid accessories, and layered clothing need Roblox mesh, attachment, and cage rules and are not treated as finished marketplace items until they pass those checks.

## Roblox limits to show customers

- OAuth apps start in private mode (about 10 users) until Roblox reviews and publishes the app.
- Users must be 13+ to authorize an OAuth app. The developer must be ID-verified to register one.
- Classic clothing upload on Roblox currently costs 80 Robux per submission and needs ID verification or a linked parent account.
- Upload fees are generally not refunded if moderation rejects the item.
- Publishing and keeping an item on sale requires Roblox Plus or Premium 1000/2200.
- Upload is not publication or sale. Moderation can reject an asset after upload.
- Payments are parent-facing. Checkout asks for a parent email. Until Stripe keys exist, Premium stays closed and the app says it is coming soon.

## Required secrets

Set these in Grok Build App Secrets. Do not commit values.

| Name | Purpose |
| --- | --- |
| `ROBLOX_CLIENT_ID` | Roblox OAuth app client id |
| `ROBLOX_CLIENT_SECRET` | Roblox OAuth app secret |
| `ROBLOX_REDIRECT_URI` | Optional. The published app uses `https://skins.apps.grok.bot/api/auth/roblox/callback` and `https://skins.apps.grok.bot/api/roblox/callback`. |
| `APP_URL` | Public app URL used for Stripe redirects |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `STRIPE_PREMIUM_PRICE_ID` | Optional existing monthly NOK Price id |
| `PREMIUM_PRICE_NOK` | Monthly Premium price in NOK when a Price id is not set (default 99) |
| `OPENAI_API_KEY` | Server-side OpenAI key for generation |
| `OPENAI_TEXT_MODEL` | Optional. Defaults to `gpt-5.2` for design and visual review |
| `OPENAI_CLASSIFY_MODEL` | Optional. Defaults to `gpt-5.4-mini` |
| `OPENAI_IMAGE_MODEL` | Optional. Defaults to `gpt-image-2.6-sunburst` |
| `OPENAI_IMAGE_EDIT_MODEL` | Optional. Defaults to `gpt-image-2.6-sunburst` |
| `OPENAI_SAFETY_MODEL` | Optional. Defaults to `gpt-6.1-terra` for the fail-closed image safety check |
| `ROBLOX_OPEN_CLOUD_API_KEY` | Optional app-owned Open Cloud key. Customer uploads use the user's OAuth token, not this key. |

`DATABASE_URL` is provided by Grok Build when the app declares Postgres. Session and token-encryption keys are created at runtime and stored in the database.

Without Roblox, Stripe, or OpenAI keys the app still builds and runs in demo mode: demo sign-in, labeled sample upload results, and demo Premium activation.

## Run locally

```bash
pnpm install
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/my-skins run dev
```

The Vite app proxies `/api` to `http://127.0.0.1:3001`. Open `http://127.0.0.1:5173`.

Production-style:

```bash
pnpm build
PORT=8080 NODE_ENV=production pnpm start
```

## Deploy

1. Register a Roblox OAuth app with scopes `openid`, `profile`, `asset:read`, `asset:write`, `marketplace.item:read`, `marketplace.item:publish`, and `marketplace.item:write`. Publishing can spend the creator’s Robux, so the app asks a parent to confirm first.
2. Add the published callback URL.
3. Create a Stripe monthly Price in NOK and a webhook for Checkout and subscription events pointing at `/api/payments/webhook`.
4. Bind the secrets above.
5. Publish the app as public so customers can reach it.

The production build writes the studio bundle to `public/client/`. The server serves those files only after checking that the entry script is a browser bundle, and `/api/health` reports that script's hash. A CommonJS file is refused, because Safari stops with `Can't find variable: exports`.

## Tests

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm test:visual
```
