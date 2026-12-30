import type { Metadata } from "next";
import { CropWorkspace } from "@/components/tools/CropWorkspace";

export const metadata: Metadata = {
  title: "Crop IMAGE",
  description:
    "Visually crop JPG, PNG, WebP, and animated GIF images with aspect presets, rule-of-thirds overlay, or uniform batch crops locally in your browser.",
};

export default function CropPage() {
  return <CropWorkspace />;
}
