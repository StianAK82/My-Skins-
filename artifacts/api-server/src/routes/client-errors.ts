import { Router, type IRouter } from "express";
import { logger } from "../lib/logger";

const router: IRouter = Router();
const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const MAX_HITS = 20;

function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted]").slice(0, max);
}

router.post("/client-errors", (req, res) => {
  const key = req.ip || "unknown";
  if (limited(key)) {
    res.status(429).json({ ok: false });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  logger.warn({
    buildId: clean(body.buildId, 80),
    message: clean(body.message, 300),
    stack: clean(body.stack, 800),
    assetUrl: clean(body.assetUrl, 300),
    path: clean(body.path, 120),
  }, "client.boot_error");
  res.status(204).end();
});

export default router;
