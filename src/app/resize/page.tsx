import type { Metadata } from "next";
import { ResizeWorkspace } from "@/components/tools/ResizeWorkspace";

export const metadata: Metadata = {
  title: "Resize IMAGE",
  description:
    "Resize JPG, PNG, WebP, and SVG images in bulk by pixels or percentage with aspect-ratio lock and viewBox preservation.",
};

export default function ResizePage() {
  return <ResizeWorkspace />;
}
