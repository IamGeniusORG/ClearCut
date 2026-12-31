import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF to Markdown — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF INTELLIGENCE",
    headlineStart: "PDF to ",
    headlineAccent: "Markdown.",
    headlineEnd: "",
    subtitle: "Extract structured headings, lists, and text locally into clean .md.",
    pills: ["Headings & Lists","Copy / Download","Zero Uploads"],
    previewFilename: "document.md",
    previewMeta: "PDF Suite • Local",
  });
}
