import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Unlock PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF SECURITY",
    headlineStart: "Unlock ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Remove PDF restrictions locally when you supply the valid password.",
    pills: ["qpdf 12.4.2","Authorized Only","Zero Uploads"],
    previewFilename: "unlocked.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
