import { afterEach, describe, expect, it, vi } from "vitest";
import { createActionEmailHtml, sendTransactionalEmail } from "./email";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("authentication email helpers", () => {
  it("escapes values inserted into the email template", () => {
    const html = createActionEmailHtml("Hello <script>", "https://example.com/?a=1&b=2", "Continue & verify");

    expect(html).toContain("Hello &lt;script&gt;");
    expect(html).toContain("a=1&amp;b=2");
    expect(html).toContain("Continue &amp; verify");
    expect(html).not.toContain("<script>");
  });

  it("fails clearly when the email provider is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("RESEND_FROM_EMAIL", "");

    await expect(
      sendTransactionalEmail({ to: "player@example.com", subject: "Test", html: "<p>Test</p>" }),
    ).rejects.toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL");
  });

  it("reports provider errors instead of pretending an email was sent", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "ONYX <noreply@example.com>");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Rejected", { status: 401 })));

    await expect(
      sendTransactionalEmail({ to: "player@example.com", subject: "Test", html: "<p>Test</p>" }),
    ).rejects.toThrow("Email provider rejected the message (401)");
  });
});
