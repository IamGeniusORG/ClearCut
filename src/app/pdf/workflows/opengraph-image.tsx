import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Create a workflow — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "PDF WORKFLOWS",
    headlineStart: "PDF ",
    headlineAccent: "Workflows.",
    headlineEnd: "",
    subtitle: "Chain multiple local PDF operations together in a single run.",
    pills: ["Multi-Step Pipe","Auto-Merge","Zero Uploads"],
    previewFilename: "workflow.pdf",
    previewMeta: "PDF Suite • Local",
  });
}
