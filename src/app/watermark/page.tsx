import type { Metadata } from "next";
import { WatermarkWorkspace } from "@/components/tools/WatermarkWorkspace";

export const metadata: Metadata = {
  title: "Watermark IMAGE",
  description:
    "Stamp text or logo watermarks across batches of images locally with 9-grid anchors, opacity, rotation, and tiling.",
};

export default function WatermarkPage() {
  return <WatermarkWorkspace />;
}
