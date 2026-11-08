import fs from 'fs';
import path from 'path';

const outDir = path.resolve('apps/web/public/assets/games');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function writeSvg(filename, content) {
  fs.writeFileSync(path.join(outDir, filename), content.trim(), 'utf8');
  console.log('Generated:', filename);
}

// 1. FC 26 Hero (Electric cyan stadium floodlights, pitch geometry, UEFA Champions League atmosphere)
writeSvg('fc26-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="stadiumLight" cx="65%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#06b6d4" stop-opacity="0.6"/>
      <stop offset="35%" stop-color="#083344" stop-opacity="0.85"/>
      <stop offset="80%" stop-color="#0B1118" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="pitchFlood" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#042f2e" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="#0891b2" stop-opacity="0.3"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#stadiumLight)"/>
  <path d="M150,450 Q480,-50 800,280 L800,450 Z" fill="url(#pitchFlood)" opacity="0.35"/>
  <circle cx="520" cy="90" r="90" fill="#22d3ee" opacity="0.25"/>
  <circle cx="680" cy="120" r="70" fill="#06b6d4" opacity="0.25"/>
  <path d="M220,450 L580,280 M480,450 L720,290" stroke="rgba(34,211,238,0.22)" stroke-width="2" fill="none"/>
  <g transform="translate(480, 260)" opacity="0.32">
    <text x="0" y="0" font-family="sans-serif" font-weight="900" font-style="italic" font-size="130" fill="#ffffff" letter-spacing="-6">FC26</text>
  </g>
</svg>`);

// 2. Valorant Hero (Radiant strike red, sharp polygon shards, geometric defuse aura)
writeSvg('valorant-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="valGlow" cx="65%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#FF4655" stop-opacity="0.55"/>
      <stop offset="50%" stop-color="#4c0f16" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="shardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FF4655" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#valGlow)"/>
  <polygon points="420,50 680,120 590,320 380,240" fill="url(#shardGrad)"/>
  <polygon points="580,180 780,220 710,410 520,380" fill="#FF4655" opacity="0.18"/>
  <path d="M510,120 L570,250 L610,250 L560,120 Z" fill="#FF4655" opacity="0.75"/>
  <path d="M630,120 L585,225 L615,225 L650,120 Z" fill="#FFFFFF" opacity="0.9"/>
  <line x1="350" y1="320" x2="750" y2="320" stroke="rgba(255,70,85,0.25)" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="460" y="370" font-family="monospace" font-size="14" fill="rgba(255,255,255,0.45)" letter-spacing="4">RADIANT // PROTOCOL 07</text>
</svg>`);

// 3. Counter-Strike 2 Hero (Tactical amber, defuse site atmosphere)
writeSvg('cs2-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="csGlow" cx="70%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#EAB308" stop-opacity="0.5"/>
      <stop offset="45%" stop-color="#422006" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#csGlow)"/>
  <rect x="480" y="180" width="140" height="220" fill="#1c1917" opacity="0.6" rx="4"/>
  <rect x="580" y="220" width="180" height="180" fill="#292524" opacity="0.4" rx="4"/>
  <circle cx="580" cy="240" r="100" stroke="rgba(234,179,8,0.25)" stroke-width="1.5" fill="none"/>
  <circle cx="580" cy="240" r="50" stroke="rgba(234,179,8,0.18)" stroke-width="1" fill="none"/>
  <line x1="480" y1="240" x2="680" y2="240" stroke="rgba(234,179,8,0.2)" stroke-width="1"/>
  <line x1="580" y1="140" x2="580" y2="340" stroke="rgba(234,179,8,0.2)" stroke-width="1"/>
  <text x="530" y="280" font-family="sans-serif" font-weight="900" font-size="120" fill="rgba(255,255,255,0.1)">II</text>
</svg>`);

// 4. BGMI Hero (Battlegrounds Erangel drop zone, military olive/amber)
writeSvg('bgmi-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="bgmiGlow" cx="65%" cy="35%" r="60%">
      <stop offset="0%" stop-color="#84CC16" stop-opacity="0.45"/>
      <stop offset="30%" stop-color="#F5A623" stop-opacity="0.3"/>
      <stop offset="60%" stop-color="#142807" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bgmiGlow)"/>
  <path d="M560,90 Q650,40 740,90 Q650,80 560,90 Z" fill="#F5A623" opacity="0.55"/>
  <line x1="560" y1="90" x2="650" y2="160" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
  <line x1="740" y1="90" x2="650" y2="160" stroke="rgba(255,255,255,0.2)" stroke-width="1"/>
  <rect x="580" y="260" width="80" height="80" fill="#dc2626" opacity="0.85" rx="4"/>
  <rect x="595" y="260" width="50" height="80" fill="#1e3a8a" opacity="0.75"/>
  <path d="M620,260 Q660,180 630,110" stroke="rgba(239,68,68,0.5)" stroke-width="18" stroke-linecap="round" fill="none"/>
  <text x="460" y="390" font-family="sans-serif" font-weight="800" font-size="20" fill="#84CC16" letter-spacing="2">WINNER WINNER CHICKEN DINNER</text>
</svg>`);

// 5. Tekken 7 Hero (Mishima electric amber lightning)
writeSvg('tekken7-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="tkGlow" cx="65%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#F5A623" stop-opacity="0.6"/>
      <stop offset="40%" stop-color="#78350f" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#tkGlow)"/>
  <path d="M580,40 L530,160 L570,170 L510,320 L550,330 L490,440" stroke="#F5A623" stroke-width="3" fill="none"/>
  <path d="M660,80 L620,180 L650,190 L600,310" stroke="#ffffff" stroke-width="1.5" fill="none" opacity="0.8"/>
  <text x="520" y="320" font-family="sans-serif" font-weight="900" font-style="italic" font-size="140" fill="rgba(245,166,35,0.22)">7</text>
</svg>`);

// 6. Rainbow Six Siege Hero (Tactical breach blue, special forces)
writeSvg('r6siege-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="r6Glow" cx="68%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#0284C7" stop-opacity="0.6"/>
      <stop offset="45%" stop-color="#082f49" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#r6Glow)"/>
  <g transform="translate(560, 160)" opacity="0.35">
    <circle cx="60" cy="60" r="70" stroke="#38bdf8" stroke-width="8" fill="none"/>
    <text x="38" y="88" font-family="sans-serif" font-weight="900" font-size="80" fill="#ffffff">6</text>
  </g>
  <circle cx="520" cy="220" r="32" stroke="rgba(56,189,248,0.5)" stroke-width="2" fill="none" stroke-dasharray="8 4"/>
  <line x1="470" y1="220" x2="570" y2="220" stroke="rgba(56,189,248,0.3)" stroke-width="1"/>
  <line x1="520" y1="170" x2="520" y2="270" stroke="rgba(56,189,248,0.3)" stroke-width="1"/>
</svg>`);

// 7. F1 25 Hero (Pirelli crimson racing ribbon, velocity trail)
writeSvg('f125-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="f1Glow" cx="65%" cy="45%" r="60%">
      <stop offset="0%" stop-color="#E11D48" stop-opacity="0.6"/>
      <stop offset="45%" stop-color="#4c0519" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#f1Glow)"/>
  <path d="M380,340 C520,340 580,260 780,220" stroke="#f43f5e" stroke-width="14" fill="none" opacity="0.75"/>
  <path d="M420,360 C560,360 620,290 800,250" stroke="#ffffff" stroke-width="5" fill="none" opacity="0.85"/>
  <polygon points="450,420 500,380 540,380 490,420" fill="#e11d48"/>
  <polygon points="550,420 600,380 640,380 590,420" fill="#ffffff"/>
  <polygon points="650,420 700,380 740,380 690,420" fill="#e11d48"/>
</svg>`);

// 8. Mortal Kombat 1 Hero (Dragon blood crimson, fiery NetherRealm)
writeSvg('mk1-hero.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <radialGradient id="mkGlow" cx="65%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#DC2626" stop-opacity="0.6"/>
      <stop offset="45%" stop-color="#450a0a" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#0B1118" stop-opacity="1"/>
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#mkGlow)"/>
  <circle cx="580" cy="220" r="110" stroke="rgba(220,38,38,0.35)" stroke-width="12" fill="none"/>
  <path d="M520,250 Q580,130 640,240 Q610,180 580,160 Q550,190 520,250 Z" fill="#ef4444" opacity="0.65"/>
  <text x="545" y="270" font-family="serif" font-weight="900" font-size="110" fill="#ffffff" opacity="0.2">I</text>
</svg>`);

console.log('All 8 game hero SVGs generated successfully!');
