import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "ClearCut — Enter. Cut. Leave. (Remove Background)";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "AI",
    headlineStart: "Enter. ",
    headlineAccent: "Cut.",
    headlineEnd: " Leave.",
    subtitle:
      "Automatic batch AI background cutouts running directly in your browser with zero uploads.",
    pills: ["Transparent PNG", "WebP & JPG", "100% On-Device"],
    previewFilename: "cutout_no_bg.png",
    previewMeta: "Transparent Alpha • Ready",
  });
}
