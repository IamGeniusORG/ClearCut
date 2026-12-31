import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Translate PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF INTELLIGENCE",
    headlineStart: "Translate ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Extract PDF text locally and translate via opt-in BYO API endpoint.",
    pills: ["Local Extract","8+ Languages","BYO Key"],
    previewFilename: "translated.txt",
    previewMeta: "PDF Suite • Local",
  });
}
