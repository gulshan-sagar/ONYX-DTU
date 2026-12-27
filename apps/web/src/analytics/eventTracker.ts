/**
 * Lightweight, privacy-compliant event tracking engine for ONYX DTU Platform.
 * Supports native telemetry, localStorage auditing, and seamless forwarding to GA4 / custom analytics.
 */

export type OnyxEventName =
  | "page_view"
  | "tournament_view"
  | "tournament_register_click"
  | "tournament_registered"
  | "match_score_submit"
  | "match_dispute_filed"
  | "arena_station_booked"
  | "theme_changed"
  | "broadcast_studio_opened"
  | "search_performed"
  | "login_success"
  | "logout";

export interface EventPayload {
  [key: string]: string | number | boolean | null | undefined;
}

export function hasAnalyticsConsent(): boolean {
  try {
    const raw = localStorage.getItem("onyx_cookie_consent");
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.analytics === true);
  } catch {
    return false;
  }
}

export function trackEvent(name: OnyxEventName, payload: EventPayload = {}): void {
  if (!hasAnalyticsConsent()) return;
  try {
    const timestamp = new Date().toISOString();
    const eventData = {
      event: name,
      ...payload,
      timestamp,
      url: window.location.href,
    };

    // 1. Dispatch DOM CustomEvent for local reactive listeners
    window.dispatchEvent(new CustomEvent("onyx_event_tracked", { detail: eventData }));

    // 2. Forward to GA4 / GTag if installed on window
    const win = window as any;
    if (typeof win.gtag === "function") {
      win.gtag("event", name, payload);
    }

    // 3. Keep ephemeral session log in localStorage (capped to last 50 events)
    try {
      const stored = localStorage.getItem("onyx_event_log");
      const list = stored ? JSON.parse(stored) : [];
      list.unshift(eventData);
      if (list.length > 50) list.length = 50;
      localStorage.setItem("onyx_event_log", JSON.stringify(list));
    } catch {
      // Storage quota or private browsing safeguard
    }

    // 4. Debug output in dev mode
    if (import.meta.env.DEV) {
      console.log(`[ONYX ANALYTICS] ${name}:`, payload);
    }
  } catch (err) {
    console.warn("Event tracking failed:", err);
  }
}
