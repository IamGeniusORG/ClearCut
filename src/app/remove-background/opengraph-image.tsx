import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "ClearCut — Remove Background";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "AI",
    headlineStart: "Remove ",
    headlineAccent: "backgrounds",
    headlineEnd: ".",
    subtitle:
      "Automatic batch AI cutouts running directly in your browser with zero uploads.",
    pills: ["Transparent PNG", "WebP & JPG", "100% On-Device"],
    previewFilename: "cutout_no_bg.png",
    previewMeta: "Transparent Alpha • Ready",
  });
}
