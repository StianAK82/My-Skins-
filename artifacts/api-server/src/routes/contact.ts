import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";

const router: IRouter = Router();
const hits = new Map<string, number[]>();

function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 5) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

router.post("/contact", async (req, res) => {
  if (limited(req.ip || "unknown")) {
    res.status(429).json({ error: "Please wait a minute and try again." });
    return;
  }
  const name = clean(req.body?.name, 80);
  const email = clean(req.body?.email, 160).toLowerCase();
  const message = clean(req.body?.message, 2000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 4) {
    res.status(400).json({ error: "Please add a name, a real email, and a short message." });
    return;
  }
  await pool.query(
    "insert into contact_messages(name, email, message) values ($1,$2,$3)",
    [name, email, message],
  );
  res.status(204).end();
});

export default router;
