import type { Metadata } from "next";
import { PdfPageNumbersWorkspace } from "@/components/pdf/tools/PdfPageNumbersWorkspace";

export const metadata: Metadata = {
  title: "Page numbers",
  description:
    "Add customizable page numbering positions, templates, fonts, and margins to any PDF locally.",
};

export default function PdfPageNumbersPage() {
  return <PdfPageNumbersWorkspace />;
}
