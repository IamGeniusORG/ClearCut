import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mcpRoot = resolve(here, "..");
const repoRoot = resolve(mcpRoot, "..", "..");
const serverPath = join(mcpRoot, "dist", "server.js");

if (!existsSync(serverPath)) {
  throw new Error(`Missing compiled MCP server at ${serverPath}. Run tsc first.`);
}

let text = readFileSync(serverPath, "utf8");
if (!text.startsWith("#!/usr/bin/env node")) {
  text = `#!/usr/bin/env node\n${text}`;
  writeFileSync(serverPath, text, "utf8");
}

for (const doc of ["LICENSE", "THIRD_PARTY_NOTICES.md"]) {
  const src = join(repoRoot, doc);
  if (existsSync(src)) {
    copyFileSync(src, join(mcpRoot, doc));
  }
}

console.log("[mcp-prepare] Verified shebang on dist/server.js and synced LICENSE & THIRD_PARTY_NOTICES.md.");
