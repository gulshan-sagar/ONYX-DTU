import { useEffect } from "react";

const PILL_CLASS = "onyx-nav-sliding-pill";
const TRACK_BOUND_ATTR = "data-onyx-sliding-bound";

/**
 * Automatically injects and animates a single shared recessed liquid glass pill
 * inside every `.onyx-tabs` container across the entire application.
 */
export function useAutoSlidingTabs() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const resizeObservers = new Map<HTMLElement, ResizeObserver>();
    const initialized = new WeakSet<HTMLElement>();

    const updateTrack = (track: HTMLElement) => {
      let pill = track.querySelector<HTMLDivElement>(`:scope > .${PILL_CLASS}`);
      if (!pill) {
        pill = document.createElement("div");
        pill.className = PILL_CLASS;
        pill.setAttribute("aria-hidden", "true");
        track.insertBefore(pill, track.firstChild);
      }

      const activeTab = track.querySelector<HTMLElement>(".onyx-tab.active");
      if (!activeTab) {
        pill.style.opacity = "0";
        return;
      }

      const tRect = track.getBoundingClientRect();
      const aRect = activeTab.getBoundingClientRect();
      if (aRect.width === 0 || aRect.height === 0) return;

      const left = aRect.left - tRect.left + track.scrollLeft;
      const top = aRect.top - tRect.top + track.scrollTop;

      pill.style.width = `${aRect.width}px`;
      pill.style.height = `${aRect.height}px`;
      pill.style.opacity = "1";
      pill.style.transform = `translate3d(${left}px, ${top}px, 0) scale(1)`;

      if (!initialized.has(track)) {
        initialized.add(track);
        if (!prefersReduced) {
          requestAnimationFrame(() => {
            pill?.classList.add("animate");
          });
        }
      }
    };

    const bindAllTracks = () => {
      document.querySelectorAll<HTMLElement>(".onyx-tabs").forEach((track) => {
        if (!track.hasAttribute(TRACK_BOUND_ATTR)) {
          track.setAttribute(TRACK_BOUND_ATTR, "true");
          if (typeof ResizeObserver !== "undefined") {
            const ro = new ResizeObserver(() => updateTrack(track));
            ro.observe(track);
            resizeObservers.set(track, ro);
          }
        }
        updateTrack(track);
      });
    };

    // Initial scan
    bindAllTracks();

    // Re-sync whenever DOM changes (tab switches, conditional renders, route changes)
    let rafId = 0;
    const scheduleSync = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(bindAllTracks);
    };

    const mo = new MutationObserver(scheduleSync);
    mo.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    window.addEventListener("resize", scheduleSync);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      mo.disconnect();
      window.removeEventListener("resize", scheduleSync);
      resizeObservers.forEach((ro) => ro.disconnect());
      resizeObservers.clear();
    };
  }, []);
}
