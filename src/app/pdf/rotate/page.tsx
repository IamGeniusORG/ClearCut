import type { Metadata } from "next";
import { PdfRotateWorkspace } from "@/components/pdf/tools/PdfRotateWorkspace";

export const metadata: Metadata = {
  title: "Rotate PDF",
  description:
    "Rotate all, odd, even, or selected PDF pages by 90°, 180°, or 270° with live previews.",
};

export default function PdfRotatePage() {
  return <PdfRotateWorkspace />;
}
