import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const cliRoot = resolve(here, "..");
const repoRoot = resolve(cliRoot, "..", "..");
const coreDist = join(repoRoot, "packages", "core", "dist");
const cliDist = join(cliRoot, "dist");
const bundledCoreDir = join(cliDist, "core");

if (!existsSync(join(coreDist, "index.js"))) {
  throw new Error(`Missing compiled @clearcut/core at ${coreDist}. Run build:core first.`);
}
if (!existsSync(join(cliDist, "bin.js"))) {
  throw new Error(`Missing compiled CLI at ${cliDist}/bin.js. Run tsc first.`);
}

// 1. Copy compiled @clearcut/core JS files into packages/cli/dist/core/
mkdirSync(bundledCoreDir, { recursive: true });
cpSync(coreDist, bundledCoreDir, {
  recursive: true,
  filter: (src) => !src.endsWith(".d.ts") && !src.endsWith(".map"),
});

// 2. Rewrite relative ../../core/dist/ imports -> ./core/ so published tarball is 100% standalone
const jsFiles = readdirSync(cliDist).filter((f) => f.endsWith(".js"));
for (const file of jsFiles) {
  const fullPath = join(cliDist, file);
  let text = readFileSync(fullPath, "utf8");
  const updated = text.replaceAll("../../core/dist/", "./core/");
  if (file === "bin.js" && !updated.startsWith("#!/usr/bin/env node")) {
    text = `#!/usr/bin/env node\n${updated}`;
  } else {
    text = updated;
  }
  writeFileSync(fullPath, text, "utf8");
}

// 3. Verify zero workspace-relative ../../core imports remain anywhere in dist/
for (const file of jsFiles) {
  const content = readFileSync(join(cliDist, file), "utf8");
  if (content.includes("../../core/")) {
    throw new Error(`Unrewritten ../../core/ import remained in dist/${file}`);
  }
}

// 4. Verify shebang on dist/bin.js
const binText = readFileSync(join(cliDist, "bin.js"), "utf8");
if (!binText.startsWith("#!/usr/bin/env node")) {
  throw new Error("dist/bin.js is missing #!/usr/bin/env node shebang.");
}

// 5. Copy root LICENSE & THIRD_PARTY_NOTICES.md into packages/cli/ for tarball inclusion
for (const doc of ["LICENSE", "THIRD_PARTY_NOTICES.md"]) {
  const src = join(repoRoot, doc);
  if (existsSync(src)) {
    copyFileSync(src, join(cliRoot, doc));
  }
}

console.log(
  `[cli-prepare] Bundled @clearcut/core into dist/core/, verified zero ../../core/ refs, shebang OK, synced LICENSE & THIRD_PARTY_NOTICES.md.`
);
