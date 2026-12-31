import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF Forms — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF EDIT",
    headlineStart: "PDF ",
    headlineAccent: "Forms.",
    headlineEnd: "",
    subtitle: "Fill existing AcroForm fields or add new text inputs and checkboxes.",
    pills: ["Fill & Flatten","Add Fields","Zero Uploads"],
    previewFilename: "filled.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
