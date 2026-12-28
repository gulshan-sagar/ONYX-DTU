import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Check,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
  X,
  AlertCircle,
} from "lucide-react";

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string, fileName: string) => void;
  onFallbackNativeCamera?: () => void;
}

const MAX_CAPTURE_DIMENSION = 1600;

export function CameraCaptureModal({
  open,
  onClose,
  onCapture,
  onFallbackNativeCamera,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setVideoReady(false);
  }, []);

  const startStream = useCallback(
    async (mode: "environment" | "user") => {
      stopStream();
      setCameraError(null);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setCameraError(
          "Live camera preview is not supported in this browser. Use your device camera button below or upload from gallery.",
        );
        return;
      }

      setStarting(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            "Camera permission was denied. Allow camera access in your browser settings, or use the device camera option below.",
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError("No camera device was detected on this device.");
        } else {
          setCameraError(
            "Could not start the camera right now. Try switching cameras or use the device camera option below.",
          );
        }
      } finally {
        setStarting(false);
      }
    },
    [stopStream],
  );

  useEffect(() => {
    if (!open) {
      stopStream();
      setCapturedDataUrl(null);
      setCameraError(null);
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    if (!capturedDataUrl) {
      void startStream(facingMode);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopStream();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      stopStream();
    };
  }, [open, facingMode, capturedDataUrl, startStream, stopStream, onClose]);

  if (!open) return null;

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Camera frame is not ready yet. Wait a moment and try again.");
      return;
    }

    const scale = Math.min(
      1,
      MAX_CAPTURE_DIMENSION / Math.max(video.videoWidth, video.videoHeight),
    );
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Could not capture image frame in this browser.");
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopStream();
    setCapturedDataUrl(dataUrl);
  };

  const handleRetake = () => {
    setCapturedDataUrl(null);
    setCameraError(null);
  };

  const handleSwitchCamera = () => {
    setCapturedDataUrl(null);
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleConfirm = () => {
    if (!capturedDataUrl) return;
    const fileName = `camera_match_${Date.now()}.jpg`;
    stopStream();
    onCapture(capturedDataUrl, fileName);
  };

  const handleClose = () => {
    stopStream();
    onClose();
  };

  return createPortal(
    <div
      className="onyx-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Capture match scoreboard photo"
      onClick={handleClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="onyx-modal-panel relative w-full max-w-2xl rounded-3xl overflow-hidden flex flex-col max-h-[94dvh] outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-3.5 flex items-center justify-between gap-3 border-b"
          style={{ borderColor: "var(--onyx-border)" }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border"
              style={{
                background: "color-mix(in srgb, var(--onyx-accent) 16%, transparent)",
                borderColor: "color-mix(in srgb, var(--onyx-accent) 36%, transparent)",
                color: "var(--onyx-accent)",
              }}
            >
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[var(--onyx-text-primary)] truncate">
                Capture Match Scoreboard
              </h3>
              <p className="text-[11px] text-[var(--onyx-text-secondary)] truncate">
                Hold steady and keep all scores clearly visible
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close camera"
            className="onyx-btn-secondary !p-2 !rounded-full shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Viewport / Captured Preview */}
        <div className="relative bg-black/90 flex-1 min-h-[260px] sm:min-h-[380px] flex items-center justify-center overflow-hidden">
          {capturedDataUrl ? (
            <img
              src={capturedDataUrl}
              alt="Captured match scoreboard"
              className="w-full h-full max-h-[62dvh] object-contain"
            />
          ) : cameraError ? (
            <div className="p-6 text-center space-y-3 max-w-sm">
              <AlertCircle className="w-8 h-8 mx-auto text-amber-400" />
              <p className="text-xs text-slate-200 leading-relaxed">{cameraError}</p>
              {onFallbackNativeCamera && (
                <button
                  type="button"
                  onClick={() => {
                    stopStream();
                    onClose();
                    onFallbackNativeCamera();
                  }}
                  className="onyx-btn-primary !px-4 !py-2 !text-xs inline-flex items-center gap-2"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Open Device Camera
                </button>
              )}
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                onLoadedMetadata={() => setVideoReady(true)}
                onPlaying={() => setVideoReady(true)}
                className="w-full h-full max-h-[62dvh] object-cover"
              />
              {/* Subtle corner framing guide */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-5 sm:inset-8 rounded-2xl border border-white/25"
                style={{
                  boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.22)",
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[10px] font-medium text-white/90 bg-black/55 backdrop-blur-md border border-white/15 whitespace-nowrap"
              >
                Align scoreboard inside the frame
              </span>
              {starting && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 backdrop-blur-xs text-xs text-white gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Starting camera...</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Controls */}
        <div
          className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2.5 flex-wrap border-t"
          style={{ borderColor: "var(--onyx-border)" }}
        >
          {capturedDataUrl ? (
            <>
              <button
                type="button"
                onClick={handleRetake}
                className="onyx-btn-secondary !px-4 !py-2 !text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="onyx-btn-primary !px-5 !py-2.5 !text-xs flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Use &amp; Analyze with AI
                <Check className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSwitchCamera}
                disabled={starting || Boolean(cameraError)}
                className="onyx-btn-secondary !px-3.5 !py-2 !text-xs flex items-center gap-1.5 disabled:opacity-40"
                title="Switch between rear and front camera"
              >
                <SwitchCamera className="w-4 h-4" />
                <span className="hidden sm:inline">Flip Camera</span>
              </button>

              <button
                type="button"
                onClick={handleCaptureFrame}
                disabled={starting || !videoReady || Boolean(cameraError)}
                className="onyx-btn-primary !px-6 !py-2.5 !text-xs flex items-center gap-2 disabled:opacity-40"
              >
                <Camera className="w-4 h-4" />
                Capture Photo
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="onyx-btn-secondary !px-3.5 !py-2 !text-xs"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
