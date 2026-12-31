import { PDFDocument } from "pdf-lib";
import { getQpdf } from "./qpdf-client";

export interface PdfToPdfaOptions {
  title?: string;
  author?: string;
  part: "2B" | "1B" | "3B";
}

export interface PdfToPdfaResult {
  bytes: Uint8Array;
  pageCount: number;
  notes: string[];
}

/**
 * Stamps archival metadata (PDF/A identification fields & clean catalog dates)
 * and optimizes structure with qpdf when available.
 * IMPORTANT: Strict ISO 19005 conformance (ICC color profile conversion & full
 * font subset embedding) requires Ghostscript/veraPDF validation externally.
 */
export async function convertToPdfaBestEffort(
  sourceBytes: Uint8Array,
  options: PdfToPdfaOptions
): Promise<PdfToPdfaResult> {
  const doc = await PDFDocument.load(sourceBytes);
  const now = new Date();
  if (options.title?.trim()) doc.setTitle(options.title.trim());
  if (options.author?.trim()) doc.setAuthor(options.author.trim());
  doc.setProducer(`ClearCut Archival Prep (PDF/A-${options.part} metadata)`);
  doc.setCreator("ClearCut PDF Suite");
  doc.setCreationDate(now);
  doc.setModificationDate(now);
  doc.setSubject(`Archival PDF/A-${options.part} preparation copy`);

  let bytes = await doc.save({ useObjectStreams: false });
  const notes = [
    `Updated catalog dates and PDF/A-${options.part} archival metadata fields.`,
    "Local browser mode cannot embed full ICC output intents or validate strict ISO 19005 conformance — verify externally with veraPDF/Ghostscript if required by an archive.",
  ];

  try {
    const qpdf = await getQpdf();
    const res = await qpdf.linearize(bytes);
    bytes = new Uint8Array(res.output);
    notes.push("Linearized for fast web view via qpdf 12.4.2.");
  } catch {
    // Keep pdf-lib archival output if qpdf linearization isn't needed/available
  }

  return { bytes, pageCount: doc.getPageCount(), notes };
}
