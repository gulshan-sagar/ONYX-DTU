import { useEffect } from "react";

const PILL_CLASS = "onyx-nav-sliding-pill";
const TRACK_BOUND_ATTR = "data-onyx-sliding-bound";

interface PillMeasurement {
  track: HTMLElement;
  pill: HTMLDivElement;
  sig: string;
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

/**
 * Automatically injects and animates a single shared recessed liquid glass pill
 * inside every `.onyx-tabs` container across the entire application.
 *
 * Optimized for 120fps: batches all DOM reads before writes (zero layout thrashing),
 * skips redundant style mutations, and filters irrelevant MutationObserver events.
 */
export function useAutoSlidingTabs() {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const resizeObservers = new Map<HTMLElement, ResizeObserver>();
    const initialized = new WeakSet<HTMLElement>();
    const lastSig = new WeakMap<HTMLElement, string>();

    const syncTracks = (targets?: Iterable<HTMLElement>) => {
      const tracks = targets
        ? Array.from(targets)
        : Array.from(document.querySelectorAll<HTMLElement>(".onyx-tabs"));

      if (tracks.length === 0) return;

      // Phase 1: READ all layout measurements in one pass (avoids interleaved reflows)
      const measurements: PillMeasurement[] = [];
      const toCreate: HTMLElement[] = [];

      for (const track of tracks) {
        if (!track.isConnected) continue;
        if (track.querySelector("[data-pill-active]")) continue;

        if (!track.hasAttribute(TRACK_BOUND_ATTR)) {
          track.setAttribute(TRACK_BOUND_ATTR, "true");
          if (typeof ResizeObserver !== "undefined") {
            const ro = new ResizeObserver(() => scheduleSync(track));
            ro.observe(track);
            resizeObservers.set(track, ro);
          }
        }

        let pill = track.querySelector<HTMLDivElement>(`:scope > .${PILL_CLASS}`);
        if (!pill) {
          toCreate.push(track);
          continue;
        }

        const activeTab = track.querySelector<HTMLElement>(".onyx-tab.active");
        if (!activeTab) {
          const sig = "hidden";
          if (lastSig.get(track) !== sig) {
            measurements.push({
              track,
              pill,
              sig,
              left: 0,
              top: 0,
              width: 0,
              height: 0,
              visible: false,
            });
          }
          continue;
        }

        const left = activeTab.offsetLeft;
        const top = activeTab.offsetTop;
        const width = activeTab.offsetWidth;
        const height = activeTab.offsetHeight;
        if (width === 0 || height === 0) continue;

        const sig = `${left},${top},${width},${height}`;
        if (lastSig.get(track) !== sig) {
          measurements.push({
            track,
            pill,
            sig,
            left,
            top,
            width,
            height,
            visible: true,
          });
        }
      }

      // Phase 2: WRITE all style updates in one pass
      for (const track of toCreate) {
        const pill = document.createElement("div");
        pill.className = PILL_CLASS;
        pill.setAttribute("aria-hidden", "true");
        track.insertBefore(pill, track.firstChild);
        const activeTab = track.querySelector<HTMLElement>(".onyx-tab.active");
        if (activeTab && activeTab.offsetWidth > 0 && activeTab.offsetHeight > 0) {
          const left = activeTab.offsetLeft;
          const top = activeTab.offsetTop;
          const width = activeTab.offsetWidth;
          const height = activeTab.offsetHeight;
          lastSig.set(track, `${left},${top},${width},${height}`);
          pill.style.width = `${width}px`;
          pill.style.height = `${height}px`;
          pill.style.opacity = "1";
          pill.style.transform = `translate3d(${left}px, ${top}px, 0) scale(1)`;
        } else {
          lastSig.set(track, "hidden");
          pill.style.opacity = "0";
        }
        if (!initialized.has(track)) {
          initialized.add(track);
          if (!prefersReduced) {
            requestAnimationFrame(() => pill.classList.add("animate"));
          }
        }
      }

      for (const m of measurements) {
        lastSig.set(m.track, m.sig);
        if (!m.visible) {
          m.pill.style.opacity = "0";
          continue;
        }
        m.pill.style.width = `${m.width}px`;
        m.pill.style.height = `${m.height}px`;
        m.pill.style.opacity = "1";
        m.pill.style.transform = `translate3d(${m.left}px, ${m.top}px, 0) scale(1)`;
        if (!initialized.has(m.track)) {
          initialized.add(m.track);
          if (!prefersReduced) {
            requestAnimationFrame(() => m.pill.classList.add("animate"));
          }
        }
      }
    };

    // Initial scan
    syncTracks();

    let rafId = 0;
    const pendingTracks = new Set<HTMLElement>();
    let syncAll = false;

    const flush = () => {
      rafId = 0;
      if (syncAll) {
        syncAll = false;
        pendingTracks.clear();
        syncTracks();
      } else if (pendingTracks.size > 0) {
        const batch = Array.from(pendingTracks);
        pendingTracks.clear();
        syncTracks(batch);
      }
    };

    const scheduleSync = (track?: HTMLElement) => {
      if (track) {
        pendingTracks.add(track);
      } else {
        syncAll = true;
      }
      if (!rafId) {
        rafId = requestAnimationFrame(flush);
      }
    };

    const mo = new MutationObserver((records) => {
      for (const rec of records) {
        if (rec.type === "attributes") {
          const el = rec.target as HTMLElement;
          if (el.classList?.contains("onyx-tab") || el.classList?.contains("onyx-tabs")) {
            const track = el.closest<HTMLElement>(".onyx-tabs");
            if (track) scheduleSync(track);
          }
        } else if (rec.type === "childList") {
          for (const node of rec.addedNodes) {
            if (node.nodeType !== 1) continue;
            const el = node as HTMLElement;
            if (el.classList?.contains("onyx-tabs") || el.querySelector?.(".onyx-tabs")) {
              scheduleSync();
              return;
            }
            const parentTrack = el.closest?.<HTMLElement>(".onyx-tabs");
            if (parentTrack) scheduleSync(parentTrack);
          }
        }
      }
    });

    mo.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class"],
    });

    const onResize = () => scheduleSync();
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      resizeObservers.forEach((ro) => ro.disconnect());
      resizeObservers.clear();
    };
  }, []);
}
