import type { Metadata } from "next";
import { RemoveWatermarkWorkspace } from "@/components/tools/RemoveWatermarkWorkspace";

export const metadata: Metadata = {
  title: "Remove watermark",
  description:
    "Brush or box over unwanted stamps, text, or logos to cleanly inpaint, heal, or de-blend them locally in your browser with no server uploads.",
};

export default function RemoveWatermarkPage() {
  return <RemoveWatermarkWorkspace />;
}
