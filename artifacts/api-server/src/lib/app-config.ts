export function isDemoMode(): boolean {
  return !(
    process.env.ROBLOX_CLIENT_ID?.trim() &&
    process.env.ROBLOX_CLIENT_SECRET?.trim()
  );
}

export function robloxConfigured(): boolean {
  return Boolean(process.env.ROBLOX_CLIENT_ID?.trim() && process.env.ROBLOX_CLIENT_SECRET?.trim());
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function openaiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export const PUBLISHED_APP_URL = "https://skins.apps.grok.bot";

function requestHost(req?: { headers: Record<string, unknown> }): string {
  const hostHeader = req?.headers["x-forwarded-host"] ?? req?.headers.host;
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader) || "";
  return typeof host === "string" ? host.split(":")[0] ?? "" : "";
}

function isLocalHost(host: string): boolean {
  return host === "127.0.0.1" || host === "localhost" || host === "::1";
}

export function appBaseUrl(req?: { headers: Record<string, unknown>; protocol?: string; get?: (name: string) => string | undefined }): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const host = requestHost(req);
  if (req && isLocalHost(host)) {
    const protoHeader = req.headers["x-forwarded-proto"];
    const proto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader) || req.protocol || "http";
    const hostHeader = req.headers["x-forwarded-host"] ?? req.headers.host;
    const rawHost = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader) || "127.0.0.1";
    return `${proto}://${rawHost}`;
  }
  if (!req) return process.env.NODE_ENV === "production" ? PUBLISHED_APP_URL : "http://127.0.0.1:8080";
  return PUBLISHED_APP_URL;
}

export function robloxRedirectUri(
  req: { headers: Record<string, unknown>; protocol?: string } | undefined,
  callbackPath: "/api/auth/roblox/callback" | "/api/roblox/callback",
): string {
  const configured = process.env.ROBLOX_REDIRECT_URI?.trim();
  if (configured?.endsWith(callbackPath)) return configured;
  return `${appBaseUrl(req)}${callbackPath}`;
}

export const PLAN_LIMITS = Object.freeze({
  free: {
    generationsPerMonth: Number(process.env.FREE_GENERATIONS_PER_MONTH ?? 3),
    uploadsPerMonth: Number(process.env.FREE_UPLOADS_PER_MONTH ?? 2),
  },
  premium: {
    generationsPerMonth: Number(process.env.PREMIUM_GENERATIONS_PER_MONTH ?? 60),
    uploadsPerMonth: Number(process.env.PREMIUM_UPLOADS_PER_MONTH ?? 40),
  },
});

export function premiumPriceNok(): number {
  const raw = Number(process.env.PREMIUM_PRICE_NOK ?? 99);
  return Number.isFinite(raw) && raw > 0 ? raw : 99;
}
