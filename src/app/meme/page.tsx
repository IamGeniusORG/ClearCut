import type { Metadata } from "next";
import { MemeWorkspace } from "@/components/tools/MemeWorkspace";

export const metadata: Metadata = {
  title: "Meme generator",
  description:
    "Create crisp memes with locally bundled vector templates or your own photos, draggable text layers, custom strokes, and zero hotlinks.",
};

export default function MemePage() {
  return <MemeWorkspace />;
}
