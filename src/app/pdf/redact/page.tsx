import type { Metadata } from "next";
import { PdfRedactWorkspace } from "@/components/pdf/tools/PdfRedactWorkspace";

export const metadata: Metadata = {
  title: "Redact PDF",
  description: "Permanently scrub sensitive areas by flattening redacted pages to rasters.",
};

export default function Page() {
  return <PdfRedactWorkspace />;
}
