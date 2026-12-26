import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
}));

vi.mock("@onyx/db", () => ({
  db: { select: mocks.select },
  organisations: {
    id: "organisations.id",
    settings: "organisations.settings",
    socialLinks: "organisations.social_links",
  },
}));

import { isValidDiscordWebhookUrl, sendDiscordNotification } from "./discord.js";

function mockOrgWebhook(url: string) {
  const chain: Record<string, unknown> = {};
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.limit = vi.fn(async () => [{ settings: { discordWebhookUrl: url }, socialLinks: {} }]);
  mocks.select.mockReturnValueOnce(chain);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Discord webhook SSRF protection", () => {
  it("accepts valid HTTPS Discord webhook URLs including versioned API paths", () => {
    expect(isValidDiscordWebhookUrl("https://discord.com/api/webhooks/123456789/abcdef_token")).toBe(true);
    expect(isValidDiscordWebhookUrl("https://discordapp.com/api/webhooks/123456789/abcdef_token")).toBe(true);
    expect(isValidDiscordWebhookUrl("https://discord.com/api/v10/webhooks/123456789/abcdef_token")).toBe(true);
  });

  it("rejects non-HTTPS, internal IPs, spoofed hosts, non-443 ports, and non-webhook paths", () => {
    const badUrls = [
      "http://discord.com/api/webhooks/123/abc",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost:8787/health",
      "https://discord.com.evil.com/api/webhooks/123/abc",
      "https://sub.discord.com/api/webhooks/123/abc",
      "https://discord.com/channels/123/456",
      "https://discord.com/api/v10/channels/123/456",
      "https://discord.com/api/webhooks/",
      "https://discord.com:8443/api/webhooks/123/abc",
      "not-a-url",
      "",
    ];
    for (const url of badUrls) {
      expect(isValidDiscordWebhookUrl(url), `should reject ${url}`).toBe(false);
    }
  });

  it("refuses to call fetch for invalid stored webhook URLs", async () => {
    mockOrgWebhook("https://169.254.169.254/latest/meta-data/");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const res = await sendDiscordNotification("org-1", { title: "Test", description: "Ping" });
    expect(res).toEqual({ success: false, error: "Invalid Discord webhook URL." });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("disables redirects, sets timeout signal, and strips upstream error body", async () => {
    mockOrgWebhook("https://discord.com/api/webhooks/123456789/secret_tok");
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => new Response("INTERNAL_SENSITIVE_BODY", { status: 500 }));
    vi.stubGlobal("fetch", fetchSpy);

    const res = await sendDiscordNotification("org-1", { title: "Test", description: "Ping" });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.redirect).toBe("error");
    expect(init?.signal).toBeDefined();
    expect(res.success).toBe(false);
    expect(res.error).toBe("Discord responded with HTTP 500.");
    expect(res.error).not.toContain("INTERNAL_SENSITIVE_BODY");
  });
});
