import type { Metadata } from "next";
import { PdfScanWorkspace } from "@/components/pdf/tools/PdfScanWorkspace";

export const metadata: Metadata = {
  title: "Scan to PDF",
  description: "Capture camera or image scans with B&W contrast filters into PDF.",
};

export default function Page() {
  return <PdfScanWorkspace />;
}
