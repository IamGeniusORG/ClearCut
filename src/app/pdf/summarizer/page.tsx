import type { Metadata } from "next";
import { PdfSummarizerWorkspace } from "@/components/pdf/tools/PdfSummarizerWorkspace";

export const metadata: Metadata = {
  title: "AI Summarizer",
  description: "Instant offline extractive summary & keywords, plus optional BYO API.",
};

export default function Page() {
  return <PdfSummarizerWorkspace />;
}
