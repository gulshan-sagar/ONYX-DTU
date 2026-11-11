import { defineConfig } from "vitest/config";
import path from "node:path";

try {
  process.loadEnvFile(path.resolve(__dirname, "../../.env"));
} catch {
  // Fallback default secret in test environments
  process.env.BETTER_AUTH_SECRET = process.env.BETTER_AUTH_SECRET || "c89a7f115eb401c2fd5652584b538e2c2a6e92a2e0c7a366e47706dc7a919ecc";
}

export default defineConfig({
  test: {
    environment: "node",
  },
});
