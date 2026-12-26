import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { escapeHtml, sanitizeCsvCell } from "./ExportService.js";

describe("ExportService sanitization", () => {
  it("neutralizes CSV formula injection prefixes and escapes quotes", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("\"'=CMD|' /C calc'!A0\"");
    expect(sanitizeCsvCell("+1+1")).toBe("\"'+1+1\"");
    expect(sanitizeCsvCell("-2+3")).toBe("\"'-2+3\"");
    expect(sanitizeCsvCell("@SUM(A1)")).toBe("\"'@SUM(A1)\"");
    expect(sanitizeCsvCell("\t=1")).toBe("\"'\t=1\"");
    expect(sanitizeCsvCell("\r=1")).toBe("\"'\r=1\"");
    expect(sanitizeCsvCell("   =1+2")).toBe("\"'   =1+2\"");
    expect(sanitizeCsvCell('He said "GG"')).toBe('"He said ""GG"""');
    expect(sanitizeCsvCell("DTU Crimson")).toBe('"DTU Crimson"');
    expect(sanitizeCsvCell(42)).toBe('"42"');
  });

  it("escapes HTML special characters in report fields", () => {
    expect(escapeHtml('<script>alert("x")</script>&\'test\'')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;test&#39;",
    );
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
  });

  it("removes hardcoded personal signatory details from printOfficialAdminReport", () => {
    const src = readFileSync(path.resolve(__dirname, "ExportService.ts"), "utf-8");
    expect(src).not.toContain("Gulshan Sagar");
    expect(src).not.toContain("+91 93196 97392");
    expect(src).not.toContain("onyxplatforms.gg@gmail.com");
  });
});
