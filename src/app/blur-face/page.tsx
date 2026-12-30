import type { Metadata } from "next";
import { BlurFaceWorkspace } from "@/components/tools/BlurFaceWorkspace";

export const metadata: Metadata = {
  title: "Blur face",
  description:
    "Auto-detect faces on your device with YuNet ONNX or draw manual boxes to blur, pixelate, or black out license plates and sensitive details privately.",
};

export default function BlurFacePage() {
  return <BlurFaceWorkspace />;
}
