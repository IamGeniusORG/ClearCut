import type { Metadata } from "next";
import { PdfHubGrid } from "@/components/pdf/PdfHubGrid";

export const metadata: Metadata = {
  title: { absolute: "ClearCut" },
  description:
    "Free, local-first browser PDF tools: merge, split, organize, rotate, add page numbers, watermark, JPG to PDF, and PDF to JPG — zero uploads.",
};

export default function PdfHubPage() {
  return <PdfHubGrid />;
}
