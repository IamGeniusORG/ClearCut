import type { Metadata } from "next";
import { PdfCompareWorkspace } from "@/components/pdf/tools/PdfCompareWorkspace";

export const metadata: Metadata = {
  title: "Compare PDF",
  description: "Inspect two PDFs side by side with extracted text diffs locally.",
};

export default function Page() {
  return <PdfCompareWorkspace />;
}
