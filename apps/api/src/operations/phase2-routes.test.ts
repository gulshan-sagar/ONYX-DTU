import { describe, expect, it } from "vitest";
import { validateBookingInterval, validateReviewDecision } from "./phase2-routes.js";

describe("Phase 2 — validation helpers", () => {
  it("validates station booking intervals strictly", () => {
    const ok = validateBookingInterval(
      "2026-12-27T12:00:00.000Z",
      "2026-12-27T14:00:00.000Z",
    );
    expect(ok.valid).toBe(true);

    expect(
      validateBookingInterval("2026-12-27T14:00:00.000Z", "2026-12-27T12:00:00.000Z")
        .valid,
    ).toBe(false);
    expect(
      validateBookingInterval("2026-12-27T12:00:00.000Z", "2026-12-27T12:00:00.000Z")
        .valid,
    ).toBe(false);
    expect(
      validateBookingInterval("2026-12-27T00:00:00.000Z", "2026-12-27T15:00:00.000Z")
        .valid,
    ).toBe(false);
    expect(validateBookingInterval("not-a-date", "2026-12-27T14:00:00.000Z").valid).toBe(
      false,
    );
  });

  it("validates referee review decisions", () => {
    expect(validateReviewDecision("approved")).toBe(true);
    expect(validateReviewDecision("rejected")).toBe(true);
    expect(validateReviewDecision("pending")).toBe(false);
    expect(validateReviewDecision("auto_verify")).toBe(false);
  });
});
