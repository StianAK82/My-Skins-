import path from "node:path";
import { existsSync, readFileSync } from "node:fs";
import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { authMiddleware } from "./middlewares/authMiddleware";
import { clientFile, inspectFrontend, resolveFrontendDir } from "./lib/frontend-assets";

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

const frontendDir = resolveFrontendDir();

if (frontendDir) {
  const report = inspectFrontend(frontendDir);
  logger.info({
    cwd: process.cwd(),
    frontendDir,
    script: report.script,
    bytes: report.bytes,
    sha256: report.sha256,
    firstLine: report.firstLine,
  }, "frontend.assets");

  app.use("/client", (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.status(405).type("text/plain").send("Method not allowed");
      return;
    }
    const file = clientFile(frontendDir, req.path);
    if (!file || !existsSync(file)) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    const body = readFileSync(file);
    if (file.endsWith(".js") && body.includes('Object.defineProperty(exports, "__esModule"')) {
      logger.error({ script: report.script, file: path.basename(file) }, "frontend.commonjs_asset");
      res.status(500).type("text/plain").send("Client script is not a browser bundle");
      return;
    }
    if (file.endsWith(".js")) res.type("text/javascript");
    else if (file.endsWith(".css")) res.type("text/css");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-MySkins-Asset", report.sha256 ?? "unknown");
    if (req.method === "HEAD") {
      res.status(200).end();
      return;
    }
    res.send(body);
  });

  app.use(express.static(frontendDir, {
    setHeaders(res, filePath) {
      if (filePath.endsWith("index.html")) {
        res.setHeader("Cache-Control", "no-cache");
        return;
      }
      if (filePath.includes(`${path.sep}client${path.sep}`)) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      }
    },
  }));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) {
      next();
      return;
    }
    if (req.path.startsWith("/assets/") || req.path.startsWith("/client/") || path.extname(req.path)) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(frontendDir, "index.html"));
  });
} else {
  logger.error({ cwd: process.cwd() }, "frontend.assets_missing");
}

export default app;
