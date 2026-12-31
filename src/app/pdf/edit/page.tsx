import type { Metadata } from "next";
import { PdfEditWorkspace } from "@/components/pdf/tools/PdfEditWorkspace";

export const metadata: Metadata = {
  title: "Edit PDF",
  description: "Add freehand ink, highlights, rectangles, and text labels locally.",
};

export default function Page() {
  return <PdfEditWorkspace />;
}
