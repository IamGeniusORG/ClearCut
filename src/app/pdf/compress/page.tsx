import type { Metadata } from "next";
import { PdfCompressWorkspace } from "@/components/pdf/tools/PdfCompressWorkspace";

export const metadata: Metadata = {
  title: "Compress PDF",
  description: "Shrink PDFs locally with lossless qpdf cleanup or raster presets.",
};

export default function Page() {
  return <PdfCompressWorkspace />;
}
