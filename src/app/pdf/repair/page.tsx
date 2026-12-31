import type { Metadata } from "next";
import { PdfRepairWorkspace } from "@/components/pdf/tools/PdfRepairWorkspace";

export const metadata: Metadata = {
  title: "Repair PDF",
  description: "Best-effort PDF recovery rebuilding xref tables with qpdf & pdf-lib.",
};

export default function Page() {
  return <PdfRepairWorkspace />;
}
