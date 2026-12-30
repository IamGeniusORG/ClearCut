import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Blur face — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "SECURITY",
    headlineStart: "Blur ",
    headlineAccent: "Faces.",
    headlineEnd: "",
    subtitle:
      "Auto-detect faces on-device or draw manual boxes to blur, pixelate, or black out sensitive details.",
    pills: ["Blur • Mosaic • Blackout", "YuNet On-Device", "Zero Uploads"],
    previewFilename: "photo_blurred.png",
    previewMeta: "Private Redaction • Ready",
  });
}
