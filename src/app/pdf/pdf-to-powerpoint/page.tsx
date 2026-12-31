import type { Metadata } from "next";
import { PdfToPptWorkspace } from "@/components/pdf/tools/PdfToPptWorkspace";

export const metadata: Metadata = {
  title: "PDF to PowerPoint",
  description: "Turn PDF pages into widescreen 16:9 PowerPoint slide decks locally.",
};

export default function Page() {
  return <PdfToPptWorkspace />;
}
