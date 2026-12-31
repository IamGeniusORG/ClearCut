import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Redact PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF SECURITY",
    headlineStart: "Redact ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Permanently scrub sensitive areas by flattening redacted pages to rasters.",
    pills: ["True Raster Redact","Clears Metadata","Zero Uploads"],
    previewFilename: "redacted.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
