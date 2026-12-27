import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { Crop, X, Check, Maximize2 } from "lucide-react";

interface AvatarCropModalProps {
  imageSrc: string;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

interface CropRect {
  x: number;
  y: number;
  size: number;
}

type DragMode =
  | { type: "move"; startX: number; startY: number; orig: CropRect }
  | { type: "resize"; corner: "nw" | "ne" | "sw" | "se"; startX: number; startY: number; orig: CropRect };

const MIN_CROP_PX = 48;
const OUTPUT_SIZE = 256;

export function AvatarCropModal({ imageSrc, onCancel, onConfirm }: AvatarCropModalProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<DragMode | null>(null);

  const [displaySize, setDisplaySize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, size: 120 });
  const [saving, setSaving] = useState(false);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // Measure rendered image and initialize centered 1:1 square crop
  const initCrop = useCallback(() => {
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    setDisplaySize({ w, h });
    const size = Math.max(Math.min(w, h) * 0.8, Math.min(MIN_CROP_PX, w, h));
    setCrop({
      x: (w - size) / 2,
      y: (h - size) / 2,
      size,
    });
  }, []);

  // Re-measure on window resize
  useEffect(() => {
    const handleResize = () => initCrop();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [initCrop]);

  // Update live circular preview canvas whenever crop changes
  useEffect(() => {
    const img = imgRef.current;
    const canvas = previewCanvasRef.current;
    if (!img || !canvas || !img.complete || displaySize.w === 0 || displaySize.h === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const scaleX = img.naturalWidth / displaySize.w;
    const scaleY = img.naturalHeight / displaySize.h;
    const sx = crop.x * scaleX;
    const sy = crop.y * scaleY;
    const sSize = crop.size * Math.min(scaleX, scaleY);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, canvas.width, canvas.height);
  }, [crop, displaySize]);

  const clampRect = (rect: CropRect, w: number, h: number): CropRect => {
    const maxSize = Math.min(w, h);
    const minSize = Math.min(MIN_CROP_PX, maxSize);
    const size = Math.max(minSize, Math.min(maxSize, rect.size));
    const x = Math.max(0, Math.min(w - size, rect.x));
    const y = Math.max(0, Math.min(h - size, rect.y));
    return { x, y, size };
  };

  const handlePointerDownMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      type: "move",
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...crop },
    };
  };

  const handlePointerDownResize = (
    corner: "nw" | "ne" | "sw" | "se",
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      type: "resize",
      corner,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...crop },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag || displaySize.w === 0 || displaySize.h === 0) return;
    e.preventDefault();

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    const { w, h } = displaySize;
    const { orig } = drag;

    if (drag.type === "move") {
      setCrop(clampRect({ x: orig.x + dx, y: orig.y + dy, size: orig.size }, w, h));
      return;
    }

    // 1:1 locked square resize anchored to opposite corner
    const maxMin = Math.min(w, h);
    const minSize = Math.min(MIN_CROP_PX, maxMin);

    let newSize = orig.size;
    let anchorX = orig.x;
    let anchorY = orig.y;

    if (drag.corner === "se") {
      anchorX = orig.x;
      anchorY = orig.y;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
      const maxAllowed = Math.min(w - anchorX, h - anchorY);
      newSize = Math.max(minSize, Math.min(maxAllowed, orig.size + delta));
      setCrop({ x: anchorX, y: anchorY, size: newSize });
    } else if (drag.corner === "sw") {
      anchorX = orig.x + orig.size;
      anchorY = orig.y;
      const delta = Math.abs(dx) >= Math.abs(dy) ? -dx : dy;
      const maxAllowed = Math.min(anchorX, h - anchorY);
      newSize = Math.max(minSize, Math.min(maxAllowed, orig.size + delta));
      setCrop({ x: anchorX - newSize, y: anchorY, size: newSize });
    } else if (drag.corner === "ne") {
      anchorX = orig.x;
      anchorY = orig.y + orig.size;
      const delta = Math.abs(dx) >= Math.abs(dy) ? dx : -dy;
      const maxAllowed = Math.min(w - anchorX, anchorY);
      newSize = Math.max(minSize, Math.min(maxAllowed, orig.size + delta));
      setCrop({ x: anchorX, y: anchorY - newSize, size: newSize });
    } else if (drag.corner === "nw") {
      anchorX = orig.x + orig.size;
      anchorY = orig.y + orig.size;
      const delta = Math.abs(dx) >= Math.abs(dy) ? -dx : -dy;
      const maxAllowed = Math.min(anchorX, anchorY);
      newSize = Math.max(minSize, Math.min(maxAllowed, orig.size + delta));
      setCrop({ x: anchorX - newSize, y: anchorY - newSize, size: newSize });
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSliderChange = (nextSize: number) => {
    if (displaySize.w === 0 || displaySize.h === 0) return;
    const centerX = crop.x + crop.size / 2;
    const centerY = crop.y + crop.size / 2;
    setCrop(
      clampRect(
        {
          x: centerX - nextSize / 2,
          y: centerY - nextSize / 2,
          size: nextSize,
        },
        displaySize.w,
        displaySize.h
      )
    );
  };

  const handleApplyCrop = () => {
    const img = imgRef.current;
    if (!img || displaySize.w === 0 || displaySize.h === 0) return;
    setSaving(true);
    try {
      const scaleX = img.naturalWidth / displaySize.w;
      const scaleY = img.naturalHeight / displaySize.h;
      const sx = Math.max(0, crop.x * scaleX);
      const sy = Math.max(0, crop.y * scaleY);
      const sSize = Math.max(1, crop.size * Math.min(scaleX, scaleY));

      const canvas = document.createElement("canvas");
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, sSize, sSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
      onConfirm(dataUrl);
    } finally {
      setSaving(false);
    }
  };

  const maxCropSize = Math.max(
    Math.min(MIN_CROP_PX, displaySize.w || MIN_CROP_PX, displaySize.h || MIN_CROP_PX),
    Math.min(displaySize.w, displaySize.h)
  );
  const minCropSize = Math.min(MIN_CROP_PX, maxCropSize);

  return createPortal(
    <div
      className="onyx-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center p-4 animate-in fade-in"
      style={{
        background: "rgba(5, 7, 12, 0.58)",
        backdropFilter: "blur(32px) saturate(165%)",
        WebkitBackdropFilter: "blur(32px) saturate(165%)",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className="onyx-modal-panel rounded-3xl w-full max-w-lg p-5 sm:p-6 space-y-4 select-none"
        role="dialog"
        aria-modal="true"
        aria-label="Crop profile photo"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[var(--onyx-border)]">
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-[var(--onyx-accent)] block">
              1:1 SQUARE FRAME
            </span>
            <h3 className="text-base font-bold text-[var(--onyx-text-primary)] flex items-center gap-2 mt-0.5">
              <Crop size={16} className="text-[var(--onyx-accent)]" />
              Crop Profile Picture
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="onyx-icon-btn !w-8 !h-8"
            aria-label="Cancel crop"
          >
            <X size={15} />
          </button>
        </div>

        {/* Crop Canvas Area */}
        <div
          className="flex items-center justify-center rounded-2xl p-3 border overflow-hidden"
          style={{
            background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
            borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
          }}
        >
          <div
            className="relative inline-block overflow-hidden rounded-xl touch-none"
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ maxWidth: "100%", lineHeight: 0 }}
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop source"
              onLoad={initCrop}
              draggable={false}
              className="block max-h-[340px] max-w-full w-auto h-auto object-contain pointer-events-none"
            />

            {displaySize.w > 0 && (
              <div
                onPointerDown={handlePointerDownMove}
                style={{
                  position: "absolute",
                  left: `${crop.x}px`,
                  top: `${crop.y}px`,
                  width: `${crop.size}px`,
                  height: `${crop.size}px`,
                  boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.56)",
                  border: "2px solid rgba(255, 255, 255, 0.92)",
                  cursor: "move",
                  boxSizing: "border-box",
                  borderRadius: "4px",
                }}
              >
                {/* Circular avatar preview ring inside the square */}
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "9999px",
                    border: "1.5px dashed color-mix(in srgb, var(--onyx-accent) 85%, white)",
                    pointerEvents: "none",
                  }}
                />

                {/* Rule-of-thirds subtle grid */}
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    backgroundImage:
                      "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
                    backgroundSize: "33.333% 33.333%",
                  }}
                />

                {/* 4 Corner Resize Handles (locked 1:1 ratio) */}
                {(["nw", "ne", "sw", "se"] as const).map((corner) => {
                  const pos: React.CSSProperties =
                    corner === "nw"
                      ? { top: "-7px", left: "-7px", cursor: "nwse-resize" }
                      : corner === "ne"
                        ? { top: "-7px", right: "-7px", cursor: "nesw-resize" }
                        : corner === "sw"
                          ? { bottom: "-7px", left: "-7px", cursor: "nesw-resize" }
                          : { bottom: "-7px", right: "-7px", cursor: "nwse-resize" };
                  return (
                    <button
                      key={corner}
                      type="button"
                      aria-label={`Resize crop frame ${corner}`}
                      onPointerDown={(e) => handlePointerDownResize(corner, e)}
                      style={{
                        position: "absolute",
                        width: "16px",
                        height: "16px",
                        borderRadius: "9999px",
                        background: "var(--onyx-accent, #FF263F)",
                        border: "2px solid #FFFFFF",
                        boxShadow: "0 2px 6px rgba(0,0,0,0.45)",
                        padding: 0,
                        touchAction: "none",
                        ...pos,
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Live Circular Preview + Frame Size Slider */}
        <div
          className="flex items-center gap-4 p-3 rounded-2xl border"
          style={{
            background: "color-mix(in srgb, var(--onyx-text-primary) 4%, transparent)",
            borderColor: "color-mix(in srgb, var(--onyx-text-primary) 10%, transparent)",
          }}
        >
          <div className="flex flex-col items-center shrink-0">
            <canvas
              ref={previewCanvasRef}
              width={56}
              height={56}
              className="w-12 h-12 rounded-full border-2 border-[var(--onyx-accent)] object-cover shadow-md"
            />
            <span className="text-[9px] font-semibold text-[var(--onyx-text-tertiary)] mt-1">
              Preview
            </span>
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[var(--onyx-text-primary)] flex items-center gap-1.5">
                <Maximize2 size={12} className="text-[var(--onyx-accent)]" />
                Square Frame Size (1:1)
              </span>
              <span className="font-mono text-[10px] text-[var(--onyx-text-secondary)]">
                {Math.round(crop.size)} × {Math.round(crop.size)} px
              </span>
            </div>
            <input
              type="range"
              min={minCropSize}
              max={maxCropSize}
              step={1}
              value={crop.size}
              onChange={(e) => handleSliderChange(Number(e.target.value))}
              className="w-full accent-[var(--onyx-accent)] cursor-pointer"
            />
            <p className="text-[10px] text-[var(--onyx-text-tertiary)] m-0">
              Drag inside to move · Drag corners or slider to resize while keeping 1:1 ratio.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="onyx-btn-ghost px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={saving || displaySize.w === 0}
            className="onyx-btn-primary px-5 py-2 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check size={14} />
            {saving ? "Applying..." : "Apply & Upload"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
