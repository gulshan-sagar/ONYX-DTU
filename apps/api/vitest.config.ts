import { defineConfig } from "vitest/config";
import { randomBytes } from "node:crypto";
import path from "node:path";

try {
  process.loadEnvFile(path.resolve(__dirname, "../../.env"));
} catch {
  // Generate an ephemeral secret when no local .env file is present
  process.env.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET || randomBytes(32).toString("hex");
}

export default defineConfig({
  test: {
    environment: "node",
  },
});
