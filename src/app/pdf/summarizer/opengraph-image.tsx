import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "AI Summarizer — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF INTELLIGENCE",
    headlineStart: "AI ",
    headlineAccent: "Summarizer.",
    headlineEnd: "",
    subtitle: "Instant offline extractive summary & keywords, plus optional BYO API.",
    pills: ["Offline Mode","Keywords","Optional BYO Key"],
    previewFilename: "summary.md",
    previewMeta: "PDF Suite • Local",
  });
}
