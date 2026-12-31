import { PDFDocument } from "pdf-lib";

export interface MergePdfInput {
  name: string;
  bytes: Uint8Array;
}

export interface MergePdfOutput {
  bytes: Uint8Array;
  pageCount: number;
  sourceCount: number;
}

export async function mergePdfs(
  inputs: MergePdfInput[],
  onProgress?: (current: number, total: number) => void
): Promise<MergePdfOutput> {
  if (inputs.length === 0) {
    throw new Error("Add at least two PDF files to merge.");
  }

  const merged = await PDFDocument.create();
  let pageCount = 0;

  for (let i = 0; i < inputs.length; i += 1) {
    const item = inputs[i];
    const source = await PDFDocument.load(item.bytes);
    const indices = source.getPageIndices();
    const copied = await merged.copyPages(source, indices);
    for (const page of copied) {
      merged.addPage(page);
      pageCount += 1;
    }
    onProgress?.(i + 1, inputs.length);
  }

  const bytes = await merged.save();
  return {
    bytes,
    pageCount,
    sourceCount: inputs.length,
  };
}
