import type { Metadata } from "next";
import { PdfPptToPdfWorkspace } from "@/components/pdf/tools/PdfPptToPdfWorkspace";

export const metadata: Metadata = {
  title: "PowerPoint to PDF",
  description: "Convert .pptx slide outlines into 16:9 widescreen PDFs locally.",
};

export default function Page() {
  return <PdfPptToPdfWorkspace />;
}
