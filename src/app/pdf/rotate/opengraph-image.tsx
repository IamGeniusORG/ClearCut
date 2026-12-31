import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Rotate PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Rotate ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle:
      "Rotate all, odd, even, or selected PDF pages locally with instant preview.",
    pills: ["90° / 180° / 270°", "Page Scopes", "Zero Uploads"],
    previewFilename: "document_rotated.pdf",
    previewMeta: "PDF Suite • Ready",
  });
}
