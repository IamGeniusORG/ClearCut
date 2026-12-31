import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Sign PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "Sign ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Draw or type visual signatures and place them on any page.",
    pills: ["Draw & Type","Position Sliders","Zero Uploads"],
    previewFilename: "signed.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
