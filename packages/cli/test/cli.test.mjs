import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const cliRoot = resolve(here, "..");
const repoRoot = resolve(cliRoot, "..", "..");
const bin = join(cliRoot, "dist", "bin.js");

const require = createRequire(join(repoRoot, "package.json"));
const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");

const work = mkdtempSync(join(tmpdir(), "clearcut-cli-qa-"));

function run(args, extraEnv = {}) {
  const res = spawnSync(process.execPath, [bin, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...extraEnv },
  });
  let json = null;
  try {
    json = JSON.parse(res.stdout);
  } catch {
    // non-JSON output
  }
  return { status: res.status, stdout: res.stdout, stderr: res.stderr, json };
}

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    process.exitCode = 1;
    throw new Error(msg);
  }
}

try {
  const makePdf = async (title, text, pages = 2) => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    doc.setTitle(title);
    for (let i = 1; i <= pages; i += 1) {
      const p = doc.addPage([595, 842]);
      p.drawText(`${text} - Page ${i}`, { x: 50, y: 780, size: 14, font, color: rgb(0.1, 0.1, 0.1) });
      p.drawText(
        "ClearCut processes documents locally with zero uploads and deterministic exit codes. Security and privacy are enforced by local execution.",
        { x: 50, y: 740, size: 10, font, color: rgb(0.2, 0.2, 0.2) }
      );
    }
    return doc.save();
  };

  const aPdf = join(work, "a.pdf");
  const bPdf = join(work, "b.pdf");
  writeFileSync(aPdf, await makePdf("Doc A", "Alpha Report", 3));
  writeFileSync(bPdf, await makePdf("Doc B", "Beta Report", 2));

  const svgPath = join(work, "icon.svg");
  writeFileSync(
    svgPath,
    `<!-- comment --><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">\n  <!-- inner -->\n  <rect x="2.000" y="2.000" width="44.000" height="44.000" rx="8.000" fill="#10b981" />\n</svg>\n`
  );

  // 1. list & info
  const listRes = run(["list", "--json"]);
  assert(listRes.status === 0 && listRes.json?.data?.stats?.total === 46, "list --json stats");

  const infoRes = run(["info", aPdf, "--json"]);
  assert(infoRes.status === 0 && infoRes.json?.data?.pages === 3 && infoRes.json?.data?.encrypted === false, "info a.pdf");

  // 2. merge + --dry-run + exit code 5 overwrite check
  const mergedOut = join(work, "merged.pdf");
  const dryRes = run(["pdf", "merge", aPdf, bPdf, "-o", mergedOut, "--dry-run", "--json"]);
  assert(dryRes.status === 0 && dryRes.json?.dryRun === true && !existsSync(mergedOut), "merge dry-run");

  const mergeRes = run(["pdf", "merge", aPdf, bPdf, "-o", mergedOut, "--json"]);
  assert(mergeRes.status === 0 && mergeRes.json?.outputs?.[0]?.pages === 5, "merge 5 pages");

  const existsRes = run(["pdf", "merge", aPdf, bPdf, "-o", mergedOut, "--json"]);
  assert(existsRes.status === 5, `expected exit 5 on existing file, got ${existsRes.status}`);

  // 3. split ranges
  const splitDir = join(work, "split");
  const splitRes = run(["pdf", "split", mergedOut, "--mode", "ranges", "--ranges", "1-2, 5", "--out-dir", splitDir, "--json"]);
  assert(splitRes.status === 0 && splitRes.json?.outputs?.length === 2, "split 2 parts");

  // 4. organize, rotate, page-numbers, watermark, crop
  assert(run(["pdf", "organize", mergedOut, "--order", "5,1-2", "-o", join(work, "org.pdf"), "--json"]).status === 0, "organize");
  assert(run(["pdf", "rotate", mergedOut, "--angle", "90", "--scope", "odd", "-o", join(work, "rot.pdf"), "--json"]).status === 0, "rotate");
  assert(run(["pdf", "page-numbers", mergedOut, "--position", "bottom-right", "-o", join(work, "num.pdf"), "--json"]).status === 0, "page-numbers");
  assert(run(["pdf", "watermark", mergedOut, "--text", "DRAFT", "-o", join(work, "wm.pdf"), "--json"]).status === 0, "watermark");
  assert(run(["pdf", "crop", mergedOut, "--top", "12", "--bottom", "12", "-o", join(work, "crop.pdf"), "--json"]).status === 0, "crop");

  // 5. compress, repair, pdf-to-pdfa
  assert(run(["pdf", "compress", mergedOut, "-o", join(work, "comp.pdf"), "--json"]).status === 0, "compress");
  assert(run(["pdf", "repair", mergedOut, "-o", join(work, "rep.pdf"), "--json"]).status === 0, "repair");
  assert(run(["pdf", "pdf-to-pdfa", mergedOut, "--part", "2b", "-o", join(work, "pdfa.pdf"), "--json"]).status === 0, "pdf-to-pdfa");

  // 6. protect & unlock via --password-env + wrong password exit 3
  const encOut = join(work, "locked.pdf");
  const protRes = run(["pdf", "protect", mergedOut, "--password-env", "TEST_PW", "-o", encOut, "--json"], { TEST_PW: "s3cr3t!" });
  assert(protRes.status === 0 && existsSync(encOut), "protect");

  const encInfo = run(["info", encOut, "--json"]);
  assert(encInfo.status === 0 && encInfo.json?.data?.encrypted === true, "info detects encrypted");

  const wrongRes = run(["pdf", "unlock", encOut, "--password-env", "TEST_PW", "-o", join(work, "bad.pdf"), "--json"], { TEST_PW: "wrong" });
  assert(wrongRes.status === 3, `expected exit 3 on wrong pw, got ${wrongRes.status}`);

  const unlOut = join(work, "unlocked.pdf");
  const unlRes = run(["pdf", "unlock", encOut, "--password-env", "TEST_PW", "-o", unlOut, "--json"], { TEST_PW: "s3cr3t!" });
  assert(unlRes.status === 0 && existsSync(unlOut), "unlock");

  // 7. pdf-to-markdown, summarize, pdf-to-word, pdf-to-excel (xlsx & csv)
  const mdOut = join(work, "merged.md");
  const mdRes = run(["pdf", "pdf-to-markdown", mergedOut, "-o", mdOut, "--json"]);
  assert(mdRes.status === 0 && readFileSync(mdOut, "utf8").includes("Alpha Report"), "pdf-to-markdown");

  const sumOut = join(work, "summary.md");
  const sumRes = run(["pdf", "summarize", mergedOut, "--max-sentences", "3", "--offline", "-o", sumOut, "--json"]);
  assert(sumRes.status === 0 && readFileSync(sumOut, "utf8").includes("# Summary"), "summarize offline");

  assert(run(["pdf", "pdf-to-word", mergedOut, "-o", join(work, "out.docx"), "--json"]).status === 0, "pdf-to-word");
  assert(run(["pdf", "pdf-to-excel", mergedOut, "--format", "csv", "-o", join(work, "out.csv"), "--json"]).status === 0, "pdf-to-excel csv");
  assert(run(["pdf", "pdf-to-excel", mergedOut, "--format", "xlsx", "-o", join(work, "out.xlsx"), "--json"]).status === 0, "pdf-to-excel xlsx");

  // 8. workflow chain
  const wfOut = join(work, "wf.pdf");
  const wfRes = run(["pdf", "workflow", aPdf, bPdf, "--steps", "page-numbers,compress,protect", "--password-env", "TEST_PW", "-o", wfOut, "--json"], { TEST_PW: "pw123" });
  assert(wfRes.status === 0 && existsSync(wfOut), "workflow");

  // 9. image compress-svg (preserves viewBox)
  const svgOut = join(work, "icon_compressed.svg");
  const svgRes = run(["image", "compress-svg", svgPath, "-o", svgOut, "--json"]);
  const svgText = readFileSync(svgOut, "utf8");
  assert(svgRes.status === 0 && svgText.includes("viewBox=") && svgText.length < readFileSync(svgPath, "utf8").length, "compress-svg preserves viewBox & shrinks");

  // 10. Exit code 4 on web-only / tier2
  assert(run(["pdf", "sign", aPdf, "--json"]).status === 4, "web-only exit 4");
  assert(run(["pdf", "pdf-to-jpg", aPdf, "--json"]).status === 4, "tier2 exit 4");
  assert(run(["image", "resize", svgPath, "--json"]).status === 4, "image tier2 exit 4");

  // 11. Exit code 2 on invalid usage
  assert(run(["unknown-cmd", "--json"]).status === 2, "unknown cmd exit 2");

  console.log("ALL CLI GOLDEN TESTS PASSED (22 assertions verified)!");
} finally {
  rmSync(work, { recursive: true, force: true });
}
