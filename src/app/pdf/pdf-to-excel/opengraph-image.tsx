import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "PDF to Excel — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "PDF to ",
    headlineAccent: "Excel.",
    headlineEnd: "",
    subtitle: "Extract tabular text rows from PDFs into .xlsx or .csv locally.",
    pills: [".xlsx & .csv","Live Preview","Zero Uploads"],
    previewFilename: "table.xlsx",
    previewMeta: "PDF Suite • Local",
  });
}
