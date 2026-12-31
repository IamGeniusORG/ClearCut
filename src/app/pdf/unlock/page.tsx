import type { Metadata } from "next";
import { PdfUnlockWorkspace } from "@/components/pdf/tools/PdfUnlockWorkspace";

export const metadata: Metadata = {
  title: "Unlock PDF",
  description: "Remove PDF restrictions locally when you supply the valid password.",
};

export default function Page() {
  return <PdfUnlockWorkspace />;
}
