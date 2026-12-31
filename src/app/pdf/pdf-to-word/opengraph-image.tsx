import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF to Word — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "PDF to ",
    headlineAccent: "Word.",
    headlineEnd: "",
    subtitle: "Extract PDF headings and text into editable .docx files locally.",
    pills: ["MIT docx","Page Breaks","Zero Uploads"],
    previewFilename: "document.docx",
    previewMeta: "PDF Suite • Local",
  });
}
