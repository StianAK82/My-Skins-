---
name: my-skins Roblox OAuth direct upload
description: "Logg inn med Roblox" OAuth flow + direct classic-clothing upload; constraints and known risks
---

# Roblox OAuth direct upload (historical notes)

> These notes are not a complete Roblox policy source. On 2026-12-20, the
> Creator Hub and catalog websites did not resolve, but the official
> `Roblox/creator-docs` GitHub repository was available. See
> `docs/ROBLOX_CREATOR_READINESS.md` for current checked references and caveats.

- Backend: `artifacts/api-server/src/routes/roblox-oauth.ts` — OAuth2 PKCE against apis.roblox.com, scopes `openid profile asset:read asset:write`. Session = HMAC-signed (SESSION_SECRET) httpOnly cookie with access/refresh tokens; refresh-on-demand. Secrets: ROBLOX_CLIENT_ID / ROBLOX_CLIENT_SECRET (user registered the app themselves in Creator Dashboard; redirect URL is the dev domain + `/api/auth/roblox/callback` — must add the production URL there before publishing).
- **Upload uses a LEGACY, unsupported endpoint**: `itemconfiguration.roblox.com/v1/avatar-assets/{11|12|2}/upload` (Shirt/Pants/TShirt). Open Cloud Assets API does NOT support classic clothing. May reject OAuth Bearer tokens (cookie-auth era API) — untested against a real logged-in account; the frontend always falls back to the manual download flow on failure.
- **Verified official documentation (checked 2026-12-20)**: the classic clothing page specifies an 80 Robux upload fee per submission. Marketplace policy lists ID verification or a linked verified parent account, and publication requirements include 2-step verification, a publishing advance, and Roblox Plus or Premium 1000/2200. Exact fees vary by asset type and can change. Do not repeat the older claim of 10 Robux per 2D upload.
- Failure-path invariant (from code review): a paid credit must never strand the user — `readyFiles` state + "Last ned filene på nytt" button allows free retry; PENDING_SKIN_KEY in localStorage only cleared after fully successful direct upload.

**3D route:** the app exports a GLB of the full avatar preview, not a standalone validated accessory or a Roblox submission package. Do not claim that it can be converted or sold as-is. Official Creator Docs describe Creator Dashboard/Studio validation, moderation, and Marketplace publication as separate stages; the My Skins Roblox account workflow remains unverified. Keep 3D items preview-only until tested.
