import type { Metadata } from "next";
import { PdfWordToPdfWorkspace } from "@/components/pdf/tools/PdfWordToPdfWorkspace";

export const metadata: Metadata = {
  title: "Word to PDF",
  description: "Convert .docx files into clean paginated PDFs locally via Mammoth.",
};

export default function Page() {
  return <PdfWordToPdfWorkspace />;
}
