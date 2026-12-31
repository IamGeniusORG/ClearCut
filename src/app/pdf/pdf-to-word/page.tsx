import type { Metadata } from "next";
import { PdfToWordWorkspace } from "@/components/pdf/tools/PdfToWordWorkspace";

export const metadata: Metadata = {
  title: "PDF to Word",
  description: "Extract PDF headings and text into editable .docx files locally.",
};

export default function Page() {
  return <PdfToWordWorkspace />;
}
