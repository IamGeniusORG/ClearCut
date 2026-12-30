import type { Metadata } from "next";
import { EditorWorkspace } from "@/components/tools/EditorWorkspace";

export const metadata: Metadata = {
  title: "Photo editor",
  description:
    "Edit photos locally with lighting, warmth, vignette, presets, frames, vector shapes, text overlays, and lightweight undo/redo at full resolution.",
};

export default function EditorPage() {
  return <EditorWorkspace />;
}
