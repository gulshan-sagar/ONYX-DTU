import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createActionEmailHtml,
  sendTransactionalEmail,
  getSenderAddress,
  resolveEmailProvider,
  getSanitizedSmtpPass,
  DEFAULT_PLATFORM_EMAIL,
  DEFAULT_PLATFORM_FROM,
} from "./email.js";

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
    vi.stubEnv("SMTP_PASS", "");

    await expect(
      sendTransactionalEmail({ to: "player@example.com", subject: "Test", html: "<p>Test</p>" }),
    ).rejects.toThrow("RESEND_API_KEY and RESEND_FROM_EMAIL");
  });

  it("reports provider errors instead of pretending an email was sent", async () => {
    vi.stubEnv("EMAIL_PROVIDER", "resend");
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "ONYX <noreply@example.com>");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("SMTP_USER", "");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Rejected", { status: 401 })));

    await expect(
      sendTransactionalEmail({ to: "player@example.com", subject: "Test", html: "<p>Test</p>" }),
    ).rejects.toThrow("Email provider rejected the message (401)");
  });

  it("ensures default sender is the dedicated onyxplatforms.gg@gmail.com account", () => {
    vi.stubEnv("SMTP_FROM", "");
    vi.stubEnv("SMTP_USER", "");
    expect(DEFAULT_PLATFORM_EMAIL).toBe("onyxplatforms.gg@gmail.com");
    expect(getSenderAddress()).toBe(DEFAULT_PLATFORM_FROM);
    expect(getSenderAddress()).toContain("onyxplatforms.gg@gmail.com");
  });

  it("guards against personal owner email being used as the sender", () => {
    vi.stubEnv("SMTP_FROM", "ONYX Platform <gulshan251201sagar@gmail.com>");
    expect(getSenderAddress()).toBe(DEFAULT_PLATFORM_FROM);
    expect(getSenderAddress()).not.toContain("gulshan251201sagar@gmail.com");
  });

  it("resolves email provider correctly", () => {
    vi.stubEnv("EMAIL_PROVIDER", "smtp");
    expect(resolveEmailProvider()).toBe("smtp");

    vi.stubEnv("EMAIL_PROVIDER", "resend");
    expect(resolveEmailProvider()).toBe("resend");

    vi.stubEnv("EMAIL_PROVIDER", "");
    vi.stubEnv("SMTP_PASS", "some-pass");
    expect(resolveEmailProvider()).toBe("smtp");
  });

  it("sanitizes Google App Password with spaces or quotes", () => {
    vi.stubEnv("SMTP_PASS", "abcd efgh ijkl mnop");
    expect(getSanitizedSmtpPass()).toBe("abcdefghijklmnop");

    vi.stubEnv("SMTP_PASS", '"abcd efgh ijkl mnop"');
    expect(getSanitizedSmtpPass()).toBe("abcdefghijklmnop");

    vi.stubEnv("SMTP_PASS", "");
    expect(getSanitizedSmtpPass()).toBeUndefined();
  });
});
