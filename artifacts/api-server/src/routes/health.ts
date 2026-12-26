import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { inspectFrontend, resolveFrontendDir } from "../lib/frontend-assets";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

router.get("/health", (_req, res) => {
  const dir = resolveFrontendDir();
  const assets = dir ? inspectFrontend(dir) : { ok: false, reason: "missing-frontend" };
  res.json({
    status: "ok",
    assets: {
      ok: assets.ok,
      script: "script" in assets ? assets.script : undefined,
      sha256: "sha256" in assets ? assets.sha256 : undefined,
      bytes: "bytes" in assets ? assets.bytes : undefined,
      reason: assets.reason,
    },
  });
});

export default router;
