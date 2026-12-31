import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF to JPG — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "PDF to ",
    headlineAccent: "JPG.",
    headlineEnd: "",
    subtitle:
      "Render PDF pages to crisp JPG or PNG images at custom DPI and download as one ZIP.",
    pills: ["72–300 DPI", "JPG & PNG", "ZIP Export"],
    previewFilename: "document_pages.zip",
    previewMeta: "PDF Suite • Ready",
  });
}
