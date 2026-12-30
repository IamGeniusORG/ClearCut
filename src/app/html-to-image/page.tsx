import type { Metadata } from "next";
import { HtmlToImageWorkspace } from "@/components/tools/HtmlToImageWorkspace";

export const metadata: Metadata = {
  title: "HTML to IMAGE",
  description:
    "Render sanitized local HTML/CSS snippets or .html/.svg files into PNG, JPG, WebP, or SVG inside a sandboxed preview with zero server uploads.",
};

export default function HtmlToImagePage() {
  return <HtmlToImageWorkspace />;
}
