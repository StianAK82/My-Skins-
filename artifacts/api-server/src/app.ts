import path from "node:path";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { authMiddleware } from "./middlewares/authMiddleware";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
const allowedOrigins = new Set(
  [
    process.env.APP_URL?.trim().replace(/\/$/, ""),
    "https://skins.apps.grok.bot",
    "http://127.0.0.1:8080",
    "http://localhost:8080",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:8090",
  ].filter((origin): origin is string => Boolean(origin)),
);

app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
}));
app.use(cookieParser());
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
app.use((req, res, next) => {
  if (req.path === "/api/payments/webhook") {
    next();
    return;
  }
  express.json({ limit: "10mb" })(req, res, next);
});
app.use(express.urlencoded({ extended: true }));
app.use(authMiddleware);

app.use("/api", router);

const serverDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = [
  process.env.FRONTEND_DIST,
  path.resolve(process.cwd(), "public"),
  path.resolve(serverDir, "../../../public"),
  path.resolve(process.cwd(), "artifacts/my-skins/dist/public"),
  path.resolve(serverDir, "../../my-skins/dist/public"),
  path.resolve(process.cwd(), "../my-skins/dist/public"),
  path.resolve(process.cwd(), "dist/public"),
].find((dir) => dir && existsSync(path.join(dir, "index.html")));

if (frontendDir) {
  app.use(express.static(frontendDir, {
    setHeaders(res, filePath) {
      if (filePath.endsWith("index.html")) {
        res.setHeader("Cache-Control", "no-cache");
        return;
      }
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) {
      next();
      return;
    }
    if (req.path.startsWith("/assets/") || path.extname(req.path)) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(frontendDir, "index.html"));
  });
}

export default app;
