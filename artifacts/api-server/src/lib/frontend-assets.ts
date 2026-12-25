import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CJS_MARK = 'Object.defineProperty(exports, "__esModule"';

export type FrontendAssetReport = {
  ok: boolean;
  dir: string;
  script?: string;
  bytes?: number;
  sha256?: string;
  firstLine?: string;
  reason: string;
};

export function frontendCandidates(
  cwd = process.cwd(),
  serverDir = path.dirname(fileURLToPath(import.meta.url)),
): string[] {
  return [
    process.env.FRONTEND_DIST,
    path.resolve(cwd, "public"),
    path.resolve(serverDir, "../../../public"),
    path.resolve(cwd, "artifacts/my-skins/dist/public"),
    path.resolve(serverDir, "../../my-skins/dist/public"),
    path.resolve(cwd, "../my-skins/dist/public"),
    path.resolve(cwd, "dist/public"),
  ].filter((dir): dir is string => Boolean(dir));
}

export function entryScript(dir: string): string | null {
  const htmlPath = path.join(dir, "index.html");
  if (!existsSync(htmlPath)) return null;
  const html = readFileSync(htmlPath, "utf8");
  const match = html.match(/<script[^>]+type="module"[^>]+src="(\/[^"]+\.js)"/)
    ?? html.match(/<script[^>]+src="(\/[^"]+\.js)"[^>]+type="module"/);
  return match?.[1] ?? null;
}

export function inspectFrontend(dir: string): FrontendAssetReport {
  const script = entryScript(dir);
  if (!script) return { ok: false, dir, reason: "missing-script" };
  const file = path.resolve(dir, script.replace(/^\//, ""));
  if (!file.startsWith(path.resolve(dir) + path.sep) || !existsSync(file)) {
    return { ok: false, dir, script, reason: "missing-file" };
  }
  const body = readFileSync(file);
  const text = body.toString("utf8");
  const firstLine = text.split("\n")[0]?.slice(0, 160) ?? "";
  const commonjs = text.includes(CJS_MARK);
  return {
    ok: !commonjs,
    dir,
    script,
    bytes: body.length,
    sha256: createHash("sha256").update(body).digest("hex"),
    firstLine,
    reason: commonjs ? "commonjs" : "ok",
  };
}

export function resolveFrontendDir(): string | undefined {
  for (const dir of frontendCandidates()) {
    if (!existsSync(path.join(dir, "index.html"))) continue;
    if (inspectFrontend(dir).ok) return dir;
  }
  return undefined;
}

export function clientFile(dir: string, requestPath: string): string | null {
  const relative = decodeURIComponent(requestPath).replace(/^\/+/, "");
  if (!relative || relative.includes("\0") || relative.split("/").includes("..")) return null;
  const root = path.resolve(dir, "client");
  const file = path.resolve(root, relative);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  return file;
}
