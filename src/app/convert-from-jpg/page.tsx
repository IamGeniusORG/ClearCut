import type { Metadata } from "next";
import { ConvertFromJpgWorkspace } from "@/components/tools/ConvertFromJpgWorkspace";

export const metadata: Metadata = {
  title: "Convert from JPG",
  description:
    "Batch convert JPG, PNG, and WebP images to PNG, WebP, or single-frame GIF—or combine images into a looping animated GIF inside your browser.",
};

export default function ConvertFromJpgPage() {
  return <ConvertFromJpgWorkspace />;
}
