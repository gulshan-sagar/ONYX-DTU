
import { describe, expect, it } from "vitest";
import { isValidSocialLinks } from "./social-links.js";

describe("ONYX Social Links Validation", () => {
  it("accepts valid HTTPS URLs", () => {
    expect(
      isValidSocialLinks({
        instagram: "https://instagram.com/onyx",
        youtube: "https://youtube.com/@onyx",
      }),
    ).toBe(true);
  });

  it("accepts valid HTTP URLs", () => {
    expect(
      isValidSocialLinks({
        website: "http://example.com",
      }),
    ).toBe(true);
  });

  it("accepts an empty social links object", () => {
    expect(isValidSocialLinks({})).toBe(true);
  });

  it("rejects invalid URL strings", () => {
    expect(
      isValidSocialLinks({
        instagram: "not-a-valid-url",
      }),
    ).toBe(false);
  });

  it("rejects JavaScript URLs", () => {
    expect(
      isValidSocialLinks({
        instagram: "javascript:alert(1)",
      }),
    ).toBe(false);
  });

  it("rejects data URLs", () => {
    expect(
      isValidSocialLinks({
        instagram: "data:text/html,test",
      }),
    ).toBe(false);
  });

  it("rejects more than 10 social links", () => {
    const links = Object.fromEntries(
      Array.from({ length: 11 }, (_, i) => [
        `platform${i}`,
        `https://example.com/${i}`,
      ]),
    );

    expect(isValidSocialLinks(links)).toBe(false);
  });

  it("rejects invalid social-link keys", () => {
    expect(
      isValidSocialLinks({
        "invalid key": "https://example.com",
      }),
    ).toBe(false);
  });

  it("rejects URLs longer than 500 characters", () => {
    expect(
      isValidSocialLinks({
        instagram: `https://example.com/${"a".repeat(500)}`,
      }),
    ).toBe(false);
  });

  it("rejects arrays and non-object values", () => {
    expect(isValidSocialLinks([])).toBe(false);
    expect(isValidSocialLinks(null)).toBe(false);
    expect(isValidSocialLinks("https://example.com")).toBe(false);
  });
});
