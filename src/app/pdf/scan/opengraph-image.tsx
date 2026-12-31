import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Scan to PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "Scan to ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Capture camera or image scans with B&W contrast filters into PDF.",
    pills: ["Camera Scanner","B&W / Grayscale","Zero Uploads"],
    previewFilename: "scan.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
