import type { Metadata } from "next";
import { PdfProtectWorkspace } from "@/components/pdf/tools/PdfProtectWorkspace";

export const metadata: Metadata = {
  title: "Protect PDF",
  description: "Encrypt PDFs locally with AES-256 passwords via qpdf 12.4.2 WASM.",
};

export default function Page() {
  return <PdfProtectWorkspace />;
}
