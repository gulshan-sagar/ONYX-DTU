import { useId } from "react";
import {
  OnyxMark,
  OnyxLogoTheme,
  ONYX_PATH_UPPER,
  ONYX_PATH_LOWER,
  ONYX_SLASH_AXIS,
} from "./OnyxLogo";

export type OnyxAnimationVariant = "floating" | "loading" | "pulse" | "glitch" | "spin";

export interface OnyxAnimatedLogoProps {
  /** Size in pixels (default: 80) */
  size?: number;
  /** Animation preset variant */
  variant?: OnyxAnimationVariant;
  /** Sub-mode for loading variant: 'spin' | 'energy-slash' | 'orbit' */
  loadingMode?: "spin" | "energy-slash" | "orbit";
  /** Visual color theme: 'spatial' (purple 3D) | 'cyber' (neon red) | 'monochrome' | 'adaptive' */
  theme?: OnyxLogoTheme;
  /** Optional loading label or caption shown underneath */
  label?: string;
  /** Speed multiplier (default: 1.0) */
  speed?: number;
  /** Whether to show ground levitation shadow (for floating variant) */
  showGroundShadow?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * OnyxAnimatedLogo — High-Performance Official Animated ONYX Logo Component
 *
 * Implements hardware-accelerated CSS animations directly on the official slender-wall ONYX vector mark:
 * - `floating`: Continuous smooth levitation up and down with breathing shadow & metallic sheen
 * - `loading`: High-tech orbital spinner / energetic laser slash traveling down the diagonal blade
 * - `pulse`: Heartbeat breathing aura for live tournament / online status indicators
 * - `glitch`: Cyberpunk shear displacement along the diagonal cut axis
 * - `spin`: Smooth continuous gyroscopic rotation
 *
 * Zero external animation libraries required — 100% native React 19 + SVG + CSS keyframes.
 */
export function OnyxAnimatedLogo({
  size = 80,
  variant = "floating",
  loadingMode = "energy-slash",
  theme = "spatial",
  label,
  speed = 1.0,
  showGroundShadow = true,
  className = "",
  style = {},
}: OnyxAnimatedLogoProps) {
  const idPrefix = useId().replace(/:/g, "_");

  // Dynamic animation durations based on speed multiplier
  const floatDuration = (3.8 / speed).toFixed(2);
  const spinDuration = (2.2 / speed).toFixed(2);
  const pulseDuration = (1.8 / speed).toFixed(2);
  const laserDuration = (1.6 / speed).toFixed(2);
  const glitchDuration = (3.0 / speed).toFixed(2);

  return (
    <div
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
      style={style}
    >
      <style>{`
        /* --- 1. CONTINUOUS FLOATING ANIMATION --- */
        @keyframes onyxFloatKeyframe_${idPrefix} {
          0%, 100% {
            transform: translate3d(0, 0px, 0) rotate(0deg);
          }
          50% {
            transform: translate3d(0, -11px, 0) rotate(-1.5deg);
          }
        }

        @keyframes onyxShadowKeyframe_${idPrefix} {
          0%, 100% {
            transform: scale(1);
            opacity: 0.35;
          }
          50% {
            transform: scale(0.78);
            opacity: 0.14;
          }
        }

        /* --- 2. LOADING SPINNER / ENERGY SLASH --- */
        @keyframes onyxSpinKeyframe_${idPrefix} {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        @keyframes onyxLaserSlash_${idPrefix} {
          0% {
            stroke-dashoffset: 220;
            opacity: 0;
          }
          20% {
            opacity: 1;
          }
          75% {
            opacity: 1;
          }
          100% {
            stroke-dashoffset: -220;
            opacity: 0;
          }
        }

        /* --- 2.5 HEARTBEAT / CARDIAC PULSE MOTION --- */
        @keyframes onyxHeartbeatMotion_${idPrefix} {
          0% {
            transform: scale(1);
            filter: drop-shadow(0 0 12px rgba(123, 97, 255, 0.35));
          }
          12% {
            transform: scale(1.15);
            filter: drop-shadow(0 0 28px rgba(123, 97, 255, 0.85)) drop-shadow(0 0 40px rgba(168, 85, 247, 0.55));
          }
          24% {
            transform: scale(1.03);
            filter: drop-shadow(0 0 16px rgba(123, 97, 255, 0.45));
          }
          38% {
            transform: scale(1.22);
            filter: drop-shadow(0 0 38px rgba(123, 97, 255, 1)) drop-shadow(0 0 54px rgba(168, 85, 247, 0.75));
          }
          65% {
            transform: scale(1);
            filter: drop-shadow(0 0 12px rgba(123, 97, 255, 0.35));
          }
          100% {
            transform: scale(1);
            filter: drop-shadow(0 0 12px rgba(123, 97, 255, 0.35));
          }
        }

        @keyframes onyxHeartbeatAura_${idPrefix} {
          0% {
            transform: scale(0.85);
            opacity: 0.25;
          }
          12% {
            transform: scale(1.25);
            opacity: 0.75;
          }
          24% {
            transform: scale(0.98);
            opacity: 0.35;
          }
          38% {
            transform: scale(1.4);
            opacity: 0.95;
          }
          65% {
            transform: scale(0.85);
            opacity: 0.25;
          }
          100% {
            transform: scale(0.85);
            opacity: 0.25;
          }
        }

        @keyframes onyxHeartbeatRipple1_${idPrefix} {
          0% {
            transform: scale(0.7);
            opacity: 0.95;
            border-width: 2px;
          }
          45% {
            opacity: 0.6;
          }
          100% {
            transform: scale(2.5);
            opacity: 0;
            border-width: 0.5px;
          }
        }

        @keyframes onyxHeartbeatRipple2_${idPrefix} {
          0%, 22% {
            transform: scale(0.7);
            opacity: 0;
          }
          38% {
            transform: scale(0.85);
            opacity: 0.9;
            border-width: 2px;
          }
          100% {
            transform: scale(2.9);
            opacity: 0;
            border-width: 0.5px;
          }
        }

        @keyframes onyxPulseGlow_${idPrefix} {
          0%, 100% {
            opacity: 0.25;
            transform: scale(0.96);
          }
          50% {
            opacity: 0.85;
            transform: scale(1.06);
          }
        }

        /* --- 3. CYBERPUNK GLITCH ALONG CUT AXIS --- */
        @keyframes onyxCutShear_${idPrefix} {
          0%, 88%, 100% {
            transform: translate3d(0, 0, 0);
          }
          89% {
            transform: translate3d(2.4px, -1.8px, 0);
          }
          91% {
            transform: translate3d(-2.4px, 1.8px, 0);
          }
          93% {
            transform: translate3d(1.2px, -0.9px, 0);
          }
          95% {
            transform: translate3d(0, 0, 0);
          }
        }

        .onyx-anim-floating-${idPrefix} {
          animation: onyxFloatKeyframe_${idPrefix} ${floatDuration}s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
          transform-origin: center center;
          will-change: transform;
        }

        .onyx-anim-shadow-${idPrefix} {
          animation: onyxShadowKeyframe_${idPrefix} ${floatDuration}s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
          transform-origin: center center;
          will-change: transform, opacity;
        }

        .onyx-anim-spin-${idPrefix} {
          animation: onyxSpinKeyframe_${idPrefix} ${spinDuration}s linear infinite;
          transform-origin: center center;
          will-change: transform;
        }

        .onyx-anim-pulse-${idPrefix} {
          animation: onyxPulseGlow_${idPrefix} ${pulseDuration}s ease-in-out infinite;
          transform-origin: center center;
          will-change: transform, opacity;
        }

        .onyx-anim-heartbeat-${idPrefix} {
          animation: onyxHeartbeatMotion_${idPrefix} ${pulseDuration}s cubic-bezier(0.21, 0.61, 0.35, 1) infinite;
          transform-origin: center center;
          will-change: transform, filter;
        }

        .onyx-heartbeat-aura-${idPrefix} {
          animation: onyxHeartbeatAura_${idPrefix} ${pulseDuration}s cubic-bezier(0.21, 0.61, 0.35, 1) infinite;
          transform-origin: center center;
          will-change: transform, opacity;
        }

        .onyx-heartbeat-ripple1-${idPrefix} {
          border-style: solid;
          animation: onyxHeartbeatRipple1_${idPrefix} ${pulseDuration}s cubic-bezier(0.1, 0.8, 0.2, 1) infinite;
          transform-origin: center center;
          will-change: transform, opacity;
        }

        .onyx-heartbeat-ripple2-${idPrefix} {
          border-style: solid;
          animation: onyxHeartbeatRipple2_${idPrefix} ${pulseDuration}s cubic-bezier(0.1, 0.8, 0.2, 1) infinite;
          transform-origin: center center;
          will-change: transform, opacity;
        }

        .onyx-laser-beam-${idPrefix} {
          stroke-dasharray: 80 80;
          animation: onyxLaserSlash_${idPrefix} ${laserDuration}s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        .onyx-anim-glitch-upper-${idPrefix} {
          animation: onyxCutShear_${idPrefix} ${glitchDuration}s ease-in-out infinite;
          will-change: transform;
        }

        .onyx-anim-glitch-lower-${idPrefix} {
          animation: onyxCutShear_${idPrefix} ${glitchDuration}s ease-in-out infinite reverse;
          will-change: transform;
        }

        @media (prefers-reduced-motion: reduce) {
          .onyx-anim-floating-${idPrefix},
          .onyx-anim-spin-${idPrefix},
          .onyx-anim-pulse-${idPrefix},
          .onyx-anim-heartbeat-${idPrefix},
          .onyx-heartbeat-aura-${idPrefix},
          .onyx-heartbeat-ripple1-${idPrefix},
          .onyx-heartbeat-ripple2-${idPrefix},
          .onyx-laser-beam-${idPrefix},
          .onyx-anim-glitch-upper-${idPrefix},
          .onyx-anim-glitch-lower-${idPrefix} {
            animation: none !important;
          }
        }
      `}</style>

      {/* Main Container */}
      <div className="relative flex items-center justify-center">
        {/* VARIANT: FLOATING (Continuous Up & Down Levitation) */}
        {variant === "floating" && (
          <div className="relative flex flex-col items-center">
            {/* The Floating Slender Mark */}
            <div className={`onyx-anim-floating-${idPrefix}`}>
              <OnyxMark size={size} theme={theme} showAura={true} />
            </div>

            {/* Breathing Ground Levitation Shadow */}
            {showGroundShadow && (
              <div
                className={`onyx-anim-shadow-${idPrefix} pointer-events-none mt-1`}
                style={{
                  width: `${size * 0.75}px`,
                  height: `${size * 0.12}px`,
                  background:
                    theme === "spatial"
                      ? "radial-gradient(ellipse at center, rgba(123, 97, 255, 0.4) 0%, rgba(20, 8, 58, 0.6) 45%, transparent 75%)"
                      : theme === "cyber"
                      ? "radial-gradient(ellipse at center, rgba(255, 0, 51, 0.5) 0%, transparent 70%)"
                      : "radial-gradient(ellipse at center, rgba(0, 0, 0, 0.4) 0%, transparent 70%)",
                  filter: "blur(4px)",
                  borderRadius: "9999px",
                }}
              />
            )}
          </div>
        )}

        {/* VARIANT: LOADING (Spinner / Energy Slash / Orbit) */}
        {variant === "loading" && (
          <div className="relative flex items-center justify-center">
            {/* Ambient Breathing Energy Aura */}
            <div
              className={`absolute inset-0 rounded-full onyx-anim-pulse-${idPrefix} pointer-events-none`}
              style={{
                background:
                  theme === "spatial"
                    ? "radial-gradient(circle, rgba(123, 97, 255, 0.35) 0%, transparent 70%)"
                    : theme === "cyber"
                    ? "radial-gradient(circle, rgba(255, 0, 51, 0.45) 0%, transparent 70%)"
                    : "radial-gradient(circle, rgba(255, 255, 255, 0.2) 0%, transparent 70%)",
                filter: "blur(12px)",
              }}
            />

            {/* Mode: Energy Slash */}
            {loadingMode === "energy-slash" && (
              <div className="relative flex items-center justify-center">
                <OnyxMark size={size} theme={theme} showAura={false} />

                {/* Laser slash beam directly overlaid on the cut axis */}
                <svg
                  width={size}
                  height={size}
                  viewBox="0 0 200 200"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="absolute inset-0 pointer-events-none"
                >
                  <defs>
                    <linearGradient id={`${idPrefix}-laser`} x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#A78BFA" stopOpacity="0" />
                      <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
                      <stop offset="100%" stopColor="#60A5FA" stopOpacity="0" />
                    </linearGradient>
                    <filter id={`${idPrefix}-beam-glow`} x="-20%" y="-20%" width="140%" height="140%">
                      <feGaussianBlur stdDeviation="3.5" result="blur" />
                      <feMerge>
                        <feMergeNode in="blur" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Laser Beam traversing down the slash line */}
                  <g filter={`url(#${idPrefix}-beam-glow)`}>
                    <path
                      className={`onyx-laser-beam-${idPrefix}`}
                      d={ONYX_SLASH_AXIS}
                      fill="none"
                      stroke={`url(#${idPrefix}-laser)`}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </g>
                </svg>
              </div>
            )}

            {/* Mode: Spin */}
            {loadingMode === "spin" && (
              <svg
                width={size}
                height={size}
                viewBox="0 0 200 200"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="select-none"
              >
                <defs>
                  <linearGradient id={`${idPrefix}-laser`} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#A78BFA" stopOpacity="0" />
                    <stop offset="50%" stopColor="#FFFFFF" stopOpacity="1" />
                    <stop offset="100%" stopColor="#60A5FA" stopOpacity="0" />
                  </linearGradient>

                  <linearGradient
                    id={`${idPrefix}-load-upper`}
                    x1="40"
                    y1="20"
                    x2="160"
                    y2="140"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="30%" stopColor="#D7CCFF" />
                    <stop offset="70%" stopColor="#A997FD" />
                    <stop offset="100%" stopColor="#7C3AED" />
                  </linearGradient>

                  <linearGradient
                    id={`${idPrefix}-load-lower`}
                    x1="60"
                    y1="80"
                    x2="180"
                    y2="180"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#8B5CF6" />
                    <stop offset="50%" stopColor="#6D28D9" />
                    <stop offset="100%" stopColor="#3B0764" />
                  </linearGradient>
                </defs>

                <g className={`onyx-anim-spin-${idPrefix}`}>
                  {/* Upper Semicircle */}
                  <path d={ONYX_PATH_UPPER} fill={`url(#${idPrefix}-load-upper)`} />
                  <path d={ONYX_PATH_UPPER} fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity="0.8" />

                  {/* Lower Semicircle */}
                  <path d={ONYX_PATH_LOWER} fill={`url(#${idPrefix}-load-lower)`} />
                  <path d={ONYX_PATH_LOWER} fill="none" stroke="#A78BFA" strokeWidth="1.0" strokeOpacity="0.6" />

                  {/* Laser Energy Slash sweeping along the blade */}
                  <path d={ONYX_SLASH_AXIS} fill="none" stroke="#4C1D95" strokeWidth="2.5" strokeLinecap="round" />
                  <path
                    className={`onyx-laser-beam-${idPrefix}`}
                    d={ONYX_SLASH_AXIS}
                    fill="none"
                    stroke={`url(#${idPrefix}-laser)`}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </g>
              </svg>
            )}

            {/* Mode: Orbit */}
            {loadingMode === "orbit" && (
              <div className={`onyx-anim-spin-${idPrefix} onyx-anim-pulse-${idPrefix}`}>
                <OnyxMark size={size} theme={theme} showAura={true} />
              </div>
            )}
          </div>
        )}

        {/* VARIANT: PULSE (Cardiac Heartbeat with Expanding Shockwave Rings) */}
        {variant === "pulse" && (
          <div className="relative flex items-center justify-center">
            {/* Concentric Heartbeat Shockwave Rings */}
            <div
              className={`absolute rounded-full pointer-events-none onyx-heartbeat-ripple1-${idPrefix}`}
              style={{
                width: `${size * 0.94}px`,
                height: `${size * 0.94}px`,
                borderColor: theme === "cyber" ? "#FF0033" : "#8C74FF",
                boxShadow:
                  theme === "cyber"
                    ? "0 0 16px rgba(255, 0, 51, 0.45)"
                    : "0 0 16px rgba(140, 116, 255, 0.4)",
              }}
            />
            <div
              className={`absolute rounded-full pointer-events-none onyx-heartbeat-ripple2-${idPrefix}`}
              style={{
                width: `${size * 0.94}px`,
                height: `${size * 0.94}px`,
                borderColor: theme === "cyber" ? "#FF263F" : "#C4B5FD",
                boxShadow:
                  theme === "cyber"
                    ? "0 0 20px rgba(255, 38, 63, 0.35)"
                    : "0 0 20px rgba(196, 181, 253, 0.35)",
              }}
            />

            {/* Ambient Heartbeat Caustic Aura Glow */}
            <div
              className={`absolute rounded-full pointer-events-none onyx-heartbeat-aura-${idPrefix}`}
              style={{
                width: `${size * 1.45}px`,
                height: `${size * 1.45}px`,
                background:
                  theme === "cyber"
                    ? "radial-gradient(circle, rgba(255, 0, 51, 0.55) 0%, rgba(255, 38, 63, 0.2) 45%, transparent 70%)"
                    : "radial-gradient(circle, rgba(123, 97, 255, 0.5) 0%, rgba(168, 85, 247, 0.25) 45%, transparent 70%)",
                filter: "blur(18px)",
              }}
            />

            {/* Heartbeat Slashed-Blade Vector Mark */}
            <div className={`relative z-10 onyx-anim-heartbeat-${idPrefix}`}>
              <OnyxMark size={size} theme={theme} showAura={true} />
            </div>
          </div>
        )}

        {/* VARIANT: GLITCH (Cyberpunk Micro-Shear) */}
        {variant === "glitch" && (
          <div className="relative">
            <svg
              width={size}
              height={size}
              viewBox="0 0 200 200"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <filter id={`${idPrefix}-glitch-glow`} x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#7B61FF" floodOpacity="0.5" />
                </filter>
              </defs>
              <g className={`onyx-anim-glitch-upper-${idPrefix}`} filter={`url(#${idPrefix}-glitch-glow)`}>
                <path d={ONYX_PATH_UPPER} fill="#FFFFFF" />
              </g>
              <g className={`onyx-anim-glitch-lower-${idPrefix}`} filter={`url(#${idPrefix}-glitch-glow)`}>
                <path d={ONYX_PATH_LOWER} fill="#8C74FF" />
              </g>
            </svg>
          </div>
        )}

        {/* VARIANT: SPIN (Smooth Continuous Gyro) */}
        {variant === "spin" && (
          <div className={`onyx-anim-spin-${idPrefix}`}>
            <OnyxMark size={size} theme={theme} showAura={false} />
          </div>
        )}
      </div>

      {/* Optional Loading / Status Label */}
      {label && (
        <span
          className="mt-3 text-xs font-bold tracking-widest uppercase transition-colors"
          style={{
            color: "var(--onyx-text-secondary, #94A3B8)",
            letterSpacing: "0.20em",
          }}
        >
          {label}
        </span>
      )}
    </div>
  );
}

export default OnyxAnimatedLogo;
