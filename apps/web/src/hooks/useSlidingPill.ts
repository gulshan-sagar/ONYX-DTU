import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

interface SlidingPillRect {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

/**
 * Measures the active element matching `selector` inside `containerRef`
 * and returns GPU-accelerated rect state for a shared sliding liquid glass pill.
 */
export function useSlidingPill(
  activeKey: string | number | boolean | null | undefined,
  selector = '[data-pill-active="true"]',
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasMeasuredRef = useRef(false);
  const [animate, setAnimate] = useState(false);
  const [rect, setRect] = useState<SlidingPillRect>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
  });

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(selector);
    if (!activeEl) {
      setRect((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const cRect = container.getBoundingClientRect();
    const aRect = activeEl.getBoundingClientRect();
    if (aRect.width === 0 || aRect.height === 0) return;

    setRect({
      left: aRect.left - cRect.left + container.scrollLeft,
      top: aRect.top - cRect.top + container.scrollTop,
      width: aRect.width,
      height: aRect.height,
      visible: true,
    });

    if (!hasMeasuredRef.current) {
      hasMeasuredRef.current = true;
      requestAnimationFrame(() => setAnimate(true));
    }
  }, [selector]);

  useLayoutEffect(() => {
    measure();
  }, [activeKey, measure]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(container);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [measure]);

  const pillStyle: React.CSSProperties = {
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    opacity: rect.visible ? 1 : 0,
    transform: `translate3d(${rect.left}px, ${rect.top}px, 0) scale(${rect.visible ? 1 : 0.96})`,
  };

  return { containerRef, pillStyle, animate };
}
