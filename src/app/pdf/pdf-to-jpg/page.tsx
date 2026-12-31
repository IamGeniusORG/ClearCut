import type { Metadata } from "next";
import { PdfToJpgWorkspace } from "@/components/pdf/tools/PdfToJpgWorkspace";

export const metadata: Metadata = {
  title: "PDF to JPG",
  description:
    "Render PDF pages to JPG or PNG images at custom DPI and export cleanly as a ZIP locally.",
};

export default function PdfToJpgPage() {
  return <PdfToJpgWorkspace />;
}
