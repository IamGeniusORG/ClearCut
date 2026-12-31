/// <reference lib="webworker" />

import { mergePdfs, type MergePdfInput } from "@/lib/pdf-ops/merge";
import { splitPdf, type SplitPdfOptions } from "@/lib/pdf-ops/split";
import { organizePdf } from "@/lib/pdf-ops/organize";
import { rotatePdf, type RotatePdfOptions } from "@/lib/pdf-ops/rotate";
import {
  addPageNumbers,
  type PageNumbersOptions,
} from "@/lib/pdf-ops/page-numbers";
import {
  addPdfWatermark,
  type PdfWatermarkOptions,
} from "@/lib/pdf-ops/watermark";
import {
  imagesToPdf,
  type ImagesToPdfOptions,
  type ImageToPdfItem,
} from "@/lib/pdf-ops/jpg-to-pdf";
import type { PdfPageRef } from "@/lib/pdf-ops/types";

export type PdfWorkerRequest =
  | { id: string; op: "merge"; inputs: MergePdfInput[] }
  | { id: string; op: "split"; bytes: Uint8Array; options: SplitPdfOptions }
  | {
      id: string;
      op: "organize";
      sourceBuffers: Uint8Array[];
      pages: PdfPageRef[];
    }
  | { id: string; op: "rotate"; bytes: Uint8Array; options: RotatePdfOptions }
  | {
      id: string;
      op: "page-numbers";
      bytes: Uint8Array;
      options: PageNumbersOptions;
    }
  | {
      id: string;
      op: "watermark";
      bytes: Uint8Array;
      options: PdfWatermarkOptions;
    }
  | {
      id: string;
      op: "jpg-to-pdf";
      items: ImageToPdfItem[];
      options: ImagesToPdfOptions;
    };

export type PdfWorkerResponse =
  | { id: string; type: "progress"; current: number; total: number }
  | { id: string; type: "result"; payload: unknown }
  | { id: string; type: "error"; message: string; name?: string };

const ctx = self as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<PdfWorkerRequest>) => {
  const req = event.data;
  const sendProgress = (current: number, total: number) => {
    const msg: PdfWorkerResponse = { id: req.id, type: "progress", current, total };
    ctx.postMessage(msg);
  };

  try {
    let payload: unknown;
    switch (req.op) {
      case "merge":
        payload = await mergePdfs(req.inputs, sendProgress);
        break;
      case "split":
        payload = await splitPdf(req.bytes, req.options, sendProgress);
        break;
      case "organize":
        payload = await organizePdf(req.sourceBuffers, req.pages, sendProgress);
        break;
      case "rotate":
        payload = await rotatePdf(req.bytes, req.options);
        break;
      case "page-numbers":
        payload = await addPageNumbers(req.bytes, req.options);
        break;
      case "watermark":
        payload = await addPdfWatermark(req.bytes, req.options);
        break;
      case "jpg-to-pdf":
        payload = await imagesToPdf(req.items, req.options, sendProgress);
        break;
    }
    const ok: PdfWorkerResponse = { id: req.id, type: "result", payload };
    ctx.postMessage(ok);
  } catch (err) {
    const fail: PdfWorkerResponse = {
      id: req.id,
      type: "error",
      message: err instanceof Error ? err.message : "PDF operation failed.",
      name: err instanceof Error ? err.name : undefined,
    };
    ctx.postMessage(fail);
  }
};
