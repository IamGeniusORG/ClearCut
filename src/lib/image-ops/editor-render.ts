export interface EditorAdjustments {
  brightness: number; // 50..150 (100 = normal)
  contrast: number; // 50..150 (100 = normal)
  saturation: number; // 0..200 (100 = normal)
  warmth: number; // -50..50 (0 = normal)
  blur: number; // 0..20 px
  grayscale: number; // 0..100
  sepia: number; // 0..100
  vignette: number; // 0..100
}

export type EditorFrameStyle = "none" | "solid" | "rounded" | "polaroid";

export interface EditorFrame {
  style: EditorFrameStyle;
  color: string;
  size: number; // 0..80 (%-scaled or px relative to short edge)
  caption: string;
}

export interface EditorTextOverlay {
  id: string;
  text: string;
  xPct: number; // 0..100 relative to output canvas
  yPct: number; // 0..100 relative to output canvas
  fontSizePct: number; // relative to min(w,h)
  color: string;
  fontFamily: "sans" | "serif" | "mono";
  bold: boolean;
}

export type EditorShapeKind = "rect" | "circle" | "arrow" | "star";

export interface EditorShapeOverlay {
  id: string;
  kind: EditorShapeKind;
  xPct: number; // center x 0..100
  yPct: number; // center y 0..100
  sizePct: number; // width/height relative to min(w,h)
  color: string;
  strokeWidth: number;
}

export interface EditorState {
  adjustments: EditorAdjustments;
  frame: EditorFrame;
  texts: EditorTextOverlay[];
  shapes: EditorShapeOverlay[];
}

export const DEFAULT_ADJUSTMENTS: EditorAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  blur: 0,
  grayscale: 0,
  sepia: 0,
  vignette: 0,
};

export const DEFAULT_EDITOR_STATE: EditorState = {
  adjustments: { ...DEFAULT_ADJUSTMENTS },
  frame: {
    style: "none",
    color: "#ffffff",
    size: 4,
    caption: "",
  },
  texts: [],
  shapes: [],
};

export const FILTER_PRESETS: Array<{
  id: string;
  label: string;
  adjustments: EditorAdjustments;
}> = [
  { id: "original", label: "Original", adjustments: { ...DEFAULT_ADJUSTMENTS } },
  {
    id: "crisp",
    label: "Crisp",
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 104, contrast: 118, saturation: 112 },
  },
  {
    id: "warm-film",
    label: "Warm Film",
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 104, contrast: 108, warmth: 24, sepia: 14, vignette: 20 },
  },
  {
    id: "cool-fade",
    label: "Cool Fade",
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 103, contrast: 92, saturation: 85, warmth: -22 },
  },
  {
    id: "noir",
    label: "Noir",
    adjustments: { ...DEFAULT_ADJUSTMENTS, contrast: 128, grayscale: 100, vignette: 35 },
  },
  {
    id: "vintage",
    label: "Vintage",
    adjustments: { ...DEFAULT_ADJUSTMENTS, brightness: 102, contrast: 96, saturation: 78, sepia: 45, warmth: 18, vignette: 30 },
  },
];

export function computeOutputDimensionsForFrame(
  natW: number,
  natH: number,
  frame: EditorFrame
): { outW: number; outH: number; pad: number; bottomExtra: number } {
  if (frame.style === "none") {
    return { outW: natW, outH: natH, pad: 0, bottomExtra: 0 };
  }
  const shortEdge = Math.min(natW, natH);
  const pad = Math.max(8, Math.round((shortEdge * Math.max(1, frame.size)) / 100));
  const bottomExtra = frame.style === "polaroid" ? Math.round(shortEdge * 0.16) : 0;
  return {
    outW: natW + pad * 2,
    outH: natH + pad * 2 + bottomExtra,
    pad,
    bottomExtra,
  };
}

function resolveFontStack(family: EditorTextOverlay["fontFamily"]): string {
  switch (family) {
    case "serif":
      return 'Georgia, "Times New Roman", serif';
    case "mono":
      return '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    case "sans":
    default:
      return 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/**
 * Renders the full Photo Editor state onto `canvas` at full logical resolution.
 */
export function renderEditorToCanvas(
  canvas: HTMLCanvasElement,
  img: CanvasImageSource,
  natW: number,
  natH: number,
  state: EditorState,
  targetScale = 1
): { width: number; height: number } {
  const { outW, outH, pad, bottomExtra } = computeOutputDimensionsForFrame(
    natW,
    natH,
    state.frame
  );

  const canvasW = Math.max(1, Math.round(outW * targetScale));
  const canvasH = Math.max(1, Math.round(outH * targetScale));
  canvas.width = canvasW;
  canvas.height = canvasH;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.save();
  ctx.scale(targetScale, targetScale);

  // Frame backdrop
  if (state.frame.style !== "none") {
    ctx.fillStyle = state.frame.color || "#ffffff";
    ctx.fillRect(0, 0, outW, outH);
  }

  // Image clip region (rounded matte clips corners)
  ctx.save();
  if (state.frame.style === "rounded") {
    const radius = Math.round(Math.min(natW, natH) * 0.06);
    drawRoundedRectPath(ctx, pad, pad, natW, natH, radius);
    ctx.clip();
  }

  const adj = state.adjustments;
  ctx.filter = [
    `brightness(${adj.brightness}%)`,
    `contrast(${adj.contrast}%)`,
    `saturate(${adj.saturation}%)`,
    `grayscale(${adj.grayscale}%)`,
    `sepia(${adj.sepia}%)`,
    adj.blur > 0 ? `blur(${adj.blur}px)` : "",
  ]
    .filter(Boolean)
    .join(" ");

  ctx.drawImage(img, pad, pad, natW, natH);
  ctx.filter = "none";

  // Warmth overlay (warm amber or cool blue tint)
  if (adj.warmth !== 0) {
    const alpha = Math.min(0.28, (Math.abs(adj.warmth) / 50) * 0.22);
    ctx.fillStyle =
      adj.warmth > 0
        ? `rgba(255, 165, 64, ${alpha})`
        : `rgba(64, 156, 255, ${alpha})`;
    ctx.fillRect(pad, pad, natW, natH);
  }

  // Vignette radial gradient
  if (adj.vignette > 0) {
    const cx = pad + natW / 2;
    const cy = pad + natH / 2;
    const rInner = Math.min(natW, natH) * 0.32;
    const rOuter = Math.hypot(natW, natH) * 0.56;
    const grad = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100) * 0.78})`);
    ctx.fillStyle = grad;
    ctx.fillRect(pad, pad, natW, natH);
  }

  ctx.restore();

  // Polaroid bottom caption
  if (state.frame.style === "polaroid" && state.frame.caption.trim()) {
    const fontSize = Math.max(18, Math.round(bottomExtra * 0.34));
    ctx.fillStyle = "#18181b";
    ctx.font = `600 ${fontSize}px ${resolveFontStack("serif")}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      state.frame.caption.trim(),
      outW / 2,
      pad + natH + (pad + bottomExtra) / 2
    );
  }

  // Vector shapes
  const refEdge = Math.min(outW, outH);
  for (const shape of state.shapes) {
    const cx = (shape.xPct / 100) * outW;
    const cy = (shape.yPct / 100) * outH;
    const size = Math.max(16, (shape.sizePct / 100) * refEdge);
    const stroke = Math.max(2, (shape.strokeWidth / 100) * refEdge * 0.5);

    ctx.save();
    ctx.strokeStyle = shape.color;
    ctx.fillStyle = shape.color;
    ctx.lineWidth = stroke;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    switch (shape.kind) {
      case "rect":
        ctx.strokeRect(cx - size / 2, cy - size * 0.36, size, size * 0.72);
        break;
      case "circle":
        ctx.beginPath();
        ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case "arrow": {
        const x0 = cx - size / 2;
        const x1 = cx + size / 2;
        ctx.beginPath();
        ctx.moveTo(x0, cy);
        ctx.lineTo(x1, cy);
        ctx.moveTo(x1 - size * 0.25, cy - size * 0.22);
        ctx.lineTo(x1, cy);
        ctx.lineTo(x1 - size * 0.25, cy + size * 0.22);
        ctx.stroke();
        break;
      }
      case "star":
        drawStar(ctx, cx, cy, size / 2, size * 0.22);
        ctx.fill();
        break;
    }
    ctx.restore();
  }

  // Text overlays
  for (const item of state.texts) {
    if (!item.text.trim()) continue;
    const x = (item.xPct / 100) * outW;
    const y = (item.yPct / 100) * outH;
    const fontSize = Math.max(14, Math.round((item.fontSizePct / 100) * refEdge));
    ctx.save();
    ctx.font = `${item.bold ? 700 : 500} ${fontSize}px ${resolveFontStack(item.fontFamily)}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = item.color;
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = Math.max(2, fontSize * 0.14);
    ctx.fillText(item.text, x, y);
    ctx.restore();
  }

  ctx.restore();
  return { width: canvasW, height: canvasH };
}

export function cloneEditorState(state: EditorState): EditorState {
  return {
    adjustments: { ...state.adjustments },
    frame: { ...state.frame },
    texts: state.texts.map((t) => ({ ...t })),
    shapes: state.shapes.map((s) => ({ ...s })),
  };
}
