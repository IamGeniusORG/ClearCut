import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "HTML to IMAGE — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "CONVERT",
    headlineStart: "HTML to ",
    headlineAccent: "IMAGE.",
    headlineEnd: "",
    subtitle:
      "Render sanitized local HTML/CSS snippets and SVG files to crisp 1x/2x PNG, JPG, WebP, or SVG in-browser.",
    pills: ["Sandboxed Preview", "1x / 2x Export", "Zero Uploads"],
    previewFilename: "social_card_html_img.png",
    previewMeta: "1200 × 630 • Ready",
  });
}
