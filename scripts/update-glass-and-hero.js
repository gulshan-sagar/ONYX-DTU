const fs = require('fs');
const path = require('path');

// 1. UPDATE components.css
const compCssPath = path.resolve(__dirname, '../apps/web/src/design-system/components.css');
let compCss = fs.readFileSync(compCssPath, 'utf8');

// A. Replace .onyx-hero-visual-area block
const oldHeroVisual = `/* Hero Background Visual Area (DTU Clock Tower / Arena / Game artwork) */
.onyx-hero-visual-area {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 58%;
  pointer-events: none;
  overflow: hidden;
  border-radius: 0 22px 22px 0;
  z-index: 1;
}
.onyx-hero-visual-area img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: right center;
  filter: none;
  -webkit-filter: none;
  transform: none;
  mask-image: radial-gradient(circle at 75% 50%, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.6) 55%, transparent 88%),
              linear-gradient(to right, transparent 0%, rgba(0, 0, 1) 45%);
  -webkit-mask-image: radial-gradient(circle at 75% 50%, rgba(0, 0, 0, 0.95) 0%, rgba(0, 0, 0, 0.6) 55%, transparent 88%),
                      linear-gradient(to right, transparent 0%, rgba(0, 0, 1) 45%);
  mask-composite: intersect;
  -webkit-mask-composite: source-in;
  transition: opacity 400ms ease;
}
.onyx-hero-visual-area::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, rgba(11, 18, 28, 0.75) 0%, rgba(11, 18, 28, 0.25) 50%, transparent 90%);
  pointer-events: none;
}
[data-appearance="light"] .onyx-hero-visual-area img {
  opacity: 0.92;
}
[data-appearance="light"] .onyx-hero-visual-area::after {
  background: linear-gradient(to right, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.35) 50%, transparent 90%);
}`;

const newHeroVisual = `/* Hero Background Visual Area (DTU Clock Tower / Arena / Game artwork) */
.onyx-hero-visual-area {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
  z-index: 1;
}
.onyx-hero-visual-area img,
.onyx-hero-visual-image {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 72% !important;
  max-width: none !important;
  height: 100% !important;
  object-fit: cover;
  object-position: right center;
  filter: none;
  -webkit-filter: none;
  transform: none;
  /* Seamless multi-stop feathered gradient mask: 0% left boundary, ultra-smooth transition into hero card */
  -webkit-mask-image: linear-gradient(to right, 
    transparent 0%, 
    transparent 15%, 
    rgba(0, 0, 0, 0.05) 25%, 
    rgba(0, 0, 0, 0.20) 40%, 
    rgba(0, 0, 0, 0.55) 65%, 
    rgba(0, 0, 0, 0.88) 85%, 
    rgba(0, 0, 0, 1) 100%) !important;
  mask-image: linear-gradient(to right, 
    transparent 0%, 
    transparent 15%, 
    rgba(0, 0, 0, 0.05) 25%, 
    rgba(0, 0, 0, 0.20) 40%, 
    rgba(0, 0, 0, 0.55) 65%, 
    rgba(0, 0, 0, 0.88) 85%, 
    rgba(0, 0, 0, 1) 100%) !important;
  transition: opacity 400ms ease;
}
.onyx-hero-visual-area::after {
  content: "";
  position: absolute;
  inset: 0;
  background: 
    linear-gradient(to right, 
      rgba(14, 22, 34, 1) 0%, 
      rgba(14, 22, 34, 0.98) 28%, 
      rgba(14, 22, 34, 0.82) 45%, 
      rgba(14, 22, 34, 0.40) 70%, 
      rgba(14, 22, 34, 0.10) 88%, 
      transparent 100%),
    linear-gradient(to top, 
      rgba(11, 18, 28, 0.70) 0%, 
      transparent 40%),
    linear-gradient(to bottom, 
      rgba(11, 18, 28, 0.45) 0%, 
      transparent 30%);
  pointer-events: none;
}
[data-appearance="light"] .onyx-hero-visual-area img,
[data-appearance="light"] .onyx-hero-visual-image {
  opacity: 0.92;
}
[data-appearance="light"] .onyx-hero-visual-area::after {
  background: 
    linear-gradient(to right, 
      rgba(255, 255, 255, 1) 0%, 
      rgba(255, 255, 255, 0.98) 28%, 
      rgba(255, 255, 255, 0.82) 45%, 
      rgba(255, 255, 255, 0.40) 70%, 
      rgba(255, 255, 255, 0.10) 88%, 
      transparent 100%),
    linear-gradient(to top, 
      rgba(245, 248, 252, 0.70) 0%, 
      transparent 40%),
    linear-gradient(to bottom, 
      rgba(245, 248, 252, 0.45) 0%, 
      transparent 30%);
}
@media (max-width: 768px) {
  .onyx-hero-visual-area img,
  .onyx-hero-visual-image {
    width: 100% !important;
    opacity: 0.35;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.4) 40%, black 100%) !important;
    mask-image: linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.4) 40%, black 100%) !important;
  }
  .onyx-hero-visual-area::after {
    background: linear-gradient(to bottom, rgba(14, 22, 34, 0.95) 0%, rgba(14, 22, 34, 0.65) 60%, rgba(14, 22, 34, 0.85) 100%);
  }
}`;

if (!compCss.includes(oldHeroVisual)) {
  console.error("oldHeroVisual not found in components.css");
} else {
  compCss = compCss.replace(oldHeroVisual, newHeroVisual);
  console.log("Updated Hero Visual in components.css");
}

// B. Update .onyx-modal-panel, .onyx-modal
const oldModalBlock = `.onyx-modal-panel,
.onyx-modal {
  width: min(100%, 640px);
  max-height: min(90vh, 800px);
  overflow: auto;
  padding: 28px;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: var(--onyx-radius-2xl) !important;
  background: linear-gradient(165deg, rgba(16, 25, 38, 0.52) 0%, rgba(10, 16, 25, 0.38) 100%) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  color: var(--onyx-text-primary);
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.70),
              0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.18)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.28),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.45) !important;
}
[data-appearance="light"] .onyx-modal-panel,
[data-appearance="light"] .onyx-modal {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.75) 0%, rgba(245, 248, 252, 0.62) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.90) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.22),
              0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

const newModalBlock = `.onyx-modal-panel,
.onyx-modal {
  width: min(100%, 640px);
  max-height: min(90vh, 800px);
  overflow: auto;
  padding: 28px;
  border: 1px solid rgba(255, 255, 255, 0.20) !important;
  border-radius: var(--onyx-radius-2xl) !important;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 60%),
              linear-gradient(165deg, rgba(18, 28, 44, 0.65) 0%, rgba(11, 17, 28, 0.52) 100%) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  color: var(--onyx-text-primary);
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.72),
              0 0 28px -2px var(--theme-glow, rgba(255, 38, 63, 0.22)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.40),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.22),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.48) !important;
}
[data-appearance="light"] .onyx-modal-panel,
[data-appearance="light"] .onyx-modal {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0%, transparent 40%),
              linear-gradient(165deg, rgba(255, 255, 255, 0.80) 0%, rgba(245, 248, 252, 0.68) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.24),
              0 0 28px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.85),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

if (!compCss.includes(oldModalBlock)) {
  console.error("oldModalBlock not found in components.css");
} else {
  compCss = compCss.replace(oldModalBlock, newModalBlock);
  console.log("Updated Modal Block in components.css");
}

// C. Update Floating Menus, popovers, and search dialog
const oldFloatingBlock = `/* === FLOATING MENUS & DIALOGUE POPOVERS (Translucent with 24px Contour Blur) === */
.onyx-floating-menu,
.profile-popover,
.org-popover,
.notification-popover,
.top-popover {
  position: absolute;
  z-index: 100;
  background: linear-gradient(165deg, rgba(18, 26, 40, 0.90) 0%, rgba(12, 18, 28, 0.86) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: 20px !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 60px -10px rgba(0, 0, 0, 0.75),
              0 0 24px var(--theme-glow, rgba(255, 38, 63, 0.18)),
              inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28),
              inset 0 -1.5px 2px rgba(0, 0, 0, 0.45) !important;
  color: var(--onyx-text-primary);
  padding: 12px;
}

[data-appearance="light"] .onyx-floating-menu,
[data-appearance="light"] .profile-popover,
[data-appearance="light"] .org-popover,
[data-appearance="light"] .notification-popover,
[data-appearance="light"] .top-popover {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.94) 0%, rgba(246, 249, 253, 0.90) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.90) !important;
  box-shadow: 0 24px 60px -10px rgba(120, 135, 165, 0.22),
              0 0 24px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 1.5px 2px rgba(255, 255, 255, 1) !important;
}`;

const newFloatingBlock = `/* === FLOATING MENUS & DIALOGUE POPOVERS (Glassmorphism with 24px Contour Blur & Specular Rim Contour Lighting) === */
.onyx-floating-menu,
.profile-popover,
.org-popover,
.notification-popover,
.top-popover,
.onyx-cookie-banner {
  position: absolute;
  z-index: 100;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 60%),
              linear-gradient(165deg, rgba(18, 28, 44, 0.65) 0%, rgba(11, 17, 28, 0.52) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.20) !important;
  border-radius: 20px !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.72),
              0 0 28px -2px var(--theme-glow, rgba(255, 38, 63, 0.22)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.40),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.22),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.48) !important;
  color: var(--onyx-text-primary);
  padding: 12px;
}

[data-appearance="light"] .onyx-floating-menu,
[data-appearance="light"] .profile-popover,
[data-appearance="light"] .org-popover,
[data-appearance="light"] .notification-popover,
[data-appearance="light"] .top-popover,
[data-appearance="light"] .onyx-cookie-banner {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0%, transparent 40%),
              linear-gradient(165deg, rgba(255, 255, 255, 0.80) 0%, rgba(245, 248, 252, 0.68) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.24),
              0 0 28px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.85),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

if (!compCss.includes(oldFloatingBlock)) {
  console.error("oldFloatingBlock not found in components.css");
} else {
  compCss = compCss.replace(oldFloatingBlock, newFloatingBlock);
  console.log("Updated Floating Block in components.css");
}

// D. Update Search dialog panel
const oldSearchBlock = `/* --- Search Dropdown Dialog (Desktop & Mobile with 24px Contour Blur & Liquid Spatial Design) --- */
.onyx-search-dialog-panel,
.onyx-search-popover {
  background: linear-gradient(165deg, rgba(18, 26, 40, 0.90) 0%, rgba(12, 18, 28, 0.86) 100%) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: 20px !important;
  box-shadow: 0 24px 60px -10px rgba(0, 0, 0, 0.75),
              0 0 24px var(--theme-glow, rgba(255, 38, 63, 0.18)),
              inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28),
              inset 0 -1.5px 2px rgba(0, 0, 0, 0.45) !important;
}`;

const newSearchBlock = `/* --- Search Dropdown Dialog (Glassmorphism with 24px Contour Blur & Specular Rim Contour Lighting) --- */
.onyx-search-dialog-panel,
.onyx-search-popover {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 60%),
              linear-gradient(165deg, rgba(18, 28, 44, 0.65) 0%, rgba(11, 17, 28, 0.52) 100%) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  border: 1px solid rgba(255, 255, 255, 0.20) !important;
  border-radius: 20px !important;
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.72),
              0 0 28px -2px var(--theme-glow, rgba(255, 38, 63, 0.22)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.40),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.22),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.48) !important;
}`;

if (!compCss.includes(oldSearchBlock)) {
  console.error("oldSearchBlock not found in components.css");
} else {
  compCss = compCss.replace(oldSearchBlock, newSearchBlock);
  console.log("Updated Search Block in components.css");
}

const oldSearchLightBlock = `[data-appearance="light"] .onyx-search-dialog-panel,
[data-appearance="light"] .onyx-search-popover {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.94) 0%, rgba(246, 249, 253, 0.90) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.90) !important;
  box-shadow: 0 20px 50px -10px rgba(120, 135, 165, 0.20),
              0 0 28px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 1.5px 2px rgba(255, 255, 255, 1) !important;
}`;

const newSearchLightBlock = `[data-appearance="light"] .onyx-search-dialog-panel,
[data-appearance="light"] .onyx-search-popover {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0%, transparent 40%),
              linear-gradient(165deg, rgba(255, 255, 255, 0.80) 0%, rgba(245, 248, 252, 0.68) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.24),
              0 0 28px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.85),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

if (!compCss.includes(oldSearchLightBlock)) {
  console.error("oldSearchLightBlock not found in components.css");
} else {
  compCss = compCss.replace(oldSearchLightBlock, newSearchLightBlock);
  console.log("Updated Search Light Block in components.css");
}

fs.writeFileSync(compCssPath, compCss, 'utf8');

// 2. UPDATE styles.css
const stylesCssPath = path.resolve(__dirname, '../apps/web/src/styles.css');
let stylesCss = fs.readFileSync(stylesCssPath, 'utf8');

const oldStylesFloating = `/* Floating menus */
.floating-menu, .top-popover, .profile-popover, .org-popover, .notification-popover {
  position: absolute; z-index: 100;
  background: linear-gradient(165deg, rgba(18, 26, 40, 0.90) 0%, rgba(12, 18, 28, 0.86) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: 20px;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 60px -10px rgba(0, 0, 0, 0.75),
              0 0 24px var(--theme-glow, rgba(255, 38, 63, 0.18)),
              inset 0 1.5px 1.5px rgba(255, 255, 255, 0.28),
              inset 0 -1.5px 2px rgba(0, 0, 0, 0.45) !important;
  color: var(--onyx-text-primary);
}
[data-appearance="light"] .floating-menu,
[data-appearance="light"] .top-popover,
[data-appearance="light"] .profile-popover,
[data-appearance="light"] .org-popover,
[data-appearance="light"] .notification-popover {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.94) 0%, rgba(246, 249, 253, 0.90) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.90) !important;
  box-shadow: 0 24px 60px -10px rgba(120, 135, 165, 0.22),
              0 0 24px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 1.5px 2px rgba(255, 255, 255, 1) !important;
}`;

const newStylesFloating = `/* Floating menus with 24px Contour Blur & Specular Contour Lighting */
.floating-menu, .top-popover, .profile-popover, .org-popover, .notification-popover, .onyx-cookie-banner {
  position: absolute; z-index: 100;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 60%),
              linear-gradient(165deg, rgba(18, 28, 44, 0.65) 0%, rgba(11, 17, 28, 0.52) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.20) !important;
  border-radius: 20px;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.72),
              0 0 28px -2px var(--theme-glow, rgba(255, 38, 63, 0.22)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.40),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.22),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.48) !important;
  color: var(--onyx-text-primary);
}
[data-appearance="light"] .floating-menu,
[data-appearance="light"] .top-popover,
[data-appearance="light"] .profile-popover,
[data-appearance="light"] .org-popover,
[data-appearance="light"] .notification-popover,
[data-appearance="light"] .onyx-cookie-banner {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0%, transparent 40%),
              linear-gradient(165deg, rgba(255, 255, 255, 0.80) 0%, rgba(245, 248, 252, 0.68) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.24),
              0 0 28px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.85),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

if (!stylesCss.includes(oldStylesFloating)) {
  console.error("oldStylesFloating not found in styles.css");
} else {
  stylesCss = stylesCss.replace(oldStylesFloating, newStylesFloating);
  console.log("Updated Floating Menus in styles.css");
}

const oldStylesModal = `.app-modal {
  width: min(100%, 520px); max-height: min(90vh, 780px); overflow: auto;
  padding: 26px; border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-radius: var(--onyx-radius-2xl) !important;
  background: linear-gradient(165deg, rgba(16, 25, 38, 0.52) 0%, rgba(10, 16, 25, 0.38) 100%) !important;
  color: var(--onyx-text-primary);
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.70),
              0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.18)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.28),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.45) !important;
  animation: onyx-modal-enter var(--onyx-duration-enter) var(--onyx-ease-spring) both;
}
[data-appearance="light"] .app-modal {
  background: linear-gradient(165deg, rgba(255, 255, 255, 0.75) 0%, rgba(245, 248, 252, 0.62) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.90) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.22),
              0 0 32px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

const newStylesModal = `.app-modal {
  width: min(100%, 520px); max-height: min(90vh, 780px); overflow: auto;
  padding: 26px; border: 1px solid rgba(255, 255, 255, 0.20) !important;
  border-radius: var(--onyx-radius-2xl) !important;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.10) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 60%),
              linear-gradient(165deg, rgba(18, 28, 44, 0.65) 0%, rgba(11, 17, 28, 0.52) 100%) !important;
  color: var(--onyx-text-primary);
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -10px rgba(0, 0, 0, 0.72),
              0 0 28px -2px var(--theme-glow, rgba(255, 38, 63, 0.22)),
              inset 0 1.5px 1.5px 0 rgba(255, 255, 255, 0.40),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.22),
              inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.48) !important;
  animation: onyx-modal-enter var(--onyx-duration-enter) var(--onyx-ease-spring) both;
}
[data-appearance="light"] .app-modal {
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45) 0%, transparent 40%),
              linear-gradient(165deg, rgba(255, 255, 255, 0.80) 0%, rgba(245, 248, 252, 0.68) 100%) !important;
  border: 1px solid rgba(255, 255, 255, 0.92) !important;
  backdrop-filter: blur(24px) saturate(190%) !important;
  -webkit-backdrop-filter: blur(24px) saturate(190%) !important;
  box-shadow: 0 24px 64px -12px rgba(120, 135, 165, 0.24),
              0 0 28px var(--theme-glow, rgba(255, 38, 63, 0.12)),
              inset 0 2px 2px 0 rgba(255, 255, 255, 1),
              inset 1px 0 1.5px 0 rgba(255, 255, 255, 0.85),
              inset 0 -2px 3px 0 rgba(140, 155, 185, 0.25) !important;
}`;

if (!stylesCss.includes(oldStylesModal)) {
  console.error("oldStylesModal not found in styles.css");
} else {
  stylesCss = stylesCss.replace(oldStylesModal, newStylesModal);
  console.log("Updated Modal in styles.css");
}

fs.writeFileSync(stylesCssPath, stylesCss, 'utf8');

console.log("All CSS files updated successfully!");
