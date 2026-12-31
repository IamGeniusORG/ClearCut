import type { Metadata } from "next";
import { ToolHubGrid } from "@/components/ToolHubGrid";

export const metadata: Metadata = {
  title: { absolute: "ClearCut" },
  description:
    "Drop. Edit. Done. Fast, browser-based bulk image tools — remove backgrounds, compress, resize, crop, convert, upscale, blur faces, and more with no server uploads.",
};

export default function ImageHubPage() {
  return <ToolHubGrid />;
}
