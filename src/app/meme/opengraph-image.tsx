import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Meme generator — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "CREATE",
    headlineStart: "Meme ",
    headlineAccent: "Studio.",
    headlineEnd: "",
    subtitle:
      "Caption 8 locally bundled vector templates or your own photos with draggable text layers and zero external URLs.",
    pills: ["8 Local Templates", "Draggable Layers", "Zero Hotlinks"],
    previewFilename: "classic_meme.png",
    previewMeta: "Full Resolution • Ready",
  });
}
