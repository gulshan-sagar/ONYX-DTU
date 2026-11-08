import React from "react";

export type OnyxLogoTheme = "spatial" | "cyber" | "monochrome" | "adaptive";

export interface OnyxMarkProps {
  size?: number;
  theme?: OnyxLogoTheme;
  showAura?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export interface OnyxLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  theme?: OnyxLogoTheme;
  showText?: boolean;
  subtitle?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * EXACT GROUND-TRUTH ONYX LOGO VECTOR CONSTANTS (Normalized to 200x200 Coordinate Space)
 * Derived via sub-pixel contour mapping directly from official ONYX brand reference assets.
 *
 * True Brand Geometry:
 * - Slender, perfectly proportioned circular 'O' (69.7% radius inner aperture, 30.2% wall thickness)
 * - Upper Semicircle: Left-to-top circular arc terminating in an acute top-right horn (182.62, 33.35)
 * - Lower Semicircle: Right-to-bottom circular arc terminating in an acute bottom-left dagger (15.17, 157.84)
 *   and an inner piercing tooth pointing into the central void (95.59, 87.88)
 * - Clean diagonal slash splitting the 'O' into two distinct semicircles along a 36° axis
 */
export const ONYX_PATH_UPPER =
  "M 107.71 32.8 L 115.7 33.08 L 130.57 36.93 L 144.89 45.19 L 152.6 51.8 L 154.26 51.8 L 170.78 40.24 L 182.62 33.35 L 157.84 60.34 L 145.44 76.04 L 144.07 75.21 L 139.66 69.15 L 129.47 60.07 L 121.76 56.21 L 116.25 54.56 L 110.19 53.46 L 100.83 53.46 L 90.36 55.66 L 81 60.07 L 74.94 64.47 L 68.05 71.36 L 61.99 80.72 L 58.69 89.53 L 57.59 95.04 L 57.59 107.71 L 58.14 108.81 L 40.79 123.96 L 39.96 123.13 L 37.21 113.22 L 36.66 94.49 L 38.31 88.43 L 38.31 85.68 L 41.61 76.31 L 46.57 66.95 L 50.98 60.89 L 63.92 47.95 L 71.08 42.99 L 79.9 38.58 L 90.91 34.73 L 99.72 33.08 L 107.71 32.8 Z";

export const ONYX_PATH_LOWER =
  "M 162.79 66.4 L 163.9 66.4 L 168.3 75.76 L 171.61 85.68 L 172.71 91.74 L 173.26 105.51 L 171.61 115.42 L 167.75 126.44 L 160.04 140.21 L 153.98 147.37 L 143.79 156.46 L 130.57 163.62 L 118.45 167.48 L 110.74 168.58 L 94.77 168.03 L 83.2 165.27 L 79.34 163.62 L 71.63 159.76 L 52.08 142.96 L 33.63 145.99 L 15.17 157.84 L 35.28 138.28 L 69.43 107.44 L 85.95 95.87 L 95.59 87.88 L 94.49 90.64 L 80.17 107.71 L 73.84 134.43 L 83.2 142.69 L 90.36 145.99 L 103.03 148.2 L 112.94 147.65 L 122.86 144.89 L 129.47 141.59 L 139.11 133.6 L 147.37 122.03 L 150.68 113.22 L 151.78 107.71 L 151.78 95.04 L 150.68 89.53 L 148.47 84.03 Z";

export const ONYX_PATH_COMBINED = `${ONYX_PATH_UPPER} ${ONYX_PATH_LOWER}`;

export const ONYX_SLASH_AXIS = "M 15.17 157.84 L 182.62 33.35";

/**
 * OnyxMark — Standalone official vector emblem
 * Accurately renders the official ONYX slashed-circle blade geometry:
 * - Slender, elegant circular 'O' body with wide central aperture (Rin/Rout = 69.7%)
 * - Acute sharp top-right outer horn
 * - Acute sharp bottom-left cutting dagger
 * - Precision inner blade tooth penetrating into the central hole
 * - 3D spatial metallic face gradients, specular rim, and chiseled cut-face depth
 */
export function OnyxMark({
  size = 32,
  theme = "spatial",
  showAura = true,
  className = "",
  style = {},
}: OnyxMarkProps) {
  const idPrefix = React.useId().replace(/:/g, "_");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-300 hover:scale-105 select-none ${className}`}
      style={style}
      aria-label="ONYX Logo Mark"
      role="img"
    >
      <defs>
        {/* Spatial 3D Metallic Gradients (Faithful to Reference Image 1) */}
        {theme === "spatial" && (
          <>
            {/* Metallic Lavender/Violet Upper Face Gradient */}
            <linearGradient
              id={`${idPrefix}-face-grad`}
              x1="40"
              y1="20"
              x2="160"
              y2="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="25%" stopColor="#D7CCFF" />
              <stop offset="60%" stopColor="#A997FD" />
              <stop offset="85%" stopColor="#7B61FF" />
              <stop offset="100%" stopColor="#5538EE" />
            </linearGradient>

            {/* Lower Arc Face Gradient (richer shade for 3D realism) */}
            <linearGradient
              id={`${idPrefix}-lower-face-grad`}
              x1="50"
              y1="60"
              x2="170"
              y2="190"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#BCAEFF" />
              <stop offset="35%" stopColor="#8F78FF" />
              <stop offset="75%" stopColor="#6547E6" />
              <stop offset="100%" stopColor="#4225B5" />
            </linearGradient>

            {/* Specular Rim Highlight */}
            <linearGradient
              id={`${idPrefix}-rim-highlight`}
              x1="30"
              y1="20"
              x2="180"
              y2="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#E2DCFF" stopOpacity="0.5" />
              <stop offset="70%" stopColor="#8C74FF" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.8" />
            </linearGradient>

            {/* Ambient Aura Filter */}
            <filter id={`${idPrefix}-ambient-aura`} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="10" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>

            {/* Spatial Depth Shadow */}
            <filter id={`${idPrefix}-depth-shadow`} x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="5" stdDeviation="6" floodColor="#0D0424" floodOpacity="0.65" />
            </filter>
          </>
        )}

        {/* Adaptive Theme Gradients */}
        {theme === "adaptive" && (
          <>
            <linearGradient
              id={`${idPrefix}-adapt-ring`}
              x1="30"
              y1="20"
              x2="170"
              y2="180"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="var(--onyx-mark-ring-start, #FFFFFF)" />
              <stop offset="45%" stopColor="var(--onyx-mark-ring-mid, #A8D1CD)" />
              <stop offset="100%" stopColor="var(--onyx-mark-ring-end, #78AAA4)" />
            </linearGradient>

            <filter id={`${idPrefix}-adapt-shadow`} x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="rgba(23, 35, 43, 0.35)" />
            </filter>
          </>
        )}

        {/* Cyberpunk Neon Red Filter (Faithful to Reference Image 2) */}
        {theme === "cyber" && (
          <filter id={`${idPrefix}-cyber-glow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="blur1" />
            <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* --- Ambient Atmospheric Aura --- */}
      {showAura && theme === "spatial" && (
        <ellipse
          cx="100"
          cy="100"
          rx="86"
          ry="86"
          fill="#7B61FF"
          opacity="0.24"
          filter={`url(#${idPrefix}-ambient-aura)`}
        />
      )}

      {showAura && theme === "cyber" && (
        <g filter={`url(#${idPrefix}-cyber-glow)`}>
          <path d={ONYX_PATH_COMBINED} fill="#FF0033" opacity="0.95" />
        </g>
      )}

      {showAura && theme === "adaptive" && (
        <ellipse cx="100" cy="100" rx="76" ry="76" fill="var(--onyx-accent)" opacity="0.12" />
      )}

      {/* --- Spatial 3D Theme (Exact Image 1 Replica) --- */}
      {theme === "spatial" && (
        <g id="onyx-spatial-mark" filter={`url(#${idPrefix}-depth-shadow)`}>
          {/* Upper Arc Semicircle */}
          <path d={ONYX_PATH_UPPER} fill={`url(#${idPrefix}-face-grad)`} />
          <path
            d={ONYX_PATH_UPPER}
            fill="none"
            stroke={`url(#${idPrefix}-rim-highlight)`}
            strokeWidth="1.1"
            strokeOpacity="0.9"
          />

          {/* Lower Arc Semicircle with Blade & Tooth */}
          <path d={ONYX_PATH_LOWER} fill={`url(#${idPrefix}-lower-face-grad)`} />
          <path
            d={ONYX_PATH_LOWER}
            fill="none"
            stroke={`url(#${idPrefix}-rim-highlight)`}
            strokeWidth="1.0"
            strokeOpacity="0.75"
          />
        </g>
      )}

      {/* --- Cyberpunk Theme (Exact Image 2 Replica) --- */}
      {theme === "cyber" && (
        <g id="onyx-cyber-mark">
          <path d={ONYX_PATH_COMBINED} fill="#FFFFFF" />
        </g>
      )}

      {/* --- Monochrome Theme (Exact Image 3 Silhouette) --- */}
      {theme === "monochrome" && (
        <g id="onyx-monochrome-mark">
          <path d={ONYX_PATH_COMBINED} fill="currentColor" />
        </g>
      )}

      {/* --- Adaptive Theme --- */}
      {theme === "adaptive" && (
        <g id="onyx-adaptive-mark" filter={`url(#${idPrefix}-adapt-shadow)`}>
          <path d={ONYX_PATH_UPPER} fill={`url(#${idPrefix}-adapt-ring)`} />
          <path d={ONYX_PATH_LOWER} fill={`url(#${idPrefix}-adapt-ring)`} />
        </g>
      )}
    </svg>
  );
}

/**
 * OnyxLogo — Full Brand Lockup: Slender 'O' Mark + Typography
 */
export function OnyxLogo({
  size = "md",
  theme = "spatial",
  showText = true,
  subtitle = "ESPORTS OPERATIONS",
  className = "",
  style = {},
}: OnyxLogoProps) {
  const markSize = size === "sm" ? 26 : size === "lg" ? 42 : size === "xl" ? 56 : 32;

  return (
    <div className={`flex items-center gap-3 select-none ${className}`} style={style}>
      <OnyxMark size={markSize} theme={theme} />

      {showText && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span
              className="text-base font-extrabold tracking-wider transition-colors duration-200"
              style={{
                color: "var(--onyx-text-primary, #FFFFFF)",
                fontFamily: "var(--onyx-font-sans), sans-serif",
                letterSpacing: "0.07em",
              }}
            >
              ONYX
            </span>
            <span
              className="text-base font-bold transition-colors duration-200"
              style={{
                color:
                  theme === "spatial"
                    ? "#8C74FF"
                    : theme === "cyber"
                    ? "#FF0033"
                    : "var(--onyx-accent, #78AAA4)",
                fontFamily: "var(--onyx-font-sans), sans-serif",
                letterSpacing: "0.02em",
              }}
            >
              2.0
            </span>
          </div>

          {subtitle && (
            <span
              className="text-[9px] font-bold uppercase tracking-[0.24em] mt-1 transition-colors duration-200"
              style={{
                color: "var(--onyx-text-tertiary, #94A3B8)",
                fontFamily: "var(--onyx-font-sans), sans-serif",
              }}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default OnyxLogo;
