import type { Metadata } from "next";
import { PdfToPdfaWorkspace } from "@/components/pdf/tools/PdfToPdfaWorkspace";

export const metadata: Metadata = {
  title: "PDF to PDF/A",
  description: "Prepare PDFs for archival preservation with metadata and linearization.",
};

export default function Page() {
  return <PdfToPdfaWorkspace />;
}
