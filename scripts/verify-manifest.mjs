import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { TOOL_MANIFEST, getManifestStats } from "../packages/core/dist/index.js";

const root = resolve(process.cwd());
const imageReg = readFileSync(resolve(root, "src/lib/tools-registry.ts"), "utf8");
const pdfReg = readFileSync(resolve(root, "src/lib/pdf-tools-registry.ts"), "utf8");
const pdfRef = readFileSync(resolve(root, "skills/clearcut/references/pdf-tools.md"), "utf8");
const imgRef = readFileSync(resolve(root, "skills/clearcut/references/image-tools.md"), "utf8");
const cliBin = readFileSync(resolve(root, "packages/cli/src/bin.ts"), "utf8");

const imageSlugs = Array.from(imageReg.matchAll(/slug:\s*"([^"]+)"/g), (m) => m[1]);
const pdfSlugs = Array.from(pdfReg.matchAll(/slug:\s*"([^"]+)"/g), (m) => m[1]);

const errors = [];

const stats = getManifestStats();
if (stats.total !== 46) errors.push(`Expected 46 tools in TOOL_MANIFEST, got ${stats.total}`);
if (stats.image !== imageSlugs.length) errors.push(`Image count mismatch: manifest=${stats.image} registry=${imageSlugs.length}`);
if (stats.pdf !== pdfSlugs.length) errors.push(`PDF count mismatch: manifest=${stats.pdf} registry=${pdfSlugs.length}`);

for (const slug of imageSlugs) {
  if (!TOOL_MANIFEST.some((t) => t.suite === "image" && t.slug === slug)) {
    errors.push(`Missing image slug in TOOL_MANIFEST: ${slug}`);
  }
}
for (const slug of pdfSlugs) {
  if (!TOOL_MANIFEST.some((t) => t.suite === "pdf" && t.slug === slug)) {
    errors.push(`Missing pdf slug in TOOL_MANIFEST: ${slug}`);
  }
}

for (const tool of TOOL_MANIFEST) {
  if (tool.cliCommand) {
    const [group, sub] = tool.cliCommand.split(" ");
    if (group === "pdf") {
      if (!cliBin.includes(`case "${sub}":`)) {
        errors.push(`CLI bin.ts missing handler for pdf ${sub}`);
      }
      if (!pdfRef.includes(`\`pdf ${sub}\``)) {
        errors.push(`skills/clearcut/references/pdf-tools.md missing entry for pdf ${sub}`);
      }
    } else if (group === "image") {
      if (!cliBin.includes(`case "${sub}":`)) {
        errors.push(`CLI bin.ts missing handler for image ${sub}`);
      }
      if (!imgRef.includes(`\`image ${sub}\``)) {
        errors.push(`skills/clearcut/references/image-tools.md missing entry for image ${sub}`);
      }
    }
  }
  if (tool.cliPartialCommand === "image compress-svg") {
    if (!imgRef.includes("compress-svg")) {
      errors.push("skills/clearcut/references/image-tools.md missing compress-svg");
    }
  }
}

if (errors.length > 0) {
  console.error("Manifest verification FAILED:");
  for (const e of errors) console.error("  -", e);
  process.exit(1);
}

console.log("Manifest verification PASSED:", stats);
