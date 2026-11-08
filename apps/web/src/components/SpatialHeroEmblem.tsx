import React, { useEffect, useState } from "react";
import { OnyxAnimatedLogo } from "./OnyxAnimatedLogo";
import { OnyxLogoTheme } from "./OnyxLogo";

interface SpatialHeroEmblemProps {
  className?: string;
  size?: number;
  theme?: OnyxLogoTheme;
}

/**
 * SpatialHeroEmblem — Sophisticated Floating 3D ONYX Spatial Emblem
 * Features:
 * - Official ONYX vector blade geometry
 * - Continuous smooth levitation & breathing spatial shadow
 * - Subtle cursor parallax tilt
 * - Calming ambient caustic aura
 */
export function SpatialHeroEmblem({
  className = "",
  size = 160,
  theme = "spatial",
}: SpatialHeroEmblemProps) {
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const xNorm = (e.clientX / window.innerWidth - 0.5) * 8;
      const yNorm = (e.clientY / window.innerHeight - 0.5) * 8;
      setMouseOffset({ x: xNorm, y: yNorm });
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <div
      className={`relative flex items-center justify-center select-none pointer-events-none ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
      }}
    >
      {/* 1. Ambient Background Calm Spatial Glow */}
      <div
        className="absolute w-[130%] h-[130%] -top-[15%] -left-[15%] rounded-full opacity-40 pointer-events-none"
        style={{
          background:
            theme === "spatial"
              ? "radial-gradient(circle at 50% 50%, rgba(123, 97, 255, 0.28) 0%, rgba(85, 56, 238, 0.12) 45%, transparent 70%)"
              : "radial-gradient(circle at 50% 50%, rgba(120, 170, 164, 0.22) 0%, rgba(198, 182, 144, 0.10) 45%, transparent 70%)",
          filter: "blur(24px)",
          animation: "onyx-glow-pulse 6s ease-in-out infinite alternate",
        }}
      />

      {/* 2. Interactive 3D Perspective Tilt Container */}
      <div
        className="relative z-10 transition-transform duration-500 ease-out"
        style={{
          transform: `perspective(800px) rotateY(${-10 + mouseOffset.x * 0.25}deg) rotateX(${8 - mouseOffset.y * 0.25}deg)`,
        }}
      >
        <OnyxAnimatedLogo
          size={size}
          variant="floating"
          theme={theme}
          showGroundShadow={true}
        />
      </div>
    </div>
  );
}

export default SpatialHeroEmblem;
