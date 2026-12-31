import type { Metadata } from "next";
import { PdfExcelToPdfWorkspace } from "@/components/pdf/tools/PdfExcelToPdfWorkspace";

export const metadata: Metadata = {
  title: "Excel to PDF",
  description: "Render .xlsx and .csv spreadsheets into paginated PDF tables locally.",
};

export default function Page() {
  return <PdfExcelToPdfWorkspace />;
}
