import type { Metadata } from "next";
import { PdfFormsWorkspace } from "@/components/pdf/tools/PdfFormsWorkspace";

export const metadata: Metadata = {
  title: "PDF Forms",
  description: "Fill existing AcroForm fields or add new text inputs and checkboxes.",
};

export default function Page() {
  return <PdfFormsWorkspace />;
}
