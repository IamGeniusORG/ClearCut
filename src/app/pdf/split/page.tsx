import type { Metadata } from "next";
import { PdfSplitWorkspace } from "@/components/pdf/tools/PdfSplitWorkspace";

export const metadata: Metadata = {
  title: "Split PDF",
  description:
    "Split PDFs by page ranges, fixed intervals, or individual pages into a ZIP locally.",
};

export default function PdfSplitPage() {
  return <PdfSplitWorkspace />;
}
