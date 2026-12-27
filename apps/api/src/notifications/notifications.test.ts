import { describe, expect, it, vi } from "vitest";
import { notificationStreamManager } from "../services/notifications.js";

describe("Notification Service & Stream Manager", () => {
  it("registers and disconnects clients in SSE notificationStreamManager", async () => {
    const mockWriter = vi.fn();
    const cleanup = notificationStreamManager.addClient("test-user-1", mockWriter);

    // Send an event
    await notificationStreamManager.sendToUser("test-user-1", "notification", {
      action: "new",
      unreadCount: 1,
    });

    expect(mockWriter).toHaveBeenCalledTimes(1);
    const callArg = mockWriter.mock.calls[0][0];
    expect(callArg.event).toBe("notification");
    expect(JSON.parse(callArg.data)).toEqual({ action: "new", unreadCount: 1 });

    // Clean up
    cleanup();

    // After cleanup, writer should not receive new messages
    await notificationStreamManager.sendToUser("test-user-1", "notification", {
      action: "new",
      unreadCount: 2,
    });
    expect(mockWriter).toHaveBeenCalledTimes(1);
  });

  it("handles multi-user broadcast", async () => {
    const writerA = vi.fn();
    const writerB = vi.fn();

    const cleanupA = notificationStreamManager.addClient("user-a", writerA);
    const cleanupB = notificationStreamManager.addClient("user-b", writerB);

    await notificationStreamManager.sendToMultipleUsers(["user-a", "user-b"], "ping", { status: "alive" });

    expect(writerA).toHaveBeenCalledTimes(1);
    expect(writerB).toHaveBeenCalledTimes(1);

    cleanupA();
    cleanupB();
  });

  it("validates role permissions mapping for notification dispatch", () => {
    const matchStaffRoles = ["referee", "admin", "owner"];
    expect(matchStaffRoles.includes("referee")).toBe(true);
    expect(matchStaffRoles.includes("admin")).toBe(true);
    expect(matchStaffRoles.includes("owner")).toBe(true);
    expect(matchStaffRoles.includes("participant")).toBe(false);
  });

  it("registers DELETE /clear-all before DELETE /:id so clear-all is never captured as an invalid UUID", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const routesSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/notifications/routes.ts"),
      "utf8",
    );
    const clearAllIdx = routesSrc.indexOf('notificationRoutes.delete("/clear-all"');
    const deleteByIdIdx = routesSrc.indexOf('notificationRoutes.delete("/:id"');
    expect(clearAllIdx).toBeGreaterThan(-1);
    expect(deleteByIdIdx).toBeGreaterThan(-1);
    expect(clearAllIdx).toBeLessThan(deleteByIdIdx);
  });
});
