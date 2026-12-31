import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Crop PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Crop ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Trim PDF page margins cleanly with live preview.",
    pills: ["Margins (pt)","Scope Filters","Zero Uploads"],
    previewFilename: "cropped.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
