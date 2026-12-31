import type { Metadata } from "next";
import { PdfTranslateWorkspace } from "@/components/pdf/tools/PdfTranslateWorkspace";

export const metadata: Metadata = {
  title: "Translate PDF",
  description: "Extract PDF text locally and translate via opt-in BYO API endpoint.",
};

export default function Page() {
  return <PdfTranslateWorkspace />;
}
