import type { Metadata } from "next";
import { PdfMergeWorkspace } from "@/components/pdf/tools/PdfMergeWorkspace";

export const metadata: Metadata = {
  title: "Merge PDF",
  description:
    "Combine multiple PDF files into one document in custom order directly in your browser.",
};

export default function PdfMergePage() {
  return <PdfMergeWorkspace />;
}
