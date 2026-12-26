import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const rawPort = process.env.PORT ?? "5173";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH?.trim();
const normalizedBasePath = basePath
  ? `${basePath.startsWith("/") ? basePath : `/${basePath}`}${basePath.endsWith("/") ? "" : "/"}`
  : "/";

export default defineConfig({
  base: normalizedBasePath,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "reject-raw-commonjs",
      generateBundle(_options, bundle) {
        for (const item of Object.values(bundle)) {
          if (item.type !== "chunk") continue;
          const stripped = item.code
            .replace(/[\w$]+\.exports/g, "PROP")
            .replace(/[{,]exports:/g, "PROP:");
          if (/(^|[^\w$.])exports([^\w$]|$)/.test(stripped) || /(^|[^\w$.])require\s*\(/.test(item.code)) {
            throw new Error(`Raw CommonJS was left in ${item.fileName}`);
          }
        }
      },
    },
    {
      name: "same-origin-asset-credentials",
      transformIndexHtml(html) {
        const buildId = process.env.BUILD_ID?.trim() || new Date().toISOString();
        return html
          .replace(/\s+crossorigin(?:="[^"]*")?/g, "")
          .replace('var buildId = "boot";', `var buildId = ${JSON.stringify(buildId)};`);
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  define: {
    __BUILD_ID__: JSON.stringify(process.env.BUILD_ID?.trim() || new Date().toISOString()),
  },
  build: {
    target: "safari15",
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    assetsDir: "client",
    emptyOutDir: true,
    commonjsOptions: {
      include: [/node_modules/, /\/lib\//],
      transformMixedEsModules: true,
    },
  },
  server: {
    port,
    proxy: { "/api": { target: process.env.API_SERVER_URL ?? "http://127.0.0.1:3001", changeOrigin: true } },
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
});
