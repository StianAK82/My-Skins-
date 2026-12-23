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

export function appBaseUrl(req?: { headers: Record<string, unknown>; protocol?: string; get?: (name: string) => string | undefined }): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (!req) return "http://127.0.0.1:8080";
  const protoHeader = req.headers["x-forwarded-proto"];
  const hostHeader = req.headers["x-forwarded-host"] ?? req.headers.host;
  const proto = (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader) || req.protocol || "http";
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader) || "127.0.0.1";
  return `${proto}://${host}`;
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
