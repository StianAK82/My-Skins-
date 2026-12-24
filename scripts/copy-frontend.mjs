import { cp, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "artifacts/my-skins/dist/public");
const destination = path.join(root, "public");

await rm(destination, { recursive: true, force: true });
await cp(source, destination, { recursive: true });
console.log("copy-frontend: wrote public/");
