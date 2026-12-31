import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Compress PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF OPTIMIZE",
    headlineStart: "Compress ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Shrink PDFs locally with lossless qpdf cleanup or raster presets.",
    pills: ["Lossless qpdf","Raster Modes","Zero Uploads"],
    previewFilename: "compressed.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
