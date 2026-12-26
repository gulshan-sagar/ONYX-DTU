import { describe, expect, it } from "vitest";
import { ALLOWED_AI_MODELS, MAX_AI_IMAGE_BYTES, MAX_AI_PROMPT_CHARS, validateAiAnalyzePayload } from "./routes.js";

describe("AI Analyzer security helpers", () => {
  it("accepts a valid text-only prompt", () => {
    const res = validateAiAnalyzePayload({ prompt: "Summarize this bracket." });
    expect(res).toEqual({
      ok: true,
      prompt: "Summarize this bracket.",
      imageBase64: "",
      mimeType: "image/jpeg",
    });
  });

  it("accepts a valid PNG base64 screenshot under 5MB", () => {
    const sample = "data:image/png;base64,iVBORw0KGgo=";
    const res = validateAiAnalyzePayload({ imageBase64: sample, mimeType: "image/png", prompt: "Read score" });
    expect(res.ok).toBe(true);
  });

  it("rejects disallowed SVG MIME type", () => {
    const res = validateAiAnalyzePayload({ imageBase64: "PHN2Zz4=", mimeType: "image/svg+xml" });
    expect(res).toMatchObject({ ok: false, status: 400 });
  });

  it("accepts an image exactly at MAX_AI_IMAGE_BYTES and rejects one byte over", () => {
    const exactBase64 = Buffer.alloc(MAX_AI_IMAGE_BYTES, 1).toString("base64");
    const overBase64 = Buffer.alloc(MAX_AI_IMAGE_BYTES + 1, 1).toString("base64");
    expect(validateAiAnalyzePayload({ imageBase64: exactBase64, mimeType: "image/png" }).ok).toBe(true);
    expect(validateAiAnalyzePayload({ imageBase64: overBase64, mimeType: "image/png" })).toMatchObject({
      ok: false,
      status: 413,
    });
  });

  it("rejects oversized image payloads (> 5MB decoded)", () => {
    const hugeBase64 = "A".repeat(Math.ceil((MAX_AI_IMAGE_BYTES + 1024) * 4 / 3));
    const res = validateAiAnalyzePayload({ imageBase64: hugeBase64, mimeType: "image/jpeg" });
    expect(res).toMatchObject({ ok: false, status: 413 });
  });

  it("rejects prompts exceeding MAX_AI_PROMPT_CHARS or non-string fields", () => {
    expect(validateAiAnalyzePayload({ prompt: "x".repeat(MAX_AI_PROMPT_CHARS + 1) })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validateAiAnalyzePayload({ prompt: 12345 })).toMatchObject({ ok: false, status: 400 });
    expect(validateAiAnalyzePayload({ imageBase64: { raw: true } })).toMatchObject({ ok: false, status: 400 });
  });

  it("restricts ALLOWED_AI_MODELS to known safe model IDs", () => {
    expect(ALLOWED_AI_MODELS.has("gemini-1.5-flash")).toBe(true);
    expect(ALLOWED_AI_MODELS.has("gemma-4-26b-a4b-it")).toBe(true);
    expect(ALLOWED_AI_MODELS.has("../../secrets")).toBe(false);
  });
});
