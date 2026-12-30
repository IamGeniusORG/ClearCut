export interface MemeTemplate {
  id: string;
  name: string;
  width: number;
  height: number;
  svg: string;
}

/**
 * 8 locally bundled vector starter templates (zero external URLs — never taints canvas).
 */
export const MEME_TEMPLATES: MemeTemplate[] = [
  {
    id: "classic-dark",
    name: "Classic Dark",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <defs>
        <radialGradient id="g1" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stop-color="#27272a"/>
          <stop offset="100%" stop-color="#09090b"/>
        </radialGradient>
      </defs>
      <rect width="800" height="800" fill="url(#g1)"/>
      <circle cx="400" cy="400" r="190" fill="#18181b" stroke="#3f3f46" stroke-width="6"/>
      <circle cx="335" cy="365" r="18" fill="#fafafa"/>
      <circle cx="465" cy="365" r="18" fill="#fafafa"/>
      <path d="M325 450 Q400 515 475 450" stroke="#34d399" stroke-width="14" stroke-linecap="round" fill="none"/>
    </svg>`,
  },
  {
    id: "classic-light",
    name: "Clean Poster",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect width="800" height="800" fill="#f4f4f5"/>
      <rect x="36" y="36" width="728" height="728" rx="20" fill="#ffffff" stroke="#18181b" stroke-width="8"/>
      <rect x="86" y="160" width="628" height="480" rx="12" fill="#e4e4e7"/>
      <circle cx="400" cy="400" r="110" fill="#d4d4d8"/>
      <path d="M350 420 L400 350 L450 420 Z" fill="#a1a1aa"/>
    </svg>`,
  },
  {
    id: "two-panel-vertical",
    name: "Two-Panel Split",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect width="800" height="394" fill="#1f2937"/>
      <rect y="406" width="800" height="394" fill="#064e3b"/>
      <rect y="394" width="800" height="12" fill="#09090b"/>
      <text x="40" y="64" font-family="sans-serif" font-size="26" font-weight="700" fill="#9ca3af" opacity="0.65">PANEL 1</text>
      <text x="40" y="470" font-family="sans-serif" font-size="26" font-weight="700" fill="#6ee7b7" opacity="0.65">PANEL 2</text>
    </svg>`,
  },
  {
    id: "approval-split",
    name: "Reject / Approve",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect x="0" y="0" width="360" height="394" fill="#7f1d1d"/>
      <rect x="366" y="0" width="434" height="394" fill="#fef3c7"/>
      <rect x="0" y="406" width="360" height="394" fill="#065f46"/>
      <rect x="366" y="406" width="434" height="394" fill="#ecfdf5"/>
      <rect y="394" width="800" height="12" fill="#18181b"/>
      <rect x="360" width="6" height="800" fill="#18181b"/>
      <circle cx="180" cy="197" r="76" fill="#991b1b" stroke="#fecaca" stroke-width="8"/>
      <path d="M148 165 L212 229 M212 165 L148 229" stroke="#fecaca" stroke-width="14" stroke-linecap="round"/>
      <circle cx="180" cy="603" r="76" fill="#047857" stroke="#a7f3d0" stroke-width="8"/>
      <path d="M144 606 L172 634 L220 572" stroke="#a7f3d0" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </svg>`,
  },
  {
    id: "four-panel-grid",
    name: "4-Panel Grid",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect width="800" height="800" fill="#09090b"/>
      <rect x="0" y="0" width="394" height="394" fill="#1e293b"/>
      <rect x="406" y="0" width="394" height="394" fill="#312e81"/>
      <rect x="0" y="406" width="394" height="394" fill="#134e4a"/>
      <rect x="406" y="406" width="394" height="394" fill="#3b0764"/>
      <text x="28" y="48" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff" opacity="0.5">1</text>
      <text x="434" y="48" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff" opacity="0.5">2</text>
      <text x="28" y="454" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff" opacity="0.5">3</text>
      <text x="434" y="454" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff" opacity="0.5">4</text>
    </svg>`,
  },
  {
    id: "header-banner",
    name: "Header Banner",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect width="800" height="220" fill="#ffffff"/>
      <rect y="220" width="800" height="580" fill="#18181b"/>
      <rect y="216" width="800" height="8" fill="#10b981"/>
      <circle cx="400" cy="510" r="145" fill="#27272a" stroke="#3f3f46" stroke-width="5"/>
      <path d="M350 470 L350 495 M450 470 L450 495" stroke="#e4e4e7" stroke-width="14" stroke-linecap="round"/>
      <line x1="345" y1="560" x2="455" y2="560" stroke="#e4e4e7" stroke-width="12" stroke-linecap="round"/>
    </svg>`,
  },
  {
    id: "quote-frame",
    name: "Framed Card",
    width: 800,
    height: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
      <rect width="800" height="800" fill="#09090b"/>
      <rect x="44" y="44" width="712" height="712" rx="28" fill="#111827" stroke="#34d399" stroke-width="6"/>
      <text x="90" y="210" font-family="Georgia,serif" font-size="160" fill="#34d399" opacity="0.45">“</text>
      <text x="640" y="690" font-family="Georgia,serif" font-size="160" fill="#34d399" opacity="0.45">”</text>
    </svg>`,
  },
  {
    id: "breaking-news",
    name: "Breaking Lower-Third",
    width: 960,
    height: 600,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600" viewBox="0 0 960 600">
      <rect width="960" height="600" fill="#0f172a"/>
      <circle cx="840" cy="70" r="14" fill="#ef4444"/>
      <text x="866" y="79" font-family="sans-serif" font-size="24" font-weight="800" fill="#fecaca">LIVE</text>
      <rect y="430" width="960" height="54" fill="#b91c1c"/>
      <text x="36" y="467" font-family="sans-serif" font-size="28" font-weight="900" fill="#ffffff" letter-spacing="2">BREAKING NEWS</text>
      <rect y="484" width="960" height="116" fill="#f8fafc"/>
    </svg>`,
  },
];

export function templateSvgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
