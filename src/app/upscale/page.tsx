import type { Metadata } from "next";
import { UpscaleWorkspace } from "@/components/tools/UpscaleWorkspace";

export const metadata: Metadata = {
  title: "Upscale Image",
  description:
    "Enlarge images 2× or 4× locally in your browser using tiled Real-ESRGAN AI (cached once, zero uploads) or instant Catmull-Rom bicubic scaling.",
};

export default function UpscalePage() {
  return <UpscaleWorkspace />;
}
