import type { Metadata } from "next";
import { RotateWorkspace } from "@/components/tools/RotateWorkspace";

export const metadata: Metadata = {
  title: "Rotate IMAGE",
  description:
    "Rotate or flip JPG, PNG, and WebP images in bulk—optionally filtering landscape or portrait photos only.",
};

export default function RotatePage() {
  return <RotateWorkspace />;
}
