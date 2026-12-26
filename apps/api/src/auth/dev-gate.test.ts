import { describe, expect, it } from "vitest";
import { isDevUtilityEnabled } from "./dev-gate.js";

describe("isDevUtilityEnabled (fail-closed dev/test route gate)", () => {
  it("returns false when NODE_ENV is unset, staging, preview, or production without explicit opt-in", () => {
    expect(isDevUtilityEnabled({}, "ENABLE_DEV_AUTH_ROUTES")).toBe(false);
    expect(isDevUtilityEnabled({ NODE_ENV: "development" }, "ENABLE_DEV_AUTH_ROUTES")).toBe(false);
    expect(isDevUtilityEnabled({ NODE_ENV: "staging" }, "ENABLE_DEV_AUTH_ROUTES")).toBe(false);
    expect(isDevUtilityEnabled({ NODE_ENV: "preview" }, "ENABLE_DEV_AUTH_ROUTES")).toBe(false);
    expect(isDevUtilityEnabled({ NODE_ENV: "production" }, "ENABLE_DEV_AUTH_ROUTES")).toBe(false);
  });

  it("returns false in production even if the explicit flag is true", () => {
    expect(
      isDevUtilityEnabled(
        { NODE_ENV: "production", ENABLE_DEV_AUTH_ROUTES: "true" },
        "ENABLE_DEV_AUTH_ROUTES",
      ),
    ).toBe(false);
  });

  it("returns true only outside production when the explicit flag equals 'true'", () => {
    expect(
      isDevUtilityEnabled(
        { NODE_ENV: "development", ENABLE_DEV_AUTH_ROUTES: "true" },
        "ENABLE_DEV_AUTH_ROUTES",
      ),
    ).toBe(true);
    expect(
      isDevUtilityEnabled(
        { NODE_ENV: "test", ENABLE_DEV_TEST_ROUTES: "true" },
        "ENABLE_DEV_TEST_ROUTES",
      ),
    ).toBe(true);
    expect(
      isDevUtilityEnabled(
        { NODE_ENV: "development", ENABLE_DEV_TEST_ROUTES: "false" },
        "ENABLE_DEV_TEST_ROUTES",
      ),
    ).toBe(false);
  });
});
