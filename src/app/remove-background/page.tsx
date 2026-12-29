import type { Metadata } from "next";
import { StudioWorkspace } from "@/components/StudioWorkspace";

export const metadata: Metadata = {
  title: "Remove background",
  description:
    "Instantly remove image backgrounds in bulk directly in your browser using on-device AI.",
};

export default function RemoveBackgroundPage() {
  return <StudioWorkspace />;
}
