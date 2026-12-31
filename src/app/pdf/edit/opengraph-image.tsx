import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Edit PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Edit ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Add freehand ink, highlights, rectangles, and text labels locally.",
    pills: ["Pen & Highlight","Box & Text","Zero Uploads"],
    previewFilename: "edited.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
