import type { Metadata } from "next";
import { PdfJpgToPdfWorkspace } from "@/components/pdf/tools/PdfJpgToPdfWorkspace";

export const metadata: Metadata = {
  title: "JPG to PDF",
  description:
    "Convert JPG, PNG, and WebP images into a clean PDF with page size, orientation, and margins.",
};

export default function PdfJpgToPdfPage() {
  return <PdfJpgToPdfWorkspace />;
}
