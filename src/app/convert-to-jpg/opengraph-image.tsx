import { createClearCutOgImage, OG_SIZE } from "@/lib/og-card";

export const alt = "Convert to JPG — ClearCut";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createClearCutOgImage({
    badge: "CONVERT",
    headlineStart: "Convert to ",
    headlineAccent: "JPG.",
    headlineEnd: "",
    subtitle:
      "Turn PNG, WebP, SVG, GIF, HEIC/HEIF, TIFF, and PSD files into crisp JPGs locally in your browser.",
    pills: ["HEIC • TIFF • PSD", "EXIF Orientation Safe", "Zero Uploads"],
    previewFilename: "photo_to_jpg.jpg",
    previewMeta: "90% Quality • Ready",
  });
}
