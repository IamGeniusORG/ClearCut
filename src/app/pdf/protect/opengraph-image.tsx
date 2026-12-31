import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Protect PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF SECURITY",
    headlineStart: "Protect ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Encrypt PDFs locally with AES-256 passwords via qpdf 12.4.2 WASM.",
    pills: ["AES-256 / 128","Permissions","Zero Uploads"],
    previewFilename: "protected.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
