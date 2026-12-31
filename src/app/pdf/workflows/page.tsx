import type { Metadata } from "next";
import { PdfWorkflowsWorkspace } from "@/components/pdf/tools/PdfWorkflowsWorkspace";

export const metadata: Metadata = {
  title: "Create a workflow",
  description: "Chain multiple local PDF operations together in a single run.",
};

export default function Page() {
  return <PdfWorkflowsWorkspace />;
}
