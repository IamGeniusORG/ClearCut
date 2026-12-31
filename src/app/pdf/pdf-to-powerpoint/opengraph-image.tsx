import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF to PowerPoint — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "PDF to ",
    headlineAccent: "PPTX.",
    headlineEnd: "",
    subtitle: "Turn PDF pages into widescreen 16:9 PowerPoint slide decks locally.",
    pills: ["PptxGenJS","16:9 Slides","Zero Uploads"],
    previewFilename: "slides.pptx",
    previewMeta: "PDF Suite • Local",
  });
}
