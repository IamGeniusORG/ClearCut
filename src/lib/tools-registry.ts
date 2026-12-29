import type { ToolCategory, ToolDefinition, ToolId } from "@/types/studio";

export const TOOL_CATEGORIES: Array<{ id: ToolCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "optimize", label: "Optimize" },
  { id: "edit", label: "Edit" },
  { id: "security", label: "Security" },
  { id: "create", label: "Create" },
  { id: "convert", label: "Convert" },
];

/**
 * Shipped Phase 1 tools (single source of truth for hub cards, nav, SEO, and "Send To..." menus).
 * Phases 2-4 are tracked in docs/phases.md and added here only once implemented.
 */
export const TOOLS: ToolDefinition[] = [
  {
    id: "remove-background",
    slug: "remove-background",
    name: "Remove background",
    shortName: "Remove BG",
    category: "edit",
    description:
      "Instantly isolate subjects and export transparent or custom-color cutouts on your device.",
    icon: "scissors",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: true,
    filenameSuffix: "_no_bg",
    accentClass:
      "from-emerald-400/20 to-teal-500/10 text-emerald-300 border-emerald-500/30",
    keywords: ["bg", "background", "cutout", "transparent", "ai", "eraser"],
  },
  {
    id: "compress",
    slug: "compress",
    name: "Compress IMAGE",
    shortName: "Compress",
    category: "optimize",
    description:
      "Shrink JPG, WebP, PNG, and SVG files in bulk with real palette quantization and live % saved.",
    icon: "minimize",
    acceptedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
    ],
    acceptedLabel: "JPG, PNG, WebP, SVG",
    supportsSvg: true,
    isAi: false,
    filenameSuffix: "_compressed",
    accentClass:
      "from-emerald-400/20 to-lime-500/10 text-lime-300 border-lime-500/30",
    keywords: ["compress", "optimize", "shrink", "size", "png", "svg", "webp"],
  },
  {
    id: "resize",
    slug: "resize",
    name: "Resize IMAGE",
    shortName: "Resize",
    category: "optimize",
    description:
      "Resize by pixels or percentage with aspect lock, no-enlarge guard, and SVG viewBox scaling.",
    icon: "maximize",
    acceptedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
    ],
    acceptedLabel: "JPG, PNG, WebP, SVG",
    supportsSvg: true,
    isAi: false,
    filenameSuffix: "_resized",
    accentClass:
      "from-sky-400/20 to-cyan-500/10 text-sky-300 border-sky-500/30",
    keywords: ["resize", "dimensions", "scale", "pixels", "percent", "svg"],
  },
  {
    id: "rotate",
    slug: "rotate",
    name: "Rotate IMAGE",
    shortName: "Rotate",
    category: "edit",
    description:
      "Rotate or flip photos in bulk—optionally filtering only landscape or portrait images.",
    icon: "rotate",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_rotated",
    accentClass:
      "from-cyan-400/20 to-teal-500/10 text-cyan-300 border-cyan-500/30",
    keywords: ["rotate", "flip", "orientation", "landscape", "portrait", "90"],
  },
  {
    id: "watermark",
    slug: "watermark",
    name: "Watermark IMAGE",
    shortName: "Watermark",
    category: "security",
    description:
      "Stamp text or logo watermarks with 9-grid anchors, opacity, rotation, stroke, and tiling.",
    icon: "stamp",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_watermarked",
    accentClass:
      "from-amber-400/20 to-orange-500/10 text-amber-300 border-amber-500/30",
    keywords: ["watermark", "stamp", "logo", "text", "brand", "tile", "protect"],
  },
];

export function getToolById(id: ToolId): ToolDefinition {
  const found = TOOLS.find((t) => t.id === id);
  if (!found) {
    throw new Error(`Unknown tool id: ${id}`);
  }
  return found;
}

export function getSendToTargets(currentToolId?: ToolId): ToolDefinition[] {
  return TOOLS.filter((tool) => tool.id !== currentToolId);
}
