import type { ToolCategory, ToolDefinition, ToolId } from "@/types/studio";

export const TOOL_CATEGORIES: Array<{ id: ToolCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "optimize", label: "Optimize" },
  { id: "edit", label: "Edit" },
  { id: "convert", label: "Convert" },
  { id: "security", label: "Security" },
  { id: "create", label: "Create" },
];

/**
 * Shipped tools (Phases 1 + 2). Single source of truth for hub cards, nav, SEO, and "Send To..." menus.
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
      "Shrink JPG, WebP, PNG, SVG, and animated GIF files in bulk with live % saved.",
    icon: "minimize",
    acceptedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "image/gif",
    ],
    acceptedLabel: "JPG, PNG, WebP, SVG, GIF",
    supportsSvg: true,
    isAi: false,
    filenameSuffix: "_compressed",
    accentClass:
      "from-emerald-400/20 to-lime-500/10 text-lime-300 border-lime-500/30",
    keywords: ["compress", "optimize", "shrink", "size", "png", "svg", "gif"],
  },
  {
    id: "resize",
    slug: "resize",
    name: "Resize IMAGE",
    shortName: "Resize",
    category: "optimize",
    description:
      "Resize JPG, PNG, WebP, SVG, and animated GIFs by pixels or % with aspect lock.",
    icon: "maximize",
    acceptedMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/svg+xml",
      "image/gif",
    ],
    acceptedLabel: "JPG, PNG, WebP, SVG, GIF",
    supportsSvg: true,
    isAi: false,
    filenameSuffix: "_resized",
    accentClass:
      "from-sky-400/20 to-cyan-500/10 text-sky-300 border-sky-500/30",
    keywords: ["resize", "dimensions", "scale", "pixels", "percent", "gif"],
  },
  {
    id: "rotate",
    slug: "rotate",
    name: "Rotate IMAGE",
    shortName: "Rotate",
    category: "edit",
    description:
      "Rotate or flip photos and animated GIFs in bulk—filtering landscape or portrait only.",
    icon: "rotate",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    acceptedLabel: "JPG, PNG, WebP, GIF",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_rotated",
    accentClass:
      "from-cyan-400/20 to-teal-500/10 text-cyan-300 border-cyan-500/30",
    keywords: ["rotate", "flip", "orientation", "landscape", "portrait", "gif"],
  },
  {
    id: "convert-to-jpg",
    slug: "convert-to-jpg",
    name: "Convert to JPG",
    shortName: "To JPG",
    category: "convert",
    description:
      "Turn PNG, WebP, SVG, GIF, BMP, HEIC/HEIF, TIFF, and PSD files into clean JPGs in bulk.",
    icon: "to-jpg",
    acceptedMimeTypes: [
      "image/png",
      "image/webp",
      "image/svg+xml",
      "image/gif",
      "image/bmp",
      "image/heic",
      "image/heif",
      "image/tiff",
      "image/vnd.adobe.photoshop",
    ],
    acceptedLabel: "PNG, WebP, SVG, GIF, HEIC, TIFF, PSD",
    supportsSvg: true,
    isAi: false,
    filenameSuffix: "_to_jpg",
    accentClass:
      "from-yellow-400/20 to-amber-500/10 text-yellow-300 border-yellow-500/30",
    keywords: ["convert", "jpg", "jpeg", "heic", "tiff", "psd", "svg", "gif"],
  },
  {
    id: "convert-from-jpg",
    slug: "convert-from-jpg",
    name: "Convert from JPG",
    shortName: "From JPG",
    category: "convert",
    description:
      "Convert JPG/PNG/WebP to PNG, WebP, or GIF—or combine images into an animated GIF.",
    icon: "from-jpg",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_from_jpg",
    accentClass:
      "from-orange-400/20 to-amber-500/10 text-orange-300 border-orange-500/30",
    keywords: ["convert", "png", "webp", "gif", "animated", "slideshow"],
  },
  {
    id: "crop",
    slug: "crop",
    name: "Crop IMAGE",
    shortName: "Crop",
    category: "edit",
    description:
      "Visually crop photos and animated GIFs with aspect presets, rule-of-thirds, or uniform batch crops.",
    icon: "crop",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    acceptedLabel: "JPG, PNG, WebP, GIF",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_cropped",
    accentClass:
      "from-teal-400/20 to-emerald-500/10 text-teal-300 border-teal-500/30",
    keywords: ["crop", "trim", "cut", "aspect", "ratio", "gif"],
  },
  {
    id: "editor",
    slug: "editor",
    name: "Photo editor",
    shortName: "Editor",
    category: "edit",
    description:
      "Fine-tune lighting, color, filters, frames, vector shapes, and text with undo/redo at full resolution.",
    icon: "sliders",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_edited",
    accentClass:
      "from-violet-400/20 to-fuchsia-500/10 text-violet-300 border-violet-500/30",
    keywords: ["editor", "filters", "brightness", "contrast", "frame", "text"],
  },
  {
    id: "meme",
    slug: "meme",
    name: "Meme generator",
    shortName: "Meme",
    category: "create",
    description:
      "Caption bundled vector templates or your own photos with draggable text layers, strokes, and zero hotlinks.",
    icon: "smile",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP + Templates",
    supportsSvg: false,
    isAi: false,
    filenameSuffix: "_meme",
    accentClass:
      "from-pink-400/20 to-rose-500/10 text-pink-300 border-pink-500/30",
    keywords: ["meme", "caption", "template", "text", "create"],
  },
  {
    id: "html-to-image",
    slug: "html-to-image",
    name: "HTML to IMAGE",
    shortName: "HTML Img",
    category: "convert",
    description:
      "Render sanitized local HTML/CSS snippets or .html/.svg files into crisp PNG, JPG, WebP, or SVG exports.",
    icon: "code",
    acceptedMimeTypes: ["text/html", "image/svg+xml"],
    acceptedLabel: "HTML, CSS, SVG",
    supportsSvg: true,
    isAi: false,
    filenameSuffix: "_html_img",
    accentClass:
      "from-indigo-400/20 to-sky-500/10 text-indigo-300 border-indigo-500/30",
    keywords: ["html", "css", "svg", "card", "screenshot", "render"],
  },
  {
    id: "upscale",
    slug: "upscale",
    name: "Upscale Image",
    shortName: "Upscale",
    category: "optimize",
    description:
      "Enlarge photos 2× or 4× on your device with tiled Real-ESRGAN AI or instant high-quality bicubic scaling.",
    icon: "upscale",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: true,
    filenameSuffix: "_upscaled",
    accentClass:
      "from-emerald-400/20 to-cyan-500/10 text-emerald-300 border-emerald-500/30",
    keywords: ["upscale", "enlarge", "super-resolution", "esrgan", "ai", "2x", "4x"],
  },
  {
    id: "blur-face",
    slug: "blur-face",
    name: "Blur face",
    shortName: "Blur Face",
    category: "security",
    description:
      "Auto-detect faces on-device or draw manual boxes to blur, pixelate, or black out sensitive regions.",
    icon: "blur-face",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: true,
    filenameSuffix: "_blurred",
    accentClass:
      "from-rose-400/20 to-amber-500/10 text-rose-300 border-rose-500/30",
    keywords: ["blur", "face", "privacy", "redact", "pixelate", "plate", "ai"],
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
  {
    id: "remove-watermark",
    slug: "remove-watermark",
    name: "Remove watermark",
    shortName: "Unmark",
    category: "edit",
    description:
      "Brush or box over unwanted stamps, text, or logos for seamless on-device AI inpainting (MI-GAN) or instant healing.",
    icon: "eraser",
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptedLabel: "JPG, PNG, WebP",
    supportsSvg: false,
    isAi: true,
    filenameSuffix: "_clean",
    accentClass:
      "from-teal-400/20 to-sky-500/10 text-teal-300 border-teal-500/30",
    keywords: [
      "watermark",
      "remove",
      "eraser",
      "inpaint",
      "heal",
      "stamp",
      "logo",
      "object",
      "clean",
    ],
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
