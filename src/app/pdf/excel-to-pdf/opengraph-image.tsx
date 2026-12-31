import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Excel to PDF — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF CONVERT",
    headlineStart: "Excel to ",
    headlineAccent: "PDF.",
    headlineEnd: "",
    subtitle: "Render .xlsx and .csv spreadsheets into paginated PDF tables locally.",
    pills: ["Auto-Landscape","XLSX & CSV","Zero Uploads"],
    previewFilename: "table.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
