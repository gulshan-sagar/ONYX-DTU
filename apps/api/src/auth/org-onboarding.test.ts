import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { selectDefaultOrganisationId } from "./org-onboarding.js";

const LEGACY_HARDCODED_ORG_UUID = "483ccec2-efca-442f-a534-4f0bed1587b9";

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === "dist") continue;
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("selectDefaultOrganisationId", () => {
  it("returns configuredDefaultId when it matches an active organisation", () => {
    const activeOrgs = [
      { id: "11111111-1111-4111-8111-111111111111" },
      { id: "22222222-2222-4222-8222-222222222222" },
    ];
    expect(
      selectDefaultOrganisationId(
        activeOrgs,
        "22222222-2222-4222-8222-222222222222",
      ),
    ).toBe("22222222-2222-4222-8222-222222222222");
  });

  it("returns null when configuredDefaultId does not match any active org and multiple orgs exist", () => {
    const activeOrgs = [
      { id: "11111111-1111-4111-8111-111111111111" },
      { id: "22222222-2222-4222-8222-222222222222" },
    ];
    expect(
      selectDefaultOrganisationId(
        activeOrgs,
        "99999999-9999-4999-8999-999999999999",
      ),
    ).toBeNull();
  });

  it("falls back to the single active organisation when configuredDefaultId is unset", () => {
    const activeOrgs = [{ id: "11111111-1111-4111-8111-111111111111" }];
    expect(selectDefaultOrganisationId(activeOrgs)).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
    expect(selectDefaultOrganisationId(activeOrgs, "   ")).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("falls back to the single active organisation when configuredDefaultId is mismatched", () => {
    const activeOrgs = [{ id: "11111111-1111-4111-8111-111111111111" }];
    expect(
      selectDefaultOrganisationId(
        activeOrgs,
        "99999999-9999-4999-8999-999999999999",
      ),
    ).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("returns null when multiple active organisations exist and no default is configured", () => {
    const activeOrgs = [
      { id: "11111111-1111-4111-8111-111111111111" },
      { id: "22222222-2222-4222-8222-222222222222" },
    ];
    expect(selectDefaultOrganisationId(activeOrgs)).toBeNull();
    expect(selectDefaultOrganisationId(activeOrgs, "")).toBeNull();
  });

  it("returns null when zero active organisations exist", () => {
    expect(selectDefaultOrganisationId([])).toBeNull();
    expect(
      selectDefaultOrganisationId([], "11111111-1111-4111-8111-111111111111"),
    ).toBeNull();
  });
});

describe("Hardcoded organisation UUID removal & multi-tenant safety", () => {
  it("has no hardcoded legacy org UUID anywhere in apps/web/src", () => {
    const webSrcDir = resolve(import.meta.dirname, "../../../web/src");
    const files = collectSourceFiles(webSrcDir);
    expect(files.length).toBeGreaterThan(0);

    const offending: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      if (content.includes(LEGACY_HARDCODED_ORG_UUID)) {
        offending.push(file);
      }
    }
    expect(offending).toEqual([]);
  });

  it("does not fall back to querying arbitrary first org in ensureDefaultNotifications", async () => {
    const notificationsSvcSrc = readFileSync(
      resolve(import.meta.dirname, "../services/notifications.ts"),
      "utf8",
    );
    expect(notificationsSvcSrc).not.toMatch(/from\(organisations\)/);
  });

  it("wires selectDefaultOrganisationId into auth databaseHooks.user.create.after", () => {
    const authIndexSrc = readFileSync(
      resolve(import.meta.dirname, "./index.ts"),
      "utf8",
    );
    expect(authIndexSrc).toContain("selectDefaultOrganisationId");
    expect(authIndexSrc).toContain("organisationMemberships");
    expect(authIndexSrc).toContain("DEFAULT_ORGANISATION_ID");
  });
});

describe("ensureDefaultNotifications without organisation membership", () => {
  it("inserts default notifications with null organisationId when user has no membership", async () => {
    const insertedValues: Array<Record<string, unknown>> = [];
    const { db } = await import("@onyx/db");

    const selectMock = vi
      .spyOn(db, "select")
      .mockImplementationOnce(() => ({
        from: () => ({
          where: async () => [{ count: 0 }],
        }),
      }) as never)
      .mockImplementationOnce(() => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }) as never);

    const insertMock = vi.spyOn(db, "insert").mockImplementation((() => ({
      values: async (val: Record<string, unknown>) => {
        insertedValues.push(val);
        return [];
      },
    })) as never);

    try {
      const { ensureDefaultNotifications } = await import(
        "../services/notifications.js"
      );
      await ensureDefaultNotifications("user-no-org");

      expect(selectMock).toHaveBeenCalledTimes(2);
      expect(insertedValues.length).toBeGreaterThan(0);
      for (const row of insertedValues) {
        expect(row.organisationId).toBeNull();
      }
    } finally {
      selectMock.mockRestore();
      insertMock.mockRestore();
    }
  });
});
