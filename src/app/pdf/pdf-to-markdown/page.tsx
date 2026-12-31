import type { Metadata } from "next";
import { PdfToMarkdownWorkspace } from "@/components/pdf/tools/PdfToMarkdownWorkspace";

export const metadata: Metadata = {
  title: "PDF to Markdown",
  description: "Extract structured headings, lists, and text locally into clean .md.",
};

export default function Page() {
  return <PdfToMarkdownWorkspace />;
}
