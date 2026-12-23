import { ensureDatabaseReady } from "@workspace/db";
import app from "./app";
import { validateFeatureConfiguration } from "./lib/feature-flags";

validateFeatureConfiguration();
import { startAiRetentionSweeper } from "./lib/ai-retention";
import { logger } from "./lib/logger";

const rawPort = process.env["PORT"] ?? (process.env.NODE_ENV === "production" ? "" : "3001");

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

await ensureDatabaseReady();

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  startAiRetentionSweeper();
});
