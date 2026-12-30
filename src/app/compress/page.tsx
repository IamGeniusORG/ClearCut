import type { Metadata } from "next";
import { CompressWorkspace } from "@/components/tools/CompressWorkspace";

export const metadata: Metadata = {
  title: "Compress IMAGE",
  description:
    "Compress JPG, WebP, PNG (palette quantization), and SVG files privately inside your browser with Web Workers.",
};

export default function CompressPage() {
  return <CompressWorkspace />;
}
