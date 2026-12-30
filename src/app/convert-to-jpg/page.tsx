import type { Metadata } from "next";
import { ConvertToJpgWorkspace } from "@/components/tools/ConvertToJpgWorkspace";

export const metadata: Metadata = {
  title: "Convert to JPG",
  description:
    "Convert PNG, WebP, SVG, GIF, BMP, HEIC/HEIF, TIFF, and PSD images to JPG locally inside your browser with lazy Web Worker decoders.",
};

export default function ConvertToJpgPage() {
  return <ConvertToJpgWorkspace />;
}
