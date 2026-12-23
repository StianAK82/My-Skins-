import { Router, type IRouter, type Request, type Response } from "express";
import { z } from "zod";
import { clearSession, getSessionId } from "../lib/auth";
import { isDemoMode, robloxConfigured } from "../lib/app-config";

const router: IRouter = Router();

const GetCurrentAuthUserResponse = z.object({
  user: z.object({
    id: z.string(),
    email: z.string().nullable().optional(),
    firstName: z.string().nullable().optional(),
    lastName: z.string().nullable().optional(),
    profileImageUrl: z.string().nullable().optional(),
  }).nullable(),
});

router.get("/auth/user", (req: Request, res: Response) => {
  const payload = GetCurrentAuthUserResponse.parse({
    user: req.isAuthenticated() ? req.user : null,
  });
  res.json(payload);
});

router.get("/login", (req: Request, res: Response) => {
  const returnTo = typeof req.query.returnTo === "string" ? req.query.returnTo : "/studio";
  res.redirect(`/api/auth/roblox/login?returnTo=${encodeURIComponent(returnTo)}`);
});

router.get("/callback", (_req: Request, res: Response) => {
  res.status(410).json({
    error: "Replit sign-in has been removed. Use Roblox sign-in.",
    login: "/api/auth/roblox/login",
  });
});

router.get("/logout", async (req: Request, res: Response) => {
  const sid = getSessionId(req);
  await clearSession(res, sid);
  res.redirect("/");
});

router.get("/auth/config", (_req: Request, res: Response) => {
  res.json({
    provider: "roblox",
    robloxConfigured: robloxConfigured(),
    demoMode: isDemoMode(),
    loginUrl: "/api/auth/roblox/login",
    demoLoginUrl: "/api/auth/demo",
  });
});

export default router;
