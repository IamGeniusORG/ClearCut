import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Remove watermark — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "EDIT",
    headlineStart: "Remove ",
    headlineAccent: "Watermarks.",
    headlineEnd: "",
    subtitle:
      "Brush or box over stamps, text, or logos to cleanly inpaint, heal, or de-blend them locally in your browser.",
    pills: ["Smart Inpaint", "Seamless Heal", "De-blend Overlay"],
    previewFilename: "photo_clean.png",
    previewMeta: "Local Inpainting • Ready",
  });
}
