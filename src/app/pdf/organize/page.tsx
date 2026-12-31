import type { Metadata } from "next";
import { PdfOrganizeWorkspace } from "@/components/pdf/tools/PdfOrganizeWorkspace";

export const metadata: Metadata = {
  title: "Organize PDF",
  description:
    "Reorder, rotate, duplicate, and delete PDF pages visually with lazy thumbnail previews.",
};

export default function PdfOrganizePage() {
  return <PdfOrganizeWorkspace />;
}
