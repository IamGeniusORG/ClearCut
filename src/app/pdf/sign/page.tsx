import type { Metadata } from "next";
import { PdfSignWorkspace } from "@/components/pdf/tools/PdfSignWorkspace";

export const metadata: Metadata = {
  title: "Sign PDF",
  description: "Draw or type visual signatures and place them on any page.",
};

export default function Page() {
  return <PdfSignWorkspace />;
}
