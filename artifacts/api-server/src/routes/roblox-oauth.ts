import { Router, type IRouter, type Request, type Response } from "express";
import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import {
  db,
  robloxConnectionsTable,
  robloxOauthStatesTable,
  userProfilesTable,
  usersTable,
} from "@workspace/db";
import {
  cookieSecure,
  createSession,
  setSessionCookie,
} from "../lib/auth";
import { appBaseUrl, isDemoMode, robloxConfigured } from "../lib/app-config";
import { consumeUpload } from "../lib/plan-usage";
import { demoUploadResult, uploadClassicTemplateToRoblox } from "../lib/roblox-open-cloud";
import { CREATOR_HUB_CLASSICS, SELLING_RULES, demoPublishResult, publishCollectible } from "../lib/roblox-marketplace";
import { encryptSecret } from "../lib/token-crypto";
import { readConnectionTokens } from "../lib/roblox-tokens";
import type { AuthUser } from "@workspace/api-zod";

const AUTH_URL = "https://apis.roblox.com/oauth/v1/authorize";
const TOKEN_URL = "https://apis.roblox.com/oauth/v1/token";
const USERINFO_URL = "https://apis.roblox.com/oauth/v1/userinfo";
const SCOPES = "openid profile asset:read asset:write marketplace.item:read marketplace.item:publish marketplace.item:write";
const STATE_TTL_MS = 10 * 60 * 1000;

const router: IRouter = Router();

function getClientCreds() {
  const id = process.env.ROBLOX_CLIENT_ID?.trim();
  const secret = process.env.ROBLOX_CLIENT_SECRET?.trim();
  if (!id || !secret) return null;
  return { id, secret };
}

function callbackUrl(req: Request): string {
  return process.env.ROBLOX_REDIRECT_URI?.trim() || `${appBaseUrl(req)}/api/auth/roblox/callback`;
}

function safeReturnTo(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return "/studio";
  return value;
}

function pngDimensions(png: Buffer): { width: number; height: number } | null {
  if (png.length < 24) return null;
  if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return null;
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

async function tokenRequest(params: Record<string, string>) {
  const creds = getClientCreds();
  if (!creds) throw new Error("Roblox OAuth is not configured");
  const body = new URLSearchParams({
    client_id: creds.id,
    client_secret: creds.secret,
    ...params,
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(`Roblox token endpoint ${res.status}`);
  }
  return data as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    id_token?: string;
  };
}

async function upsertRobloxUser(profile: {
  sub: string;
  name: string;
  picture?: string;
}): Promise<AuthUser> {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(and(eq(usersTable.authProvider, "roblox"), eq(usersTable.authProviderUserId, profile.sub)))
    .limit(1);

  const user =
    existing ??
    (
      await db
        .insert(usersTable)
        .values({
          authProvider: "roblox",
          authProviderUserId: profile.sub,
          firstName: profile.name,
          profileImageUrl: profile.picture ?? null,
          email: null,
        })
        .returning()
    )[0];

  if (existing) {
    await db
      .update(usersTable)
      .set({
        firstName: profile.name,
        profileImageUrl: profile.picture ?? existing.profileImageUrl,
        updatedAt: new Date(),
      })
      .where(eq(usersTable.id, existing.id));
  }

  await db
    .insert(userProfilesTable)
    .values({
      userId: user.id,
      displayName: profile.name,
      username: profile.name,
      plan: "free",
    })
    .onConflictDoUpdate({
      target: userProfilesTable.userId,
      set: { displayName: profile.name, username: profile.name },
    });

  return {
    id: user.id,
    email: user.email ?? `${profile.sub}@roblox.users`,
    username: profile.name,
    displayName: profile.name,
    avatarUrl: profile.picture,
    plan: "free",
    aiCredits: user.credits ?? 0,
    createdAt: user.createdAt,
  };
}

async function storeConnection(userId: string, profile: { sub: string; name: string }, tokens: {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}) {
  const accessTokenEncrypted = await encryptSecret(tokens.access_token);
  const refreshTokenEncrypted = tokens.refresh_token ? await encryptSecret(tokens.refresh_token) : null;
  const expires = new Date(Date.now() + (tokens.expires_in ?? 900) * 1000);
  await db
    .insert(robloxConnectionsTable)
    .values({
      id: crypto.randomUUID(),
      userId,
      robloxUserId: profile.sub,
      robloxUsername: profile.name,
      accessToken: null,
      refreshToken: null,
      accessTokenEncrypted,
      refreshTokenEncrypted,
      accessTokenExpiresAt: expires,
      disconnectedAt: null,
      revokedByUser: false,
    })
    .onConflictDoUpdate({
      target: robloxConnectionsTable.userId,
      set: {
        robloxUserId: profile.sub,
        robloxUsername: profile.name,
        accessToken: null,
        refreshToken: null,
        accessTokenEncrypted,
        refreshTokenEncrypted,
        accessTokenExpiresAt: expires,
        disconnectedAt: null,
        revokedByUser: false,
        lastErrorCode: null,
        lastErrorMessage: null,
        updatedAt: new Date(),
      },
    });
}

async function getFreshAccessToken(userId: string): Promise<{ accessToken: string; robloxUserId: string; username: string } | null> {
  const [connection] = await db
    .select()
    .from(robloxConnectionsTable)
    .where(eq(robloxConnectionsTable.userId, userId))
    .limit(1);
  if (!connection || connection.disconnectedAt || connection.revokedByUser) return null;

  const stored = await readConnectionTokens(connection);
  const access = stored.accessToken;
  const refresh = stored.refreshToken;
  const expiresAt = connection.accessTokenExpiresAt?.getTime() ?? 0;
  if (access && expiresAt - 60_000 > Date.now()) {
    return { accessToken: access, robloxUserId: connection.robloxUserId, username: connection.robloxUsername };
  }
  if (!refresh || !robloxConfigured()) return access ? { accessToken: access, robloxUserId: connection.robloxUserId, username: connection.robloxUsername } : null;

  try {
    const tok = await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh });
    await storeConnection(userId, { sub: connection.robloxUserId, name: connection.robloxUsername }, tok);
    return { accessToken: tok.access_token, robloxUserId: connection.robloxUserId, username: connection.robloxUsername };
  } catch {
    return null;
  }
}

const DEMO_ID_COOKIE = "demo_uid";

async function startDemoSession(req: Request, res: Response) {
  const existing = typeof req.cookies?.[DEMO_ID_COOKIE] === "string" ? req.cookies[DEMO_ID_COOKIE] : "";
  const demoId = /^demo-[a-f0-9]{32}$/.test(existing) ? existing : `demo-${crypto.randomBytes(16).toString("hex")}`;
  res.cookie(DEMO_ID_COOKIE, demoId, {
    httpOnly: true,
    secure: cookieSecure(),
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
  const user = await upsertRobloxUser({ sub: demoId, name: "Demo Creator" });
  const sid = await createSession({ user });
  setSessionCookie(res, sid);
}

router.get("/auth/roblox/login", async (req: Request, res: Response) => {
  const returnTo = safeReturnTo(req.query.returnTo);
  if (!getClientCreds()) {
    await startDemoSession(req, res);
    res.redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}robloxLogin=demo`);
    return;
  }

  const state = crypto.randomBytes(16).toString("base64url");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const nonce = crypto.randomBytes(16).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  await db.insert(robloxOauthStatesTable).values({
    state,
    userId: req.user?.id ?? "pending",
    verifier,
    nonce,
    returnTo,
    purpose: "login",
    expiresAt: new Date(Date.now() + STATE_TTL_MS),
  });

  const url = new URL(AUTH_URL);
  url.searchParams.set("client_id", getClientCreds()!.id);
  url.searchParams.set("redirect_uri", callbackUrl(req));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", challenge);
  url.searchParams.set("code_challenge_method", "S256");
  res.redirect(url.href);
});

router.post("/auth/demo", async (req: Request, res: Response) => {
  if (!isDemoMode() && process.env.ALLOW_DEMO_LOGIN !== "true") {
    res.status(404).json({ error: "Demo login is only available when Roblox OAuth is not configured." });
    return;
  }
  await startDemoSession(req, res);
  res.json({ ok: true, demo: true });
});

router.get("/auth/roblox/callback", async (req: Request, res: Response) => {
  const fail = (returnTo: string, msg: string) => {
    req.log?.error({ msg }, "roblox.oauth.callback_failed");
    res.redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}robloxLogin=failed`);
  };
  try {
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const [stored] = await db
      .select()
      .from(robloxOauthStatesTable)
      .where(eq(robloxOauthStatesTable.state, state))
      .limit(1);
    await db.delete(robloxOauthStatesTable).where(eq(robloxOauthStatesTable.state, state));
    const returnTo = safeReturnTo(stored?.returnTo);
    if (!stored || stored.expiresAt < new Date() || !code) return fail(returnTo, "invalid state");

    const tok = await tokenRequest({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl(req),
      code_verifier: stored.verifier,
    });

    const uiRes = await fetch(USERINFO_URL, {
      headers: { Authorization: `Bearer ${tok.access_token}` },
    });
    const ui = (await uiRes.json().catch(() => ({}))) as Record<string, unknown>;
    const profile = {
      sub: typeof ui.sub === "string" ? ui.sub : "",
      name:
        (typeof ui.preferred_username === "string" && ui.preferred_username) ||
        (typeof ui.name === "string" && ui.name) ||
        "Roblox user",
      picture: typeof ui.picture === "string" ? ui.picture : undefined,
    };
    if (!profile.sub) return fail(returnTo, "missing subject");

    const user = await upsertRobloxUser(profile);
    await storeConnection(user.id, profile, tok);
    const sid = await createSession({ user });
    setSessionCookie(res, sid);
    res.redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}robloxLogin=ok`);
  } catch (err) {
    fail("/studio", String(err));
  }
});

router.get("/auth/roblox/me", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.json({ loggedIn: false, configured: robloxConfigured(), demoMode: isDemoMode() });
    return;
  }
  const [connection] = await db
    .select()
    .from(robloxConnectionsTable)
    .where(eq(robloxConnectionsTable.userId, req.user.id))
    .limit(1);
  res.json({
    loggedIn: true,
    configured: robloxConfigured(),
    demoMode: isDemoMode(),
    name: connection?.robloxUsername ?? req.user.displayName ?? req.user.username ?? "Creator",
    picture: req.user.avatarUrl,
    userId: req.user.id,
  });
});

router.post("/auth/roblox/logout", async (req: Request, res: Response) => {
  const { clearSession, getSessionId } = await import("../lib/auth");
  await clearSession(res, getSessionId(req));
  res.json({ ok: true });
});

router.post("/auth/roblox/upload", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign in with Roblox to upload." });
    return;
  }
  const { type, name, pngDataUrl } = (req.body ?? {}) as Record<string, unknown>;
  const itemType = type === "shirt" || type === "pants" || type === "tshirt" ? type : null;
  const match = typeof pngDataUrl === "string" ? pngDataUrl.match(/^data:image\/png;base64,(.+)$/) : null;
  if (!itemType || !match || typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Invalid upload request" });
    return;
  }
  const png = Buffer.from(match[1], "base64");
  if (png.length > 4 * 1024 * 1024) {
    res.status(400).json({ error: "Image is too large" });
    return;
  }
  const dims = pngDimensions(png);
  if (!dims) {
    res.status(400).json({ error: "File is not a valid PNG" });
    return;
  }
  if (itemType !== "tshirt" && (dims.width !== 585 || dims.height !== 559)) {
    res.status(400).json({ error: "Classic shirts and pants must be 585×559 pixels." });
    return;
  }

  const allowance = await consumeUpload(req.user.id);
  if (!allowance.ok) {
    res.status(402).json({
      error: "UPLOAD_LIMIT_REACHED",
      needsPremium: allowance.snapshot.plan !== "premium",
      snapshot: allowance.snapshot,
    });
    return;
  }

  if (isDemoMode()) {
    res.json(demoUploadResult(itemType));
    return;
  }

  const tokens = await getFreshAccessToken(req.user.id);
  if (!tokens) {
    res.status(401).json({ error: "Reconnect your Roblox account to upload." });
    return;
  }

  try {
    const result = await uploadClassicTemplateToRoblox({
      accessToken: tokens.accessToken,
      robloxUserId: tokens.robloxUserId,
      displayName: name.trim(),
      description: "Created with My Skins",
      png,
      itemType,
    });
    res.status(result.ok ? 200 : 502).json(result);
  } catch (err) {
    req.log?.error({ err }, "roblox.open_cloud.upload_failed");
    res.status(502).json({ error: "Could not reach Roblox. Try again." });
  }
});

router.get("/roblox/selling-rules", (_req: Request, res: Response) => {
  res.json({
    ...SELLING_RULES,
    classicsHandoffUrl: CREATOR_HUB_CLASSICS,
    notes: [
      "Open Cloud can upload an Image to the signed-in account. Classic Shirt and Pants wearables are submitted in Creator Hub.",
      "Putting an item on sale can spend Robux and requires a parent or eligible creator.",
      "Upload is not the same as moderation approval or being on sale.",
    ],
  });
});

router.post("/roblox/publish", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign in with Roblox first." });
    return;
  }
  const parentConfirmed = req.body?.parentConfirmed === true;
  const assetId = typeof req.body?.assetId === "string" ? req.body.assetId : "";
  const priceInRobux = Number(req.body?.priceInRobux ?? 5);
  if (!parentConfirmed) {
    res.status(400).json({ error: "A parent must confirm before publishing, because Roblox can charge Robux." });
    return;
  }
  if (isDemoMode() || !assetId || assetId.startsWith("demo-")) {
    res.json(demoPublishResult());
    return;
  }
  const tokens = await getFreshAccessToken(req.user.id);
  if (!tokens) {
    res.status(401).json({ error: "Reconnect Roblox to publish." });
    return;
  }
  try {
    const result = await publishCollectible({
      accessToken: tokens.accessToken,
      assetId,
      priceInRobux: Number.isFinite(priceInRobux) && priceInRobux > 0 ? Math.floor(priceInRobux) : 5,
    });
    res.status(result.ok ? 200 : 409).json(result);
  } catch (err) {
    req.log?.error({ err }, "roblox.publish.failed");
    res.status(502).json({
      error: "Could not reach Roblox publishing.",
      handoffUrl: CREATOR_HUB_CLASSICS,
    });
  }
});

export default router;
