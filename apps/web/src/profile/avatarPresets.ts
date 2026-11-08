/**
 * ONYX DTU Esports - Player Profile Avatars & Image Processing Engine
 * Provides custom photo uploading with auto-resizing, plus 6 premium esports preset avatars.
 */

export interface AvatarPreset {
  id: string;
  name: string;
  title: string;
  accentColor: string;
  svgDataUri: string;
}

// 6 Hand-crafted SVG Esports Avatars as inline Data URIs
export const PRESET_AVATARS: AvatarPreset[] = [
  {
    id: "avatar:cyber-ninja",
    name: "Cyber Ninja",
    title: "Stealth Duelist",
    accentColor: "#f43f5e",
    svgDataUri: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23f43f5e"/><stop offset="100%" stop-color="%23881337"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="%230f0d13" stroke="%23f43f5e" stroke-width="3"/><path d="M50 18 L76 34 L76 68 L50 84 L24 68 L24 34 Z" fill="url(%23g1)"/><path d="M30 46 L50 38 L70 46 L50 56 Z" fill="%230f0d13"/><circle cx="42" cy="48" r="4" fill="%23ffffff"/><circle cx="58" cy="48" r="4" fill="%23ffffff"/><circle cx="42" cy="48" r="2" fill="%23f43f5e"/><circle cx="58" cy="48" r="2" fill="%23f43f5e"/><path d="M38 62 L50 72 L62 62" stroke="%23ffffff" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`,
  },
  {
    id: "avatar:mecha-striker",
    name: "Mecha Striker",
    title: "Vanguard Tech",
    accentColor: "#38bdf8",
    svgDataUri: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%2338bdf8"/><stop offset="100%" stop-color="%230369a1"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="%23081018" stroke="%2338bdf8" stroke-width="3"/><rect x="25" y="24" width="50" height="52" rx="14" fill="url(%23g2)"/><rect x="32" y="38" width="36" height="14" rx="4" fill="%23081018"/><rect x="35" y="42" width="30" height="6" rx="2" fill="%2338bdf8"/><line x1="50" y1="12" x2="50" y2="24" stroke="%2338bdf8" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="12" r="3" fill="%23ffffff"/><path d="M38 64 L50 68 L62 64" stroke="%23081018" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  {
    id: "avatar:campus-champion",
    name: "Golden Monarch",
    title: "Campus Champion",
    accentColor: "#fbbf24",
    svgDataUri: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23fbbf24"/><stop offset="100%" stop-color="%23b45309"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="%231a1408" stroke="%23fbbf24" stroke-width="3"/><path d="M26 44 L34 26 L50 36 L66 26 L74 44 Z" fill="url(%23g3)" stroke="%23ffffff" stroke-width="1.5"/><circle cx="34" cy="24" r="3" fill="%23ffffff"/><circle cx="50" cy="34" r="3" fill="%23ffffff"/><circle cx="66" cy="24" r="3" fill="%23ffffff"/><rect x="28" y="48" width="44" height="28" rx="8" fill="%23261e0b"/><rect x="34" y="54" width="32" height="10" rx="3" fill="%23000000"/><circle cx="42" cy="59" r="2.5" fill="%23fbbf24"/><circle cx="58" cy="59" r="2.5" fill="%23fbbf24"/></svg>`,
  },
  {
    id: "avatar:crimson-ronin",
    name: "Crimson Ronin",
    title: "Iron Blade",
    accentColor: "#ef4444",
    svgDataUri: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23ef4444"/><stop offset="100%" stop-color="%23991b1b"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="%23160a0a" stroke="%23ef4444" stroke-width="3"/><path d="M22 38 Q50 14 78 38 L72 74 Q50 86 28 74 Z" fill="url(%23g4)"/><path d="M32 46 L44 50 L32 54 Z" fill="%23ffffff"/><path d="M68 46 L56 50 L68 54 Z" fill="%23ffffff"/><rect x="42" y="62" width="16" height="4" rx="2" fill="%23ffffff"/><line x1="50" y1="20" x2="50" y2="34" stroke="%23ffffff" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  {
    id: "avatar:tactical-operator",
    name: "Tactical Ghost",
    title: "Elite Operator",
    accentColor: "#10b981",
    svgDataUri: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g5" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%2310b981"/><stop offset="100%" stop-color="%23064e3b"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="%2306140e" stroke="%2310b981" stroke-width="3"/><path d="M26 32 Q50 20 74 32 L74 64 Q50 84 26 64 Z" fill="url(%23g5)"/><rect x="32" y="42" width="36" height="14" rx="7" fill="%2306140e" stroke="%2310b981" stroke-width="2"/><circle cx="42" cy="49" r="3" fill="%2334d399"/><circle cx="58" cy="49" r="3" fill="%2334d399"/><path d="M40 68 L50 64 L60 68" stroke="%2334d399" stroke-width="2" stroke-linecap="round"/></svg>`,
  },
  {
    id: "avatar:synthwave-pilot",
    name: "Cosmic Ace",
    title: "Synthwave Pilot",
    accentColor: "#a855f7",
    svgDataUri: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g6" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23c084fc"/><stop offset="100%" stop-color="%236b21a8"/></linearGradient></defs><circle cx="50" cy="50" r="48" fill="%2313091c" stroke="%23a855f7" stroke-width="3"/><circle cx="50" cy="52" r="30" fill="url(%23g6)"/><path d="M30 46 Q50 36 70 46 Q70 66 50 66 Q30 66 30 46 Z" fill="%2313091c"/><path d="M34 46 Q50 40 66 46" stroke="%23f43f5e" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="42" cy="54" r="2.5" fill="%2338bdf8"/><circle cx="58" cy="54" r="2.5" fill="%2338bdf8"/></svg>`,
  },
];

/**
 * Resolves any avatar string (preset ID, data URL, or HTTP URL) to a renderable image source.
 */
export function resolveAvatarSrc(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  const trimmed = avatarUrl.trim();
  if (trimmed.startsWith("avatar:")) {
    const found = PRESET_AVATARS.find((p) => p.id === trimmed);
    if (found) return found.svgDataUri;
  }
  return trimmed;
}

/**
 * Client-side high performance image compressor.
 * Downsamples user uploaded photos to max 256x256 WebP/JPEG for instant snappy saves.
 */
export function compressUserImage(file: File, maxDimension: number = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (PNG, JPG, or WebP)."));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Failed to process image canvas."));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        // Export as WebP or standard JPEG with 0.85 quality (~20-40KB)
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        resolve(dataUrl);
      };

      img.onerror = () => reject(new Error("Failed to read image file."));
      img.src = e.target?.result as string;
    };

    reader.onerror = () => reject(new Error("Failed to load file."));
    reader.readAsDataURL(file);
  });
}
