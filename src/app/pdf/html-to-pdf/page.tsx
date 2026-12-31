import type { Metadata } from "next";
import { PdfHtmlToPdfWorkspace } from "@/components/pdf/tools/PdfHtmlToPdfWorkspace";

export const metadata: Metadata = {
  title: "HTML to PDF",
  description: "Convert sanitized local HTML snippets into paginated PDFs locally.",
};

export default function Page() {
  return <PdfHtmlToPdfWorkspace />;
}
