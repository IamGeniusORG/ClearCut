import type { Metadata } from "next";
import { PdfWatermarkWorkspace } from "@/components/pdf/tools/PdfWatermarkWorkspace";

export const metadata: Metadata = {
  title: "Watermark PDF",
  description:
    "Overlay text or logo image watermarks onto PDFs with opacity, rotation, tiling, and page scope.",
};

export default function PdfWatermarkPage() {
  return <PdfWatermarkWorkspace />;
}
