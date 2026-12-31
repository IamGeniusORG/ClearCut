"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { openPdfDocument } from "@/lib/pdf-ops/pdfjs-loader";
import {
  isEncryptedPdfError,
  isIncorrectPasswordError,
} from "@/lib/pdf-ops/utils";

export interface LoadedPdfState {
  file: File;
  bytes: Uint8Array;
  pageCount: number;
  doc: PDFDocumentProxy;
  password?: string;
}

export function usePdfDocument() {
  const [loaded, setLoaded] = useState<LoadedPdfState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordRequired, setPasswordRequired] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const pendingFileRef = useRef<File | null>(null);
  const activeDestroyRef = useRef<(() => Promise<void>) | null>(null);

  const destroyCurrent = useCallback(async () => {
    const fn = activeDestroyRef.current;
    activeDestroyRef.current = null;
    if (fn) await fn();
  }, []);

  useEffect(() => {
    return () => {
      void destroyCurrent();
    };
  }, [destroyCurrent]);

  const loadFile = useCallback(
    async (file: File, password?: string): Promise<LoadedPdfState | null> => {
      setLoading(true);
      setError(null);
      setPasswordError(null);
      pendingFileRef.current = file;

      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const opened = await openPdfDocument(bytes, password);
        await destroyCurrent();
        activeDestroyRef.current = opened.destroy;
        setPasswordRequired(false);
        pendingFileRef.current = null;
        const next: LoadedPdfState = {
          file,
          bytes,
          pageCount: opened.doc.numPages,
          doc: opened.doc,
          password,
        };
        setLoaded(next);
        return next;
      } catch (err) {
        if (isEncryptedPdfError(err)) {
          setPasswordRequired(true);
          if (isIncorrectPasswordError(err) || password) {
            setPasswordError("Incorrect password. Please try again.");
          }
        } else {
          setPasswordRequired(false);
          setError(
            err instanceof Error
              ? err.message
              : "Could not open this PDF file."
          );
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [destroyCurrent]
  );

  const submitPassword = useCallback(
    async (password: string): Promise<LoadedPdfState | null> => {
      const file = pendingFileRef.current;
      if (!file) return null;
      return loadFile(file, password);
    },
    [loadFile]
  );

  const cancelPassword = useCallback(() => {
    pendingFileRef.current = null;
    setPasswordRequired(false);
    setPasswordError(null);
  }, []);

  const clear = useCallback(async () => {
    await destroyCurrent();
    setLoaded(null);
    setError(null);
    setPasswordRequired(false);
    setPasswordError(null);
  }, [destroyCurrent]);

  return {
    loaded,
    loading,
    error,
    setError,
    passwordRequired,
    passwordError,
    loadFile,
    submitPassword,
    cancelPassword,
    clear,
  };
}
