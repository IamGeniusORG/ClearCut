import { PDFDocument } from "pdf-lib";
import { getQpdf } from "./qpdf-client";

export interface RepairPdfResult {
  bytes: Uint8Array;
  pageCount: number;
  engine: "qpdf" | "pdf-lib";
  messages: string[];
}

export async function repairPdf(
  sourceBytes: Uint8Array,
  password?: string
): Promise<RepairPdfResult> {
  const messages: string[] = [];

  try {
    const qpdf = await getQpdf();
    const res = await qpdf.run(
      [
        ...(password ? [`--password=${password}`] : []),
        "--object-streams=generate",
        "input.pdf",
        "repaired.pdf",
      ],
      { files: { "input.pdf": sourceBytes } }
    );
    if (res.stderr.trim()) {
      messages.push(res.stderr.trim().replace(/(?:in|input)\.pdf:\s*/gi, ""));
    }
    const out = res.files["repaired.pdf"];
    if (out && out.byteLength > 0 && (res.exitCode === 0 || res.exitCode === 3)) {
      const checkDoc = await PDFDocument.load(out, { ignoreEncryption: true });
      return {
        bytes: new Uint8Array(out),
        pageCount: checkDoc.getPageCount(),
        engine: "qpdf",
        messages:
          messages.length > 0
            ? messages
            : ["Cross-reference table and object streams rebuilt cleanly with qpdf."],
      };
    }
  } catch (err) {
    messages.push(
      err instanceof Error ? `qpdf note: ${err.message}` : "qpdf recovery unavailable."
    );
  }

  // Best-effort pdf-lib fallback
  const doc = await PDFDocument.load(sourceBytes, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  const rebuilt = await doc.save({ useObjectStreams: true });
  return {
    bytes: rebuilt,
    pageCount: doc.getPageCount(),
    engine: "pdf-lib",
    messages: [
      ...messages,
      "Re-parsed and rebuilt PDF structure with pdf-lib.",
    ],
  };
}
