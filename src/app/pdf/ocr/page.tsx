import type { Metadata } from "next";
import { PdfOcrWorkspace } from "@/components/pdf/tools/PdfOcrWorkspace";

export const metadata: Metadata = {
  title: "OCR PDF",
  description: "Convert scanned PDFs into searchable PDFs locally with Tesseract.js.",
};

export default function Page() {
  return <PdfOcrWorkspace />;
}
