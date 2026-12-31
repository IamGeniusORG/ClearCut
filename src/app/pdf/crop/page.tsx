import type { Metadata } from "next";
import { PdfCropWorkspace } from "@/components/pdf/tools/PdfCropWorkspace";

export const metadata: Metadata = {
  title: "Crop PDF",
  description: "Trim PDF page margins cleanly with live preview.",
};

export default function Page() {
  return <PdfCropWorkspace />;
}
