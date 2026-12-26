import { createHash } from "node:crypto";
import { cp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "artifacts/my-skins/dist/public");
const destination = path.join(root, "public");
const cjsMark = 'Object.defineProperty(exports, "__esModule"';

await rm(destination, { recursive: true, force: true });
await cp(source, destination, { recursive: true });

const html = await readFile(path.join(destination, "index.html"), "utf8");
const script = html.match(/<script[^>]+src="(\/client\/[^"]+\.js)"/)?.[1];
if (!script) {
  throw new Error("copy-frontend: built index.html does not reference a /client/*.js bundle");
}
const body = await readFile(path.join(destination, script.slice(1)));
const text = body.toString("utf8");
if (text.includes(cjsMark)) {
  throw new Error(`copy-frontend: ${script} contains CommonJS exports and cannot run in Safari`);
}
const sha256 = createHash("sha256").update(body).digest("hex");
console.log(`copy-frontend: wrote public/ ${script} ${body.length} bytes sha256=${sha256}`);
