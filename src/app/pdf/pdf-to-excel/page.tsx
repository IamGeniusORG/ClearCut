import type { Metadata } from "next";
import { PdfToExcelWorkspace } from "@/components/pdf/tools/PdfToExcelWorkspace";

export const metadata: Metadata = {
  title: "PDF to Excel",
  description: "Extract tabular text rows from PDFs into .xlsx or .csv locally.",
};

export default function Page() {
  return <PdfToExcelWorkspace />;
}
